// Lõi giả lập hệ thống đặt chỗ của một hãng bay (chạy hoàn toàn trên trình duyệt).
// Mỗi hãng có kho chỗ riêng lưu ở localStorage, độc lập với dữ liệu của đại lý.
import flights from '../../data/flights.sample.json';
import { AppError, ERROR_CODES } from '../../domain/errors.js';
import { scheduleFlight } from '../../domain/flightSchedule.js';
import { adultFare, FARE_CLASS_ORDER, paxFare } from '../../domain/priceCalculator.js';
import { allSeats, isPreOccupied, SEAT_STATUS } from '../../domain/seatRules.js';
import { readJSON, writeJSON } from '../../utils/storage.js';
import { consume, fakeDelay, isOn, PRICE_UP_AMOUNT, SHORT_HOLD_MS } from '../simulation.js';

const HOLD_MS = 15 * 60 * 1000;
const PNR_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Băm chuỗi thành số nguyên dương ổn định (để sinh số chỗ còn lại cố định). */
function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const flightKey = (flightNo, date) => `${flightNo}|${date}`;

/**
 * Tạo một adapter giả lập cài đặt giao diện AirlineGateway.
 * @param {object} cfg { code, name, ticketPrefix, latency: [min, max] }
 */
export function createMockAirline({ code, name, ticketPrefix, latency = [300, 1200] }) {
  const storageKey = `fba:airline:${code}`;
  const load = () => readJSON(storageKey, { pnrs: {}, extraSold: {}, ticketSeq: 0 });
  const save = (db) => writeJSON(storageKey, db);
  const delay = () => fakeDelay(latency[0], latency[1]);

  const ownFlights = flights.filter((f) => f.airline === code);

  function findSchedule(flightNo, date) {
    for (const f of ownFlights) {
      if (f.flightNo !== flightNo && f.returnFlightNo !== flightNo) continue;
      return f;
    }
    return null;
  }

  function seatsLeft(flightNo, date, fareClass) {
    const ranges = { ECO_SAVER: [3, 9], ECO_FLEX: [4, 9], BUSINESS: [2, 8] };
    const [min, max] = ranges[fareClass];
    return min + (hash(`${flightNo}|${date}|${fareClass}`) % (max - min + 1));
  }

  const isActiveHold = (rec, now) => rec.status === 'HELD' && new Date(rec.holdExpiresAt).getTime() > now;
  const isTicketed = (rec) => rec.status === 'TICKETED';

  /** Ghế không còn trống trên một chuyến; trả Map seatId → { status, pnr } */
  function occupiedSeats(db, flightNo, date, now = Date.now()) {
    const map = new Map();
    for (const s of db.extraSold[flightKey(flightNo, date)] || []) map.set(s, { status: SEAT_STATUS.SOLD });
    for (const [pnr, rec] of Object.entries(db.pnrs)) {
      const active = isActiveHold(rec, now);
      if (!active && !isTicketed(rec)) continue;
      for (const seg of rec.segments) {
        if (seg.flightNo !== flightNo || seg.date !== date) continue;
        for (const seatId of Object.values(seg.seats || {})) {
          map.set(seatId, { status: isTicketed(rec) ? SEAT_STATUS.SOLD : SEAT_STATUS.HELD, pnr });
        }
      }
    }
    return map;
  }

  function newPnr(db) {
    let pnr;
    do {
      pnr = Array.from({ length: 6 }, () => PNR_ALPHABET[Math.floor(Math.random() * PNR_ALPHABET.length)]).join('');
    } while (db.pnrs[pnr]);
    return pnr;
  }

  function faresOf(rec) {
    const fares = {};
    rec.segments.forEach((seg) => {
      rec.passengers.forEach((p) => {
        fares[`${seg.index}:${p.id}`] = paxFare(seg.adultFare, p.type) + (rec.adjustments?.[`${seg.index}:${p.id}`] || 0);
      });
    });
    return fares;
  }

  function getRecord(db, pnr) {
    const rec = db.pnrs[pnr];
    if (!rec) throw new AppError(ERROR_CODES.VALIDATION_ERROR, `Không tìm thấy mã đặt chỗ ${pnr} tại ${name}.`);
    return rec;
  }

  return {
    code,
    name,

    async search({ origin, destination, date, seatedPax = 1 }) {
      await delay();
      // Giả lập hãng không phản hồi: chờ lâu hơn ngưỡng 5 giây của đại lý.
      if (isOn('vuTimeout') && code === 'VU') await new Promise((r) => setTimeout(r, 8000));
      return ownFlights
        .map((f) => scheduleFlight(f, origin, destination))
        .filter(Boolean)
        .map((s) => ({
          ...s,
          date,
          fares: FARE_CLASS_ORDER.map((fareClass) => {
            const left = seatsLeft(s.flightNo, date, fareClass);
            return {
              fareClass,
              adultFare: adultFare(s.basePrice, s.priceFactor, fareClass),
              seatsLeft: left,
              soldOut: left < seatedPax,
            };
          }),
        }));
    },

    async getSeatMap(flightNo, date) {
      await delay();
      const db = load();
      const taken = occupiedSeats(db, flightNo, date);
      return {
        flightNo,
        date,
        seats: allSeats().map((s) => {
          if (isPreOccupied(s.row, s.colIndex)) return { ...s, status: SEAT_STATUS.SOLD };
          const t = taken.get(s.id);
          return t ? { ...s, status: t.status, heldBy: t.pnr || null } : { ...s, status: SEAT_STATUS.AVAILABLE };
        }),
      };
    },

    /**
     * booking = { segments: [{ index, flightNo, date, fareClass }], passengers: [{ id, type }],
     *             seats: { [segmentIndex]: { [paxId]: seatId } } }
     */
    async hold(booking) {
      await delay();
      const db = load();
      const now = Date.now();
      const seated = booking.passengers.filter((p) => p.type !== 'INF').length;

      const segments = booking.segments.map((seg) => {
        const sched = findSchedule(seg.flightNo, seg.date);
        if (!sched) throw new AppError(ERROR_CODES.VALIDATION_ERROR, `${name} không khai thác chuyến ${seg.flightNo}.`);
        if (seatsLeft(seg.flightNo, seg.date, seg.fareClass) < seated) {
          throw new AppError(ERROR_CODES.FARE_SOLD_OUT, `Hạng giá đã hết chỗ trên chuyến ${seg.flightNo}.`, { segmentIndex: seg.index });
        }
        const s = scheduleFlight(sched, seg.origin, seg.destination);
        return {
          index: seg.index,
          flightNo: seg.flightNo,
          date: seg.date,
          origin: seg.origin,
          destination: seg.destination,
          fareClass: seg.fareClass,
          adultFare: adultFare(s.basePrice, s.priceFactor, seg.fareClass),
          seats: { ...(booking.seats?.[seg.index] || {}) },
        };
      });

      // Giả lập: một khách khác vừa lấy mất ghế đầu tiên đã chọn.
      const firstSeat = segments.flatMap((seg) => Object.values(seg.seats).map((seatId) => ({ seg, seatId })))[0];
      // booking.simulate === false: giữ chỗ do hệ thống tự làm (nạp đơn mẫu) – không áp công tắc giả lập.
      const simulate = booking.simulate !== false;
      if (firstSeat && simulate && consume('seatTaken')) {
        const key = flightKey(firstSeat.seg.flightNo, firstSeat.seg.date);
        db.extraSold[key] = [...new Set([...(db.extraSold[key] || []), firstSeat.seatId])];
        save(db);
        throw new AppError(ERROR_CODES.SEAT_TAKEN, `Ghế ${firstSeat.seatId} trên chuyến ${firstSeat.seg.flightNo} vừa có người khác giữ.`, {
          segmentIndex: firstSeat.seg.index,
          seatId: firstSeat.seatId,
        });
      }

      for (const seg of segments) {
        const taken = occupiedSeats(db, seg.flightNo, seg.date, now);
        for (const seatId of Object.values(seg.seats)) {
          const idx = 'ABCDEF'.indexOf(seatId.slice(-1));
          if (taken.has(seatId) || isPreOccupied(Number(seatId.slice(0, -1)), idx)) {
            throw new AppError(ERROR_CODES.SEAT_TAKEN, `Ghế ${seatId} trên chuyến ${seg.flightNo} đã có người giữ.`, {
              segmentIndex: seg.index,
              seatId,
            });
          }
        }
      }

      const pnr = newPnr(db);
      const holdExpiresAt = new Date(now + (simulate && isOn('shortHold') ? SHORT_HOLD_MS : HOLD_MS)).toISOString();
      const rec = {
        pnr,
        status: 'HELD',
        createdAt: new Date(now).toISOString(),
        holdExpiresAt,
        passengers: booking.passengers.map((p) => ({ id: p.id, type: p.type })),
        segments,
        adjustments: {},
      };
      db.pnrs[pnr] = rec;
      save(db);
      return { pnr, holdExpiresAt, fares: faresOf(rec) };
    },

    async reprice(pnr) {
      await delay();
      const db = load();
      const rec = getRecord(db, pnr);
      if (rec.status === 'HELD' && !isActiveHold(rec, Date.now())) {
        throw new AppError(ERROR_CODES.HOLD_EXPIRED, 'Thời hạn giữ chỗ đã hết.');
      }
      // Giả lập: hãng tăng giá vé của khách đầu tiên trên chặng đầu thêm 300.000 ₫.
      if (rec.status === 'HELD' && consume('priceUp')) {
        const key = `${rec.segments[0].index}:${rec.passengers[0].id}`;
        rec.adjustments = { ...rec.adjustments, [key]: (rec.adjustments?.[key] || 0) + PRICE_UP_AMOUNT };
        save(db);
      }
      return { pnr, fares: faresOf(rec) };
    },

    async issue(pnr) {
      await delay();
      const db = load();
      const rec = getRecord(db, pnr);
      if (rec.status === 'TICKETED') return { pnr, tickets: rec.tickets };
      if (rec.status !== 'HELD') throw new AppError(ERROR_CODES.ISSUE_FAILED, `Mã đặt chỗ ${pnr} không còn hiệu lực.`);
      if (consume('issueFail')) {
        throw new AppError(ERROR_CODES.ISSUE_FAILED, `${name} chưa xuất được vé cho mã đặt chỗ ${pnr}.`);
      }
      const tickets = [];
      rec.segments.forEach((seg) => {
        rec.passengers.forEach((p) => {
          db.ticketSeq += 1;
          tickets.push({ segmentIndex: seg.index, paxId: p.id, ticketNo: `${ticketPrefix}-${2100000000 + db.ticketSeq}` });
        });
      });
      rec.status = 'TICKETED';
      rec.tickets = tickets;
      save(db);
      return { pnr, tickets };
    },

    async cancel(pnr) {
      await delay();
      const db = load();
      const rec = db.pnrs[pnr];
      if (rec) {
        rec.status = 'CANCELLED';
        save(db);
      }
      return { pnr, cancelled: true };
    },
  };
}

// Dịch vụ đơn đặt vé: tạo đơn nháp, giữ chỗ, hết hạn giữ chỗ, tra cứu và yêu cầu hủy.
import { HOLD_MINUTES, ORDER_PREFIX } from '../config.js';
import {
  addHistory,
  BOOKING_STATUS,
  BOOKING_STATUS_LABELS,
  isHoldExpired,
  transition,
} from '../domain/bookingStatus.js';
import { AppError, ERROR_CODES, isAppError } from '../domain/errors.js';
import { createPassengers, formatOrderCode, passengerLabel, PAX_LABELS, TRIP_TYPES } from '../domain/models.js';
import nationalities from '../data/nationalities.json';
import { addMonthsISO, PASSPORT_MIN_MONTHS, passportReferenceDate, toPassportName, validateContact, validatePassenger } from '../domain/passportRules.js';
import { calculateBookingPrice, FARE_CLASSES } from '../domain/priceCalculator.js';
import { validateSegmentSeats } from '../domain/seatRules.js';
import { getAirlineGateway } from '../gateways/index.js';
import * as store from '../store/bookingStore.js';
import { buildSeedBookings } from './seedData.js';

export { BOOKING_STATUS, BOOKING_STATUS_LABELS, PAX_LABELS, TRIP_TYPES, FARE_CLASSES, passengerLabel, toPassportName, isAppError };
export { ERROR_CODES };

export const getFareClassInfo = (code) => FARE_CLASSES[code];

const CUSTOMER = 'Khách hàng';
const SYSTEM = 'Hệ thống';

// ---------- Khởi tạo ----------

/** Nạp dữ liệu mẫu khi chạy lần đầu, rồi quét các đơn giữ chỗ đã quá hạn. */
export function init() {
  if (!store.isSeeded()) {
    const { bookings, orderSeq } = buildSeedBookings(new Date());
    store.seed({ bookings, orderSeq });
  }
  sweepExpired();
  return attachSeedHolds();
}

/** Giữ chỗ thật ở hãng giả lập cho đơn mẫu Đang giữ chỗ / Đã thanh toán, để demo thanh toán, xuất vé được. */
async function attachSeedHolds() {
  const pending = store.getBookings().filter((b) => b.seedNeedsHold);
  for (const b of pending) {
    try {
      // Giữ chỗ ngầm cho đơn mẫu không được “ăn” mất công tắc giả lập lỗi mà người demo vừa bật.
      const held = await holdAtAirlines(b, { simulate: false });
      const current = store.getBooking(b.id);
      const pnrs = [...new Set(held.segments.map((s) => s.pnr))].join(', ');
      const history = current.history.map((h) => (h.to === BOOKING_STATUS.ON_HOLD && !h.note ? { ...h, note: `Mã đặt chỗ ${pnrs}.` } : h));
      store.saveBooking({
        ...current,
        segments: held.segments,
        airlineFares: held.airlineFares,
        holdExpiresAt: current.status === BOOKING_STATUS.ON_HOLD ? held.holdExpiresAt : current.holdExpiresAt,
        history,
        seedNeedsHold: false,
      });
    } catch {
      /* hãng giả lập lỗi khi nạp mẫu – bỏ qua */
    }
  }
}

export const subscribe = (fn) => store.subscribe(fn);

// ---------- Chuẩn bị đơn ----------

export { createPassengers };

/** Tạo chặng của đơn từ chuyến và hạng giá đã chọn ở trang kết quả. */
export function buildSegment(flight, fareClass, index, direction) {
  const fare = flight.fares.find((f) => f.fareClass === fareClass);
  if (!fare) throw new AppError(ERROR_CODES.VALIDATION_ERROR, 'Hạng giá không tồn tại.');
  if (fare.soldOut) throw new AppError(ERROR_CODES.FARE_SOLD_OUT, `Hạng ${fare.label} đã hết chỗ.`);
  return {
    index,
    direction,
    airlineCode: flight.airlineCode,
    airlineName: flight.airlineName,
    flightNo: flight.flightNo,
    aircraft: flight.aircraft,
    origin: flight.origin,
    destination: flight.destination,
    date: flight.date,
    departTime: flight.departTime,
    arriveTime: flight.arriveTime,
    arriveDayOffset: flight.arriveDayOffset,
    durationMin: flight.durationMin,
    fareClass,
    fareLabel: FARE_CLASSES[fareClass].label,
    adultFare: fare.adultFare,
    serviceFee: flight.serviceFee,
    pnr: null,
  };
}

const feesOf = (segments) => Object.fromEntries(segments.map((s) => [s.airlineCode, s.serviceFee]));

/** Báo giá theo QT08 cho phần đã chọn (dùng cho Tóm tắt đơn). */
export function quote({ segments, passengers, seats = {}, fareOverrides }) {
  if (!segments?.length || !passengers?.length) return null;
  return calculateBookingPrice({ segments, passengers, seats, serviceFees: feesOf(segments), fareOverrides });
}

/** Kiểm tra form hành khách + liên hệ. Trả { passengers: {paxId: errors}, contact: errors, valid } */
export function validatePassengers(passengers, contact, trip) {
  const result = { passengers: {}, contact: validateContact(contact), valid: true };
  for (const p of passengers) {
    const e = validatePassenger(p, trip);
    if (Object.keys(e).length) result.passengers[p.id] = e;
  }
  const adults = passengers.filter((p) => p.type === 'ADT').length;
  const infants = passengers.filter((p) => p.type === 'INF').length;
  if (infants > adults) result.contact.infants = 'Số em bé không được nhiều hơn số người lớn (QT03).';
  result.valid = !Object.keys(result.passengers).length && !Object.keys(result.contact).length;
  return result;
}

export { passportReferenceDate };

export const getNationalities = () => nationalities;

/** Ngày hết hạn hộ chiếu sớm nhất được chấp nhận (QT04). */
export const passportMinExpiry = (trip) => addMonthsISO(passportReferenceDate(trip), PASSPORT_MIN_MONTHS);

/** Chuẩn hóa số hộ chiếu khi gõ: in hoa, bỏ ký tự lạ. */
export const normalizePassportNo = (v) => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 9);

/** Dữ liệu mẫu cho nút “Điền dữ liệu mẫu”. */
export function samplePassengerData(passengers, departDate) {
  const adultNames = [
    ['NGUYEN', 'VAN AN', 'M'],
    ['TRAN', 'THI BICH', 'F'],
    ['LE', 'HOANG NAM', 'M'],
    ['PHAM', 'THU TRANG', 'F'],
    ['VO', 'MINH KHOA', 'M'],
    ['DO', 'NGOC LINH', 'F'],
  ];
  const childNames = [
    ['NGUYEN', 'BAO NGOC', 'F'],
    ['NGUYEN', 'GIA HUY', 'M'],
    ['TRAN', 'MINH THU', 'F'],
    ['LE', 'DUC ANH', 'M'],
  ];
  const [y, m, d] = departDate.split('-').map(Number);
  const iso = (yy, mm = m, dd = Math.min(d, 28)) => `${yy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
  const counters = { ADT: 0, CHD: 0, INF: 0 };
  const list = passengers.map((p) => {
    const i = counters[p.type]++;
    let name;
    let dob;
    if (p.type === 'ADT') {
      name = adultNames[i % adultNames.length];
      dob = iso(y - 30 - i * 3, ((m + i) % 12) + 1, 10 + i);
    } else if (p.type === 'CHD') {
      name = childNames[i % childNames.length];
      dob = iso(y - 6 - i, ((m + i) % 12) + 1, 5 + i);
    } else {
      name = [adultNames[i % adultNames.length][0], 'BE NA', 'F'];
      dob = iso(y - 1, m, Math.min(d, 28));
      if (dob >= departDate) dob = iso(y - 1, 1, 1);
    }
    return {
      ...p,
      lastName: name[0],
      firstName: name[1],
      gender: name[2],
      dob,
      nationality: 'VN',
      passportNo: `C${String(3124567 + i * 1111 + (p.type === 'CHD' ? 50000 : p.type === 'INF' ? 90000 : 0)).padStart(7, '0')}`,
      passportExpiry: iso(y + 5),
    };
  });
  return { passengers: list, contact: { email: 'khachhang@example.com', phone: '0912345678' } };
}

// ---------- Đơn nháp và giữ chỗ ----------

/**
 * Tạo hoặc cập nhật đơn Nháp từ dữ liệu luồng đặt vé.
 * flow = { bookingId?, criteria, segments, passengers, contact, seats }
 */
export function saveDraft(flow, now = new Date()) {
  const existing = flow.bookingId ? store.getBooking(flow.bookingId) : null;
  const base = {
    tripType: flow.criteria.tripType,
    criteria: flow.criteria,
    segments: flow.segments.map((s) => ({ ...s, pnr: null })),
    passengers: flow.passengers,
    contact: { email: flow.contact.email.trim().toLowerCase(), phone: flow.contact.phone.trim() },
    seats: flow.seats || {},
    price: quote(flow),
  };
  if (existing && existing.status === BOOKING_STATUS.DRAFT) {
    return store.saveBooking({ ...existing, ...base, updatedAt: now.toISOString() });
  }
  const seq = store.nextOrderSeq();
  const booking = {
    id: formatOrderCode({ prefix: ORDER_PREFIX, airlineCode: flow.segments[0].airlineCode, date: now, seq }),
    status: BOOKING_STATUS.DRAFT,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    ...base,
    holdExpiresAt: null,
    tickets: [],
    payment: null,
    pendingPrice: null,
    history: [{ at: now.toISOString(), from: null, to: BOOKING_STATUS.DRAFT, action: 'Tạo đơn nháp', actor: CUSTOMER, note: '' }],
  };
  return store.saveBooking(booking);
}

/** Nhóm chặng theo hãng (mỗi hãng một mã đặt chỗ). */
function groupByAirline(segments) {
  const groups = new Map();
  for (const s of segments) {
    if (!groups.has(s.airlineCode)) groups.set(s.airlineCode, []);
    groups.get(s.airlineCode).push(s);
  }
  return groups;
}

/** Gửi yêu cầu giữ chỗ tới các hãng; dùng chung cho khách và nhân viên đặt lại. */
export async function holdAtAirlines(booking, { simulate = true } = {}) {
  const created = [];
  try {
    for (const [code, segs] of groupByAirline(booking.segments)) {
      const res = await getAirlineGateway(code).hold({
        segments: segs.map((s) => ({ index: s.index, flightNo: s.flightNo, date: s.date, origin: s.origin, destination: s.destination, fareClass: s.fareClass })),
        passengers: booking.passengers.map((p) => ({ id: p.id, type: p.type })),
        seats: Object.fromEntries(segs.map((s) => [s.index, booking.seats?.[s.index] || {}])),
        simulate,
      });
      created.push({ code, ...res });
    }
  } catch (err) {
    // Hủy các mã đặt chỗ đã tạo trong lần này để không giữ ghế thừa.
    await Promise.allSettled(created.map((c) => getAirlineGateway(c.code).cancel(c.pnr)));
    throw err;
  }
  const pnrByAirline = Object.fromEntries(created.map((c) => [c.code, c.pnr]));
  const holdExpiresAt = created.map((c) => c.holdExpiresAt).sort()[0];
  const airlineFares = Object.assign({}, ...created.map((c) => c.fares));
  return {
    segments: booking.segments.map((s) => ({ ...s, pnr: pnrByAirline[s.airlineCode] })),
    holdExpiresAt,
    airlineFares,
  };
}

/**
 * Giữ chỗ cho đơn (Nháp → Đang giữ chỗ). Thời hạn giữ chỗ 15 phút (QT06).
 * Nếu hãng báo SEAT_TAKEN: bỏ ghế đó khỏi đơn và ném lại lỗi để trang chọn ghế tải lại sơ đồ.
 */
export async function placeHold(bookingId) {
  const booking = store.getBooking(bookingId);
  if (!booking) throw new AppError(ERROR_CODES.VALIDATION_ERROR, 'Không tìm thấy đơn.');
  if (booking.status !== BOOKING_STATUS.DRAFT) {
    throw new AppError(ERROR_CODES.VALIDATION_ERROR, `Đơn đang ở trạng thái ${BOOKING_STATUS_LABELS[booking.status]}.`);
  }
  for (const seg of booking.segments) {
    const errs = validateSegmentSeats(booking.seats?.[seg.index], booking.passengers);
    if (errs.length) throw new AppError(ERROR_CODES.SEAT_RULE_VIOLATION, errs[0]);
  }

  let held;
  try {
    held = await holdAtAirlines(booking);
  } catch (err) {
    if (isAppError(err, ERROR_CODES.SEAT_TAKEN)) {
      const { segmentIndex, seatId } = err.details;
      const segSeats = { ...(booking.seats?.[segmentIndex] || {}) };
      const paxId = Object.keys(segSeats).find((k) => segSeats[k] === seatId);
      if (paxId) delete segSeats[paxId];
      const seats = { ...booking.seats, [segmentIndex]: segSeats };
      store.saveBooking(
        addHistory(
          { ...booking, seats, price: quote({ ...booking, seats }) },
          { actor: SYSTEM, action: 'Giữ chỗ thất bại', note: err.message },
        ),
      );
      err.details = { ...err.details, paxId, bookingId };
    }
    throw err;
  }

  // Thời hạn giữ chỗ của đại lý không vượt quá thời hạn của hãng.
  const agencyLimit = new Date(Date.now() + HOLD_MINUTES * 60 * 1000).toISOString();
  const holdExpiresAt = held.holdExpiresAt < agencyLimit ? held.holdExpiresAt : agencyLimit;
  const pnrs = [...new Set(held.segments.map((s) => s.pnr))];
  const next = transition({ ...booking, segments: held.segments, holdExpiresAt, airlineFares: held.airlineFares }, BOOKING_STATUS.ON_HOLD, {
    actor: CUSTOMER,
    action: 'Giữ chỗ',
    note: `Mã đặt chỗ ${pnrs.join(', ')}. Giữ chỗ đến ${new Date(holdExpiresAt).toLocaleTimeString('vi-VN')}.`,
  });
  return store.saveBooking(next);
}

// ---------- Hết hạn giữ chỗ (QT06) ----------

function seatListOf(booking) {
  return booking.segments
    .flatMap((s) => Object.values(booking.seats?.[s.index] || {}).map((seat) => `${seat} (${s.flightNo})`))
    .join(', ');
}

/** Chuyển một đơn sang Hết hạn và trả ghế cho hãng. */
export function expireBooking(bookingId, now = Date.now()) {
  const booking = store.getBooking(bookingId);
  if (!booking || !isHoldExpired(booking, now)) return booking;
  const seats = seatListOf(booking);
  const next = transition(booking, BOOKING_STATUS.EXPIRED, {
    actor: SYSTEM,
    action: 'Hết hạn giữ chỗ',
    note: `Quá thời hạn giữ chỗ chưa thanh toán (QT06).${seats ? ` Đã trả ghế: ${seats}.` : ''}`,
  });
  store.saveBooking(next);
  for (const pnr of new Set(booking.segments.map((s) => s.pnr).filter(Boolean))) {
    const seg = booking.segments.find((s) => s.pnr === pnr);
    getAirlineGateway(seg.airlineCode).cancel(pnr).catch(() => {});
  }
  return next;
}

/** Quét mọi đơn Đang giữ chỗ đã quá hạn. */
export function sweepExpired(now = Date.now()) {
  const expired = store.getBookings().filter((b) => isHoldExpired(b, now));
  expired.forEach((b) => expireBooking(b.id, now));
  return expired.length;
}

// ---------- Đọc đơn ----------

export function getBooking(id) {
  sweepExpired();
  return store.getBooking(id);
}

export function listBookings() {
  sweepExpired();
  return store.getBookings();
}

// ---------- Tra cứu & yêu cầu hủy (QT09) ----------

export function lookup(code, email) {
  sweepExpired();
  const b = store.getBooking(String(code || '').trim().toUpperCase());
  if (!b || b.contact.email !== String(email || '').trim().toLowerCase()) {
    throw new AppError(ERROR_CODES.VALIDATION_ERROR, 'Không tìm thấy đơn khớp với mã đơn và email đã nhập.');
  }
  return b;
}

export const canRequestCancel = (booking) => booking?.status === BOOKING_STATUS.TICKETED;

export function requestCancel(code, email, reason = '') {
  const b = lookup(code, email);
  if (!canRequestCancel(b)) {
    throw new AppError(ERROR_CODES.VALIDATION_ERROR, `Chỉ gửi yêu cầu hủy được cho đơn Đã xuất vé (đơn đang ${BOOKING_STATUS_LABELS[b.status]}).`);
  }
  const next = transition(b, BOOKING_STATUS.CANCEL_REQUESTED, {
    actor: CUSTOMER,
    action: 'Gửi yêu cầu hủy',
    note: reason ? `Lý do: ${reason}` : 'Chờ nhân viên xác nhận (QT09).',
  });
  return store.saveBooking(next);
}

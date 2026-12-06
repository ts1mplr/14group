// Sinh khoảng 8 đơn mẫu đủ các trạng thái để demo khu quản trị (chạy một lần khi khởi động lần đầu).
import airlines from '../data/airlines.json';
import flights from '../data/flights.sample.json';
import { ORDER_PREFIX } from '../config.js';
import { BOOKING_STATUS as S, transition } from '../domain/bookingStatus.js';
import { scheduleFlight } from '../domain/flightSchedule.js';
import { formatOrderCode, TRIP_TYPES } from '../domain/models.js';
import { adultFare, calculateBookingPrice, DEFAULT_SERVICE_FEE, FARE_CLASSES } from '../domain/priceCalculator.js';

const DAY = 86400000;
const iso = (d) => d.toISOString();
const dateOnly = (d) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};

function segment(flightNo, origin, destination, date, fareClass, index, direction) {
  const f = flights.find((x) => x.flightNo === flightNo || x.returnFlightNo === flightNo);
  const s = scheduleFlight(f, origin, destination);
  const airline = airlines.find((a) => a.code === f.airline);
  return {
    index,
    direction,
    airlineCode: airline.code,
    airlineName: airline.name,
    flightNo: s.flightNo,
    aircraft: s.aircraft,
    origin,
    destination,
    date,
    departTime: s.departTime,
    arriveTime: s.arriveTime,
    arriveDayOffset: s.arriveDayOffset,
    durationMin: s.durationMin,
    fareClass,
    fareLabel: FARE_CLASSES[fareClass].label,
    adultFare: adultFare(s.basePrice, s.priceFactor, fareClass),
    serviceFee: DEFAULT_SERVICE_FEE,
    pnr: null,
  };
}

function pax(id, type, lastName, firstName, gender, dob, passportNo, extra = {}) {
  return { id, type, lastName, firstName, gender, dob, nationality: 'VN', passportNo, passportExpiry: '2031-08-15', ...extra };
}

const needsHold = (b) => (b.status === S.ON_HOLD || b.status === S.PAID) && !b.segments[0].pnr;

const pnrOf = (n) => `SD${'ABCDEFGHJK'[n % 10]}${'LMNPQRSTUV'[(n * 3) % 10]}${(n * 7) % 10}${(n * 3) % 10}`;

function ticketsFor(segments, passengers, seq) {
  let n = 0;
  return segments.flatMap((s) =>
    passengers.map((p) => {
      n += 1;
      const prefix = airlines.find((a) => a.code === s.airlineCode).ticketPrefix;
      return { segmentIndex: s.index, paxId: p.id, ticketNo: `${prefix}-${2000000000 + seq * 100 + n}` };
    }),
  );
}

/**
 * @param {Date} now
 * @returns {{ bookings: object[], orderSeq: number }}
 */
export function buildSeedBookings(now) {
  const t = now.getTime();
  const future = (days) => dateOnly(t + days * DAY);

  // Mỗi mục: thời điểm tạo, trạng thái đích, hành trình, hành khách, ghế.
  const specs = [
    {
      createdAgo: 6 * DAY,
      target: S.TICKETED,
      trip: TRIP_TYPES.ONE_WAY,
      segs: [['VJ 938', 'HAN', 'NRT', future(18), 'ECO_SAVER']],
      pax: [pax('ADT1', 'ADT', 'NGUYEN', 'VAN AN', 'M', '1988-04-12', 'C2345671')],
      seats: { 0: { ADT1: '15B' } },
      email: 'an.nguyen@example.com',
      phone: '0912345601',
    },
    {
      createdAgo: 5 * DAY + 3 * 3600000,
      target: S.CANCELLED,
      trip: TRIP_TYPES.ONE_WAY,
      segs: [['VU 210', 'HAN', 'BKK', future(12), 'ECO_FLEX']],
      pax: [pax('ADT1', 'ADT', 'TRAN', 'THI BICH', 'F', '1992-09-03', 'C3456712')],
      seats: { 0: { ADT1: '9C' } },
      email: 'bich.tran@example.com',
      phone: '0912345602',
    },
    {
      createdAgo: 5 * DAY,
      target: S.CANCEL_REQUESTED,
      trip: TRIP_TYPES.ROUND_TRIP,
      segs: [
        ['VN 318', 'SGN', 'ICN', future(20), 'ECO_FLEX'],
        ['VN 319', 'ICN', 'SGN', future(27), 'ECO_FLEX'],
      ],
      pax: [
        pax('ADT1', 'ADT', 'LE', 'HOANG NAM', 'M', '1985-01-20', 'C4567123'),
        pax('ADT2', 'ADT', 'PHAM', 'THU TRANG', 'F', '1987-06-14', 'C5671234'),
      ],
      seats: { 0: { ADT1: '6D', ADT2: '6E' }, 1: { ADT1: '13E', ADT2: '13F' } },
      email: 'nam.le@example.com',
      phone: '0912345603',
    },
    {
      createdAgo: 3 * DAY,
      target: S.NEEDS_ACTION,
      trip: TRIP_TYPES.ONE_WAY,
      segs: [['QH 455', 'DAD', 'SIN', future(15), 'BUSINESS']],
      pax: [
        pax('ADT1', 'ADT', 'VO', 'MINH KHOA', 'M', '1980-11-02', 'C6712345'),
        pax('CHD1', 'CHD', 'VO', 'GIA HAN', 'F', '2018-03-09', 'C7123456'),
      ],
      seats: { 0: { ADT1: '2A', CHD1: '2B' } },
      email: 'khoa.vo@example.com',
      phone: '0912345604',
    },
    {
      createdAgo: 2 * DAY,
      target: S.EXPIRED,
      trip: TRIP_TYPES.ONE_WAY,
      segs: [['VJ 932', 'HAN', 'TPE', future(9), 'ECO_SAVER']],
      pax: [pax('ADT1', 'ADT', 'DO', 'NGOC LINH', 'F', '1995-07-21', 'C1234567')],
      seats: { 0: { ADT1: '17F' } },
      email: 'linh.do@example.com',
      phone: '0912345605',
    },
    {
      createdAgo: 40 * 60000,
      target: S.PAID,
      trip: TRIP_TYPES.ONE_WAY,
      segs: [['VN 310', 'SGN', 'BKK', future(7), 'ECO_FLEX']],
      pax: [pax('ADT1', 'ADT', 'BUI', 'QUANG HUY', 'M', '1990-12-30', 'C2234567')],
      seats: {},
      email: 'huy.bui@example.com',
      phone: '0912345606',
    },
    {
      createdAgo: 3 * 60000,
      target: S.ON_HOLD,
      trip: TRIP_TYPES.ONE_WAY,
      segs: [['VU 210', 'HAN', 'ICN', future(25), 'ECO_SAVER']],
      pax: [
        pax('ADT1', 'ADT', 'HOANG', 'MAI ANH', 'F', '1993-02-17', 'C3234567'),
        pax('ADT2', 'ADT', 'HOANG', 'DUC MINH', 'M', '1991-08-08', 'C4234567'),
        pax('INF1', 'INF', 'HOANG', 'BAO AN', 'M', dateOnly(t - 300 * DAY), 'C5234567', { infantOf: 'ADT1' }),
      ],
      seats: { 0: { ADT1: '16D', ADT2: '16E' } },
      email: 'maianh.hoang@example.com',
      phone: '0912345607',
    },
    {
      createdAgo: 60000,
      target: S.DRAFT,
      trip: TRIP_TYPES.ONE_WAY,
      segs: [['VJ 938', 'HAN', 'SIN', future(30), 'ECO_SAVER']],
      pax: [pax('ADT1', 'ADT', 'NGO', 'THANH TUNG', 'M', '1999-05-05', 'C6234567')],
      seats: {},
      email: 'tung.ngo@example.com',
      phone: '0912345608',
    },
  ];

  const PATHS = {
    DRAFT: [],
    ON_HOLD: [S.ON_HOLD],
    PAID: [S.ON_HOLD, S.PAID],
    TICKETED: [S.ON_HOLD, S.PAID, S.TICKETED],
    NEEDS_ACTION: [S.ON_HOLD, S.PAID, S.NEEDS_ACTION],
    EXPIRED: [S.ON_HOLD, S.EXPIRED],
    CANCEL_REQUESTED: [S.ON_HOLD, S.PAID, S.TICKETED, S.CANCEL_REQUESTED],
    CANCELLED: [S.ON_HOLD, S.PAID, S.TICKETED, S.CANCEL_REQUESTED, S.CANCELLED],
  };

  const STEP_META = {
    ON_HOLD: { actor: 'Khách hàng', action: 'Giữ chỗ' },
    PAID: { actor: 'Khách hàng', action: 'Thanh toán', note: 'Thẻ quốc tế (giả lập).' },
    TICKETED: { actor: 'Hệ thống', action: 'Xuất vé' },
    NEEDS_ACTION: { actor: 'Hệ thống', action: 'Xuất vé lỗi', note: 'Hãng phản hồi lỗi khi xuất vé (giả lập). Đại lý sẽ liên hệ khách hàng.' },
    EXPIRED: { actor: 'Hệ thống', action: 'Hết hạn giữ chỗ', note: 'Quá thời hạn giữ chỗ chưa thanh toán (QT06). Đã trả ghế.' },
    CANCEL_REQUESTED: { actor: 'Khách hàng', action: 'Gửi yêu cầu hủy', note: 'Lý do: thay đổi kế hoạch.' },
    CANCELLED: { actor: 'Nguyễn Thu Hà (Quản lý)', action: 'Xác nhận hủy', note: 'Hoàn tiền theo điều kiện hạng giá.' },
  };

  const bookings = specs.map((sp, i) => {
    const seq = i + 1;
    const created = new Date(t - sp.createdAgo);
    const segments = sp.segs.map((s, idx) =>
      segment(s[0], s[1], s[2], s[3], s[4], idx, idx === 0 ? 'OUTBOUND' : 'INBOUND'),
    );
    const price = calculateBookingPrice({
      segments,
      passengers: sp.pax,
      seats: sp.seats,
      serviceFees: Object.fromEntries(segments.map((s) => [s.airlineCode, s.serviceFee])),
    });
    const id = formatOrderCode({ prefix: ORDER_PREFIX, airlineCode: segments[0].airlineCode, date: created, seq });
    let b = {
      id,
      status: S.DRAFT,
      createdAt: iso(created),
      updatedAt: iso(created),
      tripType: sp.trip,
      criteria: {
        tripType: sp.trip,
        origin: segments[0].origin,
        destination: segments[0].destination,
        departDate: segments[0].date,
        returnDate: segments[1]?.date || '',
        adults: sp.pax.filter((p) => p.type === 'ADT').length,
        children: sp.pax.filter((p) => p.type === 'CHD').length,
        infants: sp.pax.filter((p) => p.type === 'INF').length,
      },
      segments,
      passengers: sp.pax,
      contact: { email: sp.email, phone: sp.phone },
      seats: sp.seats,
      price,
      holdExpiresAt: null,
      tickets: [],
      payment: null,
      pendingPrice: null,
      seed: true,
      history: [{ at: iso(created), from: null, to: S.DRAFT, action: 'Tạo đơn nháp', actor: 'Khách hàng', note: '' }],
    };

    let at = created.getTime();
    for (const to of PATHS[sp.target]) {
      at += to === S.ON_HOLD ? 60000 : to === S.EXPIRED ? 15 * 60000 : to === S.CANCEL_REQUESTED ? DAY : to === S.CANCELLED ? 3 * 3600000 : 4 * 60000;
      at = Math.min(at, t);
      const needsRealHold = sp.target === S.ON_HOLD || sp.target === S.PAID;
      if (to === S.ON_HOLD) {
        // Đơn Đang giữ chỗ / Đã thanh toán sẽ được giữ chỗ thật ở hãng giả lập khi khởi động (bookingService.init).
        const pnr = needsRealHold ? null : pnrOf(seq);
        b = { ...b, segments: b.segments.map((s) => ({ ...s, pnr })) };
        // Đơn đang giữ chỗ còn khoảng 12 phút để demo đồng hồ và nút “Gửi nhắc thanh toán”.
        b.holdExpiresAt = iso(new Date(sp.target === S.ON_HOLD ? t + 12 * 60000 : at + 15 * 60000));
      }
      if (to === S.PAID) {
        b.payment = { transactionId: `PAYSEED${seq}`, amount: price.total, method: 'CARD', paidAt: iso(new Date(at)) };
      }
      if (to === S.TICKETED) b.tickets = ticketsFor(b.segments, b.passengers, seq);
      const meta = STEP_META[to];
      const note = to === S.ON_HOLD ? (b.segments[0].pnr ? `Mã đặt chỗ ${b.segments[0].pnr}.` : '') : meta.note || '';
      b = transition(b, to, { actor: meta.actor, action: meta.action, note, at: iso(new Date(at)) });
    }
    return needsHold(b) ? { ...b, seedNeedsHold: true } : b;
  });

  return { bookings, orderSeq: specs.length };
}

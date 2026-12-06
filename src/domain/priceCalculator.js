// Tính giá theo QT05, QT08: tổng = giá vé + thuế phí + giá ghế + phí dịch vụ,
// tính cho mỗi khách, mỗi chặng.
import { PAX_TYPES } from './models.js';
import { getSeatType } from './seatRules.js';

export const FARE_CLASSES = Object.freeze({
  ECO_SAVER: {
    code: 'ECO_SAVER',
    label: 'Phổ thông tiết kiệm',
    multiplier: 1,
    cabinBag: 7,
    checkedBag: 20,
    refund: 'Không hoàn',
    change: 'Đổi có phí',
    freeSeat: false,
  },
  ECO_FLEX: {
    code: 'ECO_FLEX',
    label: 'Phổ thông linh hoạt',
    multiplier: 1.35,
    cabinBag: 7,
    checkedBag: 30,
    refund: 'Hoàn có phí',
    change: 'Đổi miễn phí 1 lần',
    freeSeat: false,
  },
  BUSINESS: {
    code: 'BUSINESS',
    label: 'Thương gia',
    multiplier: 2.9,
    cabinBag: 14,
    checkedBag: 40,
    refund: 'Hoàn linh hoạt',
    change: 'Đổi linh hoạt',
    freeSeat: true,
  },
});

export const FARE_CLASS_ORDER = ['ECO_SAVER', 'ECO_FLEX', 'BUSINESS'];

/** Tỷ lệ giá vé theo loại khách so với người lớn. */
export const PAX_FARE_RATIO = Object.freeze({ ADT: 1, CHD: 0.75, INF: 0.1 });

/** Thuế phí mỗi khách mỗi chặng. */
export const TAX_PER_SEGMENT = Object.freeze({ ADT: 1250000, CHD: 1250000, INF: 300000 });

export const DEFAULT_SERVICE_FEE = 100000;

/** Làm tròn đến nghìn đồng. */
export const roundThousand = (n) => Math.round(n / 1000) * 1000;

/** Giá vé người lớn của một hạng = giá gốc × hệ số chuyến × hệ số hạng, làm tròn nghìn. */
export function adultFare(basePrice, priceFactor, fareClass) {
  const fc = FARE_CLASSES[fareClass];
  if (!fc) throw new Error(`Hạng giá không hợp lệ: ${fareClass}`);
  return roundThousand(basePrice * priceFactor * fc.multiplier);
}

/** Giá vé theo loại khách (trẻ em 75%, em bé 10% giá người lớn), làm tròn nghìn. */
export function paxFare(adultAmount, paxType) {
  return roundThousand(adultAmount * PAX_FARE_RATIO[paxType]);
}

/**
 * Giá ghế (QT05). Thương gia miễn phí; em bé không có ghế.
 * @returns {number}
 */
export function seatPrice(seatId, fareClass, paxType = PAX_TYPES.ADT) {
  if (!seatId || paxType === PAX_TYPES.INF) return 0;
  if (FARE_CLASSES[fareClass]?.freeSeat) return 0;
  return getSeatType(seatId).price;
}

/**
 * Tính bảng giá chi tiết của một đơn.
 * @param {object} p
 * @param {Array<{airlineCode, fareClass, adultFare}>} p.segments
 * @param {Array<{id, type}>} p.passengers
 * @param {Record<number, Record<string,string>>} [p.seats]  seats[segmentIndex][paxId] = '11A'
 * @param {Record<string, number>} [p.serviceFees]  phí dịch vụ theo mã hãng
 * @param {Record<string, number>} [p.fareOverrides] giá vé do hãng báo lại, khóa `${segmentIndex}:${paxId}`
 * @returns {{ lines: Array, totals: {fare,tax,seat,serviceFee}, total: number }}
 */
export function calculateBookingPrice({ segments, passengers, seats = {}, serviceFees = {}, fareOverrides = {} }) {
  const lines = [];
  segments.forEach((seg, segmentIndex) => {
    passengers.forEach((pax) => {
      const key = `${segmentIndex}:${pax.id}`;
      const fare = fareOverrides[key] ?? paxFare(seg.adultFare, pax.type);
      const tax = TAX_PER_SEGMENT[pax.type];
      const seatId = pax.type === PAX_TYPES.INF ? null : seats[segmentIndex]?.[pax.id] || null;
      const seat = seatPrice(seatId, seg.fareClass, pax.type);
      const serviceFee = serviceFees[seg.airlineCode] ?? DEFAULT_SERVICE_FEE;
      lines.push({
        segmentIndex,
        paxId: pax.id,
        paxType: pax.type,
        seatId,
        fare,
        tax,
        seat,
        serviceFee,
        subtotal: fare + tax + seat + serviceFee,
      });
    });
  });
  const totals = lines.reduce(
    (acc, l) => ({
      fare: acc.fare + l.fare,
      tax: acc.tax + l.tax,
      seat: acc.seat + l.seat,
      serviceFee: acc.serviceFee + l.serviceFee,
    }),
    { fare: 0, tax: 0, seat: 0, serviceFee: 0 },
  );
  return { lines, totals, total: totals.fare + totals.tax + totals.seat + totals.serviceFee };
}

/** Phí hủy của hạng Phổ thông linh hoạt, mỗi khách mỗi chặng. */
export const FLEX_CANCEL_FEE = 500000;

/**
 * Số tiền hoàn khi hủy theo điều kiện hạng giá.
 *  - Phổ thông tiết kiệm: không hoàn giá vé, giá ghế, phí dịch vụ; chỉ hoàn thuế phí.
 *  - Phổ thông linh hoạt: trừ phí hủy 500.000 ₫ và phí dịch vụ.
 *  - Thương gia: chỉ giữ lại phí dịch vụ.
 *  - full = true: hoàn toàn bộ (lỗi phía đại lý/hãng, ví dụ không xuất được vé).
 */
export function calculateRefund(price, segments, { full = false } = {}) {
  if (full) return { refundable: price.total, nonRefundable: 0 };
  let nonRefundable = 0;
  for (const l of price.lines) {
    const fc = segments[l.segmentIndex]?.fareClass;
    if (fc === 'ECO_SAVER') nonRefundable += l.fare + l.seat + l.serviceFee;
    else if (fc === 'ECO_FLEX') nonRefundable += Math.min(l.fare, FLEX_CANCEL_FEE) + l.serviceFee;
    else nonRefundable += l.serviceFee;
  }
  return { refundable: price.total - nonRefundable, nonRefundable };
}

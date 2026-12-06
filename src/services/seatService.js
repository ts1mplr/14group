// Dịch vụ chọn ghế: lấy sơ đồ từ hãng, áp quy tắc ghế, tính giá từng ghế.
import { PAX_TYPES } from '../domain/models.js';
import { FARE_CLASSES, seatPrice } from '../domain/priceCalculator.js';
import {
  COLUMNS,
  isExitRow,
  SEAT_LAYOUT,
  SEAT_STATUS,
  SEAT_STATUS_LABELS,
  validateSeatChoice,
} from '../domain/seatRules.js';
import { getAirlineGateway } from '../gateways/index.js';

export { SEAT_STATUS, SEAT_STATUS_LABELS, SEAT_LAYOUT, COLUMNS, isExitRow };

/**
 * Sơ đồ ghế của một chặng. Ghế do chính đơn này đang giữ (ownPnr) được coi là trống.
 * @returns {Promise<{ seats: Array<{id,row,col,type,status,price}> }>}
 */
export async function getSeatMap(segment, { ownPnr = null } = {}) {
  const map = await getAirlineGateway(segment.airlineCode).getSeatMap(segment.flightNo, segment.date);
  return {
    ...map,
    seats: map.seats.map((s) => ({
      ...s,
      status: ownPnr && s.heldBy === ownPnr ? SEAT_STATUS.AVAILABLE : s.status,
      price: seatPrice(s.id, segment.fareClass, PAX_TYPES.ADT),
    })),
  };
}

/** Chú thích loại ghế kèm giá theo hạng giá (QT05: Thương gia miễn phí). */
export function getSeatLegend(fareClass) {
  const free = FARE_CLASSES[fareClass]?.freeSeat;
  return SEAT_LAYOUT.seatTypes.map((t) => ({
    type: t.type,
    label: t.label,
    rows: t.rows,
    price: free ? 0 : t.price,
    free,
  }));
}

/**
 * Chọn ghế cho một hành khách trên một chặng (QT01, QT02, QT03).
 * @returns {{ ok: true, assignments } | { ok: false, code, message }}
 */
export function chooseSeat({ pax, seatId, assignments = {}, seats = [] }) {
  const unavailable = new Set(seats.filter((s) => s.status !== SEAT_STATUS.AVAILABLE).map((s) => s.id));
  const r = validateSeatChoice({
    paxId: pax.id,
    paxType: pax.type,
    seatId,
    assignments,
    isUnavailable: (id) => unavailable.has(id),
  });
  if (!r.ok) return r;
  return { ok: true, assignments: { ...assignments, [pax.id]: seatId } };
}

export function removeSeat(assignments, paxId) {
  const next = { ...assignments };
  delete next[paxId];
  return next;
}

/** Hành khách kế tiếp (có ghế riêng) chưa được chọn ghế, tính từ sau hành khách hiện tại. */
export function nextPassengerWithoutSeat(passengers, assignments, currentId) {
  const seated = passengers.filter((p) => p.type !== PAX_TYPES.INF);
  const start = seated.findIndex((p) => p.id === currentId);
  for (let i = 1; i <= seated.length; i += 1) {
    const p = seated[(start + i) % seated.length];
    if (!assignments?.[p.id]) return p;
  }
  return null;
}

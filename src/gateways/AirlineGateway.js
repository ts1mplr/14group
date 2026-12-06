// Giao diện chung của cổng kết nối hãng bay (AirlineGateway).
// Mọi adapter (thật hoặc giả lập) phải cài đặt đủ các hàm dưới đây, tất cả trả về Promise.
//
//   search(criteria)            criteria = { origin, destination, date, seatedPax }
//                               → Promise<Flight[]>   (Flight: số hiệu, giờ bay, 3 hạng giá...)
//   getSeatMap(flightNo, date)  → Promise<{ flightNo, date, seats: Seat[] }>
//   hold(booking)               → Promise<{ pnr, holdExpiresAt, fares }>  (booking.simulate=false: bỏ qua công tắc giả lập)
//                                 có thể ném SEAT_TAKEN, FARE_SOLD_OUT
//   reprice(pnr)                → Promise<{ pnr, fares }>   có thể ném HOLD_EXPIRED
//   issue(pnr)                  → Promise<{ pnr, tickets }> có thể ném ISSUE_FAILED
//   cancel(pnr)                 → Promise<{ pnr, cancelled: true }>
//
// fares: { "<segmentIndex>:<paxId>": giá vé } – giá vé theo từng khách trên từng chặng.

export const AIRLINE_GATEWAY_METHODS = Object.freeze(['search', 'getSeatMap', 'hold', 'reprice', 'issue', 'cancel']);

/** Kiểm tra một adapter có cài đặt đủ giao diện AirlineGateway không. */
export function implementsAirlineGateway(adapter) {
  return AIRLINE_GATEWAY_METHODS.every((m) => typeof adapter?.[m] === 'function');
}

/** Bọc adapter để bảo đảm đúng giao diện ngay khi khởi tạo. */
export function defineAirlineGateway(adapter) {
  const missing = AIRLINE_GATEWAY_METHODS.filter((m) => typeof adapter?.[m] !== 'function');
  if (missing.length) throw new Error(`Adapter ${adapter?.code} thiếu hàm: ${missing.join(', ')}`);
  return Object.freeze(adapter);
}

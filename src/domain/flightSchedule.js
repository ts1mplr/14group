// Tính lịch bay: thời gian bay theo điểm đi, giờ hạ cánh theo giờ địa phương.
import routes from '../data/routes.json';

/** "13:50" → 830 (phút tính từ 00:00) */
export function timeToMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

/** 1280 → "21:20" (luôn trong khoảng 00:00–23:59) */
export function minutesToTime(total) {
  const m = ((total % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/**
 * Thông tin chặng giữa một sân bay Việt Nam và một điểm đến quốc tế.
 * Chiều về (quốc tế → Việt Nam) dùng cùng thời gian bay và giá gốc.
 * @returns {{ vnAirport, intlAirport, durationMin, tzDiffHours, basePrice, outbound }} hoặc null
 */
export function getRouteInfo(origin, destination) {
  const outbound = Boolean(routes.destinations[destination]);
  const vnAirport = outbound ? origin : destination;
  const intlAirport = outbound ? destination : origin;
  const dest = routes.destinations[intlAirport];
  const adjust = routes.originDurationAdjustMin[vnAirport];
  if (!dest || !adjust) return null;
  return {
    vnAirport,
    intlAirport,
    outbound,
    durationMin: dest.durationMin + (adjust[intlAirport] || 0),
    tzDiffHours: dest.tzDiffHours,
    basePrice: dest.basePrice,
  };
}

/**
 * Giờ hạ cánh theo giờ địa phương nơi đến.
 * tzDiffHours = giờ nơi đến − giờ nơi đi.
 * @returns {{ time: string, dayOffset: number }} dayOffset = 1 nghĩa là “(+1)”
 */
export function computeArrival(departTime, durationMin, tzDiffHours) {
  const total = timeToMinutes(departTime) + durationMin + tzDiffHours * 60;
  return { time: minutesToTime(total), dayOffset: Math.floor(total / 1440) };
}

/** Ghi chú ngày hạ cánh: 1 → "(+1)", 0 → "" */
export function dayOffsetLabel(dayOffset) {
  if (!dayOffset) return '';
  return dayOffset > 0 ? `(+${dayOffset})` : `(${dayOffset})`;
}

/**
 * Sinh thông tin lịch của một chuyến trên một chặng.
 * @param {object} flight bản ghi trong flights.sample.json
 */
export function scheduleFlight(flight, origin, destination) {
  const route = getRouteInfo(origin, destination);
  if (!route) return null;
  const tzDiff = route.outbound ? route.tzDiffHours : -route.tzDiffHours;
  const arrival = computeArrival(flight.departTime, route.durationMin, tzDiff);
  return {
    flightNo: route.outbound ? flight.flightNo : flight.returnFlightNo,
    airlineCode: flight.airline,
    aircraft: flight.aircraft,
    origin,
    destination,
    departTime: flight.departTime,
    arriveTime: arrival.time,
    arriveDayOffset: arrival.dayOffset,
    durationMin: route.durationMin,
    basePrice: route.basePrice,
    priceFactor: flight.priceFactor,
  };
}

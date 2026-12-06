// Dịch vụ tìm kiếm: danh mục sân bay, chuyển đổi tiêu chí ↔ URL, kiểm tra tiêu chí.
// (Giai đoạn 2 bổ sung gọi các AirlineGateway.)
import airports from '../data/airports.json';
import { PAX_LABELS, PAX_LIMITS, TRIP_TYPES, validateSearchCriteria } from '../domain/models.js';
import { todayISO } from '../utils/date.js';

export { PAX_LABELS, PAX_LIMITS, TRIP_TYPES };

export function getOrigins() {
  return airports.filter((a) => a.role === 'origin');
}

export function getDestinations() {
  return airports.filter((a) => a.role === 'destination');
}

export function getAirport(code) {
  return airports.find((a) => a.code === code) || null;
}

export function validateCriteria(criteria) {
  return validateSearchCriteria(criteria, todayISO(), {
    origins: getOrigins().map((a) => a.code),
    destinations: getDestinations().map((a) => a.code),
  });
}

// Tên tham số trên URL /ket-qua
const Q = { tripType: 'loai', origin: 'di', destination: 'den', departDate: 'ngayDi', returnDate: 'ngayVe', adults: 'nguoiLon', children: 'treEm', infants: 'emBe' };

export function criteriaToQuery(c) {
  const p = new URLSearchParams();
  p.set(Q.tripType, c.tripType === TRIP_TYPES.ROUND_TRIP ? 'khu-hoi' : 'mot-chieu');
  p.set(Q.origin, c.origin);
  p.set(Q.destination, c.destination);
  p.set(Q.departDate, c.departDate);
  if (c.tripType === TRIP_TYPES.ROUND_TRIP) p.set(Q.returnDate, c.returnDate);
  p.set(Q.adults, String(c.adults));
  p.set(Q.children, String(c.children));
  p.set(Q.infants, String(c.infants));
  return p.toString();
}

export function queryToCriteria(search) {
  const p = new URLSearchParams(search);
  const int = (k, d) => {
    const v = parseInt(p.get(k), 10);
    return Number.isNaN(v) ? d : v;
  };
  const tripType = p.get(Q.tripType) === 'khu-hoi' ? TRIP_TYPES.ROUND_TRIP : TRIP_TYPES.ONE_WAY;
  return {
    tripType,
    origin: p.get(Q.origin) || '',
    destination: p.get(Q.destination) || '',
    departDate: p.get(Q.departDate) || '',
    returnDate: tripType === TRIP_TYPES.ROUND_TRIP ? p.get(Q.returnDate) || '' : '',
    adults: int(Q.adults, 1),
    children: int(Q.children, 0),
    infants: int(Q.infants, 0),
  };
}

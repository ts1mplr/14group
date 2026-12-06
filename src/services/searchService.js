// Dịch vụ tìm kiếm: gọi song song các AirlineGateway đang bật, áp dụng phí dịch vụ,
// hãng nào quá 5 giây không phản hồi thì bỏ qua và ghi chú (TC02).
import airports from '../data/airports.json';
import airlines from '../data/airlines.json';
import { AIRLINE_TIMEOUT_MS } from '../config.js';
import { AppError, ERROR_CODES } from '../domain/errors.js';
import { dayOffsetLabel } from '../domain/flightSchedule.js';
import { PAX_LABELS, PAX_LIMITS, TRIP_TYPES, validateSearchCriteria } from '../domain/models.js';
import { FARE_CLASSES, TAX_PER_SEGMENT } from '../domain/priceCalculator.js';
import { getAirlineGateway } from '../gateways/index.js';
import * as store from '../store/bookingStore.js';
import { todayISO } from '../utils/date.js';

export { PAX_LABELS, PAX_LIMITS, TRIP_TYPES, FARE_CLASSES, dayOffsetLabel };

// ---------- Danh mục ----------

export const getOrigins = () => airports.filter((a) => a.role === 'origin');
export const getDestinations = () => airports.filter((a) => a.role === 'destination');
export const getAirport = (code) => airports.find((a) => a.code === code) || null;
export const getAirlines = () => airlines;
export const getAirline = (code) => airlines.find((a) => a.code === code) || null;

export function validateCriteria(criteria) {
  return validateSearchCriteria(criteria, todayISO(), {
    origins: getOrigins().map((a) => a.code),
    destinations: getDestinations().map((a) => a.code),
  });
}

// ---------- Tiêu chí ↔ URL ----------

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
    origin: (p.get(Q.origin) || '').toUpperCase(),
    destination: (p.get(Q.destination) || '').toUpperCase(),
    departDate: p.get(Q.departDate) || '',
    returnDate: tripType === TRIP_TYPES.ROUND_TRIP ? p.get(Q.returnDate) || '' : '',
    adults: int(Q.adults, 1),
    children: int(Q.children, 0),
    infants: int(Q.infants, 0),
  };
}

// ---------- Tìm chuyến ----------

function withTimeout(promise, ms, airline) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(
      () => reject(new AppError(ERROR_CODES.AIRLINE_TIMEOUT, `${airline.name} không phản hồi sau ${ms / 1000} giây.`)),
      ms,
    );
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/** Chuẩn hóa một chuyến về dạng hiển thị, gắn tên hãng, thuế phí, phí dịch vụ. */
function toFlightView(raw, airline, serviceFee) {
  return {
    id: `${raw.flightNo}|${raw.date}`,
    airlineCode: airline.code,
    airlineName: airline.name,
    flightNo: raw.flightNo,
    aircraft: raw.aircraft,
    origin: raw.origin,
    destination: raw.destination,
    date: raw.date,
    departTime: raw.departTime,
    arriveTime: raw.arriveTime,
    arriveDayOffset: raw.arriveDayOffset,
    durationMin: raw.durationMin,
    serviceFee,
    taxPerAdult: TAX_PER_SEGMENT.ADT,
    fares: raw.fares.map((f) => ({ ...f, ...pickFareInfo(f.fareClass) })),
  };
}

function pickFareInfo(code) {
  const fc = FARE_CLASSES[code];
  return { label: fc.label, cabinBag: fc.cabinBag, checkedBag: fc.checkedBag, refund: fc.refund, change: fc.change, freeSeat: fc.freeSeat };
}

/** Tìm chuyến cho một chặng ở tất cả các hãng đang bật. */
export async function searchLeg({ origin, destination, date, seatedPax }, { timeoutMs = AIRLINE_TIMEOUT_MS } = {}) {
  const enabled = store.getAirlineEnabled();
  const fees = store.getServiceFees();
  const active = airlines.filter((a) => enabled[a.code] !== false);

  const results = await Promise.allSettled(
    active.map((a) => withTimeout(getAirlineGateway(a.code).search({ origin, destination, date, seatedPax }), timeoutMs, a)),
  );

  const flights = [];
  const failures = [];
  results.forEach((r, i) => {
    const a = active[i];
    if (r.status === 'fulfilled') flights.push(...r.value.map((f) => toFlightView(f, a, fees[a.code])));
    else
      failures.push({
        airlineCode: a.code,
        airlineName: a.name,
        code: r.reason?.code || ERROR_CODES.AIRLINE_TIMEOUT,
        message: r.reason?.message || `${a.name} không phản hồi.`,
      });
  });
  return { flights: sortFlights(flights, 'price'), failures };
}

/**
 * Tìm chuyến theo tiêu chí; vé khứ hồi tìm song song cả chiều về.
 * @returns {Promise<{ outbound, inbound|null }>}
 */
export async function search(criteria, options) {
  const errors = validateCriteria(criteria);
  if (Object.keys(errors).length) {
    throw new AppError(ERROR_CODES.VALIDATION_ERROR, 'Tiêu chí tìm kiếm chưa hợp lệ.', { errors });
  }
  const seatedPax = criteria.adults + criteria.children;
  const legs = [searchLeg({ origin: criteria.origin, destination: criteria.destination, date: criteria.departDate, seatedPax }, options)];
  if (criteria.tripType === TRIP_TYPES.ROUND_TRIP) {
    legs.push(searchLeg({ origin: criteria.destination, destination: criteria.origin, date: criteria.returnDate, seatedPax }, options));
  }
  const [outbound, inbound = null] = await Promise.all(legs);
  return { outbound, inbound };
}

export const lowestFare = (flight) => Math.min(...flight.fares.filter((f) => !f.soldOut).map((f) => f.adultFare), Infinity);

/** Sắp xếp: 'price' giá thấp nhất, 'time' giờ bay sớm nhất. */
export function sortFlights(flights, by = 'price') {
  const list = [...flights];
  if (by === 'time') list.sort((a, b) => a.departTime.localeCompare(b.departTime));
  else list.sort((a, b) => lowestFare(a) - lowestFare(b) || a.departTime.localeCompare(b.departTime));
  return list;
}

/** Lọc theo danh sách mã hãng; rỗng = tất cả. */
export function filterFlights(flights, airlineCodes = []) {
  return airlineCodes.length ? flights.filter((f) => airlineCodes.includes(f.airlineCode)) : flights;
}

// Kho dữ liệu của đại lý: giữ trong bộ nhớ và đồng bộ xuống localStorage.
// Chỉ services được dùng module này.
import airlines from '../data/airlines.json';
import staff from '../data/staff.json';
import { DEFAULT_SERVICE_FEE } from '../domain/priceCalculator.js';
import { readJSON, removeKey, writeJSON } from '../utils/storage.js';

const KEY = 'fba:agency:v1';
const SESSION_KEY = 'fba:admin-session';

function initialState() {
  return {
    version: 1,
    seeded: false,
    orderSeq: 0,
    bookings: [],
    serviceFees: Object.fromEntries(airlines.map((a) => [a.code, DEFAULT_SERVICE_FEE])),
    airlineEnabled: Object.fromEntries(airlines.map((a) => [a.code, true])),
    staff: staff.map((s) => ({ ...s })),
  };
}

let state = { ...initialState(), ...readJSON(KEY, {}) };
const listeners = new Set();

function persist() {
  writeJSON(KEY, state);
}

function emit() {
  listeners.forEach((fn) => fn(state));
}

// Đồng bộ giữa các tab trình duyệt (ví dụ trang khách và trang quản trị mở song song).
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    state = { ...initialState(), ...readJSON(KEY, {}) };
    emit();
  });
}

export const getState = () => state;

/** Cập nhật trạng thái bằng hàm thuần (prev) => next. */
export function update(fn) {
  state = fn(state);
  persist();
  emit();
  return state;
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// ---- Đơn đặt vé ----

export const getBookings = () => state.bookings;

export const getBooking = (id) => state.bookings.find((b) => b.id === id) || null;

export function saveBooking(booking) {
  update((s) => {
    const exists = s.bookings.some((b) => b.id === booking.id);
    return {
      ...s,
      bookings: exists ? s.bookings.map((b) => (b.id === booking.id ? booking : b)) : [booking, ...s.bookings],
    };
  });
  return booking;
}

/** Cấp số thứ tự mã đơn tiếp theo (tăng dần, không dùng lại). */
export function nextOrderSeq() {
  const seq = state.orderSeq + 1;
  update((s) => ({ ...s, orderSeq: seq }));
  return seq;
}

// ---- Cấu hình ----

export const getServiceFees = () => ({ ...state.serviceFees });

export function setServiceFees(fees) {
  update((s) => ({ ...s, serviceFees: { ...s.serviceFees, ...fees } }));
}

export const getAirlineEnabled = () => ({ ...state.airlineEnabled });

export function setAirlineEnabled(code, enabled) {
  update((s) => ({ ...s, airlineEnabled: { ...s.airlineEnabled, [code]: enabled } }));
}

export const getStaff = () => state.staff;

export function updateStaff(id, patch) {
  update((s) => ({ ...s, staff: s.staff.map((u) => (u.id === id ? { ...u, ...patch } : u)) }));
}

// ---- Dữ liệu mẫu ----

export const isSeeded = () => state.seeded;

export function seed({ bookings, orderSeq }) {
  update((s) => ({ ...s, seeded: true, bookings, orderSeq }));
}

/** Xóa toàn bộ dữ liệu demo của đại lý (panel debug). */
export function resetAll() {
  removeKey(KEY);
  state = initialState();
  persist();
  emit();
}

// ---- Phiên đăng nhập quản trị (sessionStorage) ----

export const getAdminSession = () => readJSON(SESSION_KEY, null, 'session');
export function setAdminSession(session) {
  writeJSON(SESSION_KEY, session, 'session');
  emit();
}

export function clearAdminSession() {
  removeKey(SESSION_KEY, 'session');
  emit();
}

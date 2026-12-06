// Công tắc giả lập lỗi cho các mock gateway (điều khiển từ panel debug qua debugService).
// Lỗi “một lần” tự tắt sau khi đã xảy ra, để kịch bản test đi tiếp được.
import { readJSON, writeJSON } from '../utils/storage.js';

const KEY = 'fba:debug-flags';

export const SIMULATION_FLAGS = Object.freeze([
  { key: 'vuTimeout', label: 'Hãng VU không phản hồi (timeout)', oneShot: false },
  { key: 'seatTaken', label: 'Giữ chỗ trả SEAT_TAKEN', oneShot: true },
  { key: 'priceUp', label: 'Reprice trả giá cao hơn 300.000 ₫', oneShot: true },
  { key: 'issueFail', label: 'Xuất vé trả ISSUE_FAILED', oneShot: true },
  { key: 'shortHold', label: 'Rút thời hạn giữ chỗ còn 30 giây', oneShot: false },
]);

export const PRICE_UP_AMOUNT = 300000;
export const SHORT_HOLD_MS = 30 * 1000;

const DEFAULTS = { vuTimeout: false, seatTaken: false, priceUp: false, issueFail: false, shortHold: false };

let flags = { ...DEFAULTS, ...readJSON(KEY, {}) };
let latencyEnabled = true;
const listeners = new Set();

function emit() {
  writeJSON(KEY, flags);
  listeners.forEach((fn) => fn(flags));
}

export const getFlags = () => ({ ...flags });

export function setFlag(key, value) {
  if (!(key in DEFAULTS)) return;
  flags = { ...flags, [key]: Boolean(value) };
  emit();
}

export function resetFlags() {
  flags = { ...DEFAULTS };
  emit();
}

export const isOn = (key) => Boolean(flags[key]);

/** Dùng một lỗi “một lần”: trả true nếu đang bật và tắt luôn công tắc. */
export function consume(key) {
  if (!flags[key]) return false;
  setFlag(key, false);
  return true;
}

export function subscribeFlags(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Tắt độ trễ giả (dùng trong test). */
export function setLatencyEnabled(v) {
  latencyEnabled = v;
}

export function fakeDelay(min = 300, max = 1200) {
  if (!latencyEnabled) return Promise.resolve();
  const ms = min + Math.floor(Math.random() * (max - min + 1));
  return new Promise((r) => setTimeout(r, ms));
}

// Công tắc giả lập lỗi cho các mock gateway (điều khiển từ panel debug qua debugService).
// Lỗi “một lần” tự tắt sau khi đã xảy ra, để kịch bản test đi tiếp được.
import { readJSON, writeJSON } from '../utils/storage.js';

const KEY = 'fba:debug-flags';

export const SIMULATION_FLAGS = Object.freeze([
  {
    key: 'vuTimeout',
    label: 'Hãng VU không phản hồi (timeout)',
    hint: 'Tìm chuyến: Vietravel Airlines không trả lời trong 5 giây, trang kết quả vẫn hiện 3 hãng còn lại (TC02).',
    oneShot: false,
  },
  {
    key: 'seatTaken',
    label: 'Giữ chỗ trả SEAT_TAKEN',
    hint: 'Lần giữ chỗ tiếp theo: ghế khách chọn vừa bị người khác lấy, phải chọn ghế khác (TC07).',
    oneShot: true,
  },
  {
    key: 'priceUp',
    label: 'Reprice trả giá cao hơn 300.000 ₫',
    hint: 'Lần kiểm tra giá tiếp theo ở bước thanh toán: giá tăng, chỉ thu tiền khi khách đồng ý (TC10).',
    oneShot: true,
  },
  {
    key: 'issueFail',
    label: 'Xuất vé trả ISSUE_FAILED',
    hint: 'Lần xuất vé tiếp theo lỗi, đơn chuyển Cần xử lý để nhân viên đặt lại (TC11, TC12).',
    oneShot: true,
  },
  {
    key: 'shortHold',
    label: 'Rút thời hạn giữ chỗ còn 30 giây',
    hint: 'Áp dụng cho các lần giữ chỗ mới: hết 30 giây chưa thanh toán thì đơn Hết hạn (TC09).',
    oneShot: false,
  },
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

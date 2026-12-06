// Dịch vụ cho panel giả lập lỗi (chỉ hiện khi chạy dev hoặc URL có ?debug=1).
import {
  getFlags,
  resetFlags,
  setFlag,
  SIMULATION_FLAGS,
  subscribeFlags,
} from '../gateways/simulation.js';
import { airlineGatewayCodes } from '../gateways/index.js';
import * as store from '../store/bookingStore.js';
import { removeKey } from '../utils/storage.js';
import { init } from './bookingService.js';

export { SIMULATION_FLAGS, getFlags, setFlag, subscribeFlags };

const DEBUG_SESSION_KEY = 'fba:debug-visible';

/** Panel hiện khi chạy dev, hoặc khi URL (kể cả phần sau #) có debug=1. Ghi nhớ trong phiên. */
export function isDebugVisible(href = typeof window !== 'undefined' ? window.location.href : '') {
  if (import.meta.env?.DEV) return true;
  if (/[?&]debug=1\b/.test(href)) {
    try {
      sessionStorage.setItem(DEBUG_SESSION_KEY, '1');
    } catch {
      /* bỏ qua */
    }
    return true;
  }
  try {
    return sessionStorage.getItem(DEBUG_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

/** Xóa toàn bộ dữ liệu demo (đơn, cấu hình, kho chỗ của các hãng) và nạp lại đơn mẫu. */
export function resetDemoData() {
  store.resetAll();
  airlineGatewayCodes().forEach((c) => removeKey(`fba:airline:${c}`));
  removeKey('fba:outbox');
  resetFlags();
  init();
}

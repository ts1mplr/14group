// Mã lỗi dùng chung giữa domain, gateway và service.
export const ERROR_CODES = Object.freeze({
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  SEAT_TAKEN: 'SEAT_TAKEN',
  FARE_SOLD_OUT: 'FARE_SOLD_OUT',
  PRICE_CHANGED: 'PRICE_CHANGED',
  HOLD_EXPIRED: 'HOLD_EXPIRED',
  SEAT_RULE_VIOLATION: 'SEAT_RULE_VIOLATION',
  PASSPORT_EXPIRING: 'PASSPORT_EXPIRING',
  AIRLINE_TIMEOUT: 'AIRLINE_TIMEOUT',
  ISSUE_FAILED: 'ISSUE_FAILED',
});

export class AppError extends Error {
  /**
   * @param {string} code  một giá trị trong ERROR_CODES
   * @param {string} message thông báo tiếng Việt hiển thị cho người dùng
   * @param {object} [details] dữ liệu kèm theo (ví dụ ghế bị trùng, giá mới)
   */
  constructor(code, message, details = {}) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.details = details;
  }
}

export const isAppError = (e, code) => e instanceof AppError && (!code || e.code === code);

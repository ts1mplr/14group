// Máy trạng thái của đơn đặt vé. Mọi thay đổi trạng thái phải đi qua transition().
import { AppError, ERROR_CODES } from './errors.js';

export const BOOKING_STATUS = Object.freeze({
  DRAFT: 'DRAFT',
  ON_HOLD: 'ON_HOLD',
  PAID: 'PAID',
  TICKETED: 'TICKETED',
  NEEDS_ACTION: 'NEEDS_ACTION',
  EXPIRED: 'EXPIRED',
  CANCEL_REQUESTED: 'CANCEL_REQUESTED',
  CANCELLED: 'CANCELLED',
});

export const BOOKING_STATUS_LABELS = Object.freeze({
  DRAFT: 'Nháp',
  ON_HOLD: 'Đang giữ chỗ',
  PAID: 'Đã thanh toán',
  TICKETED: 'Đã xuất vé',
  NEEDS_ACTION: 'Cần xử lý',
  EXPIRED: 'Hết hạn',
  CANCEL_REQUESTED: 'Yêu cầu hủy',
  CANCELLED: 'Đã hủy',
});

const S = BOOKING_STATUS;

/** Bảng chuyển trạng thái hợp lệ. */
export const TRANSITIONS = Object.freeze({
  [S.DRAFT]: [S.ON_HOLD],
  [S.ON_HOLD]: [S.PAID, S.EXPIRED],
  [S.PAID]: [S.TICKETED, S.NEEDS_ACTION],
  [S.NEEDS_ACTION]: [S.TICKETED, S.CANCELLED],
  [S.TICKETED]: [S.CANCEL_REQUESTED],
  [S.CANCEL_REQUESTED]: [S.CANCELLED, S.TICKETED],
  [S.EXPIRED]: [],
  [S.CANCELLED]: [],
});

export const isTerminal = (status) => (TRANSITIONS[status] || []).length === 0;

export function canTransition(from, to) {
  return (TRANSITIONS[from] || []).includes(to);
}

/**
 * Chuyển trạng thái đơn. Trả về đơn mới (không sửa đơn cũ), có thêm một dòng lịch sử.
 * @param {object} booking
 * @param {string} to trạng thái đích
 * @param {object} [meta] { actor, action, note, at }
 */
export function transition(booking, to, { actor = 'Hệ thống', action, note = '', at = new Date().toISOString() } = {}) {
  if (!BOOKING_STATUS[to]) throw new AppError(ERROR_CODES.VALIDATION_ERROR, `Trạng thái không tồn tại: ${to}`);
  if (!canTransition(booking.status, to)) {
    throw new AppError(
      ERROR_CODES.VALIDATION_ERROR,
      `Không thể chuyển đơn từ “${BOOKING_STATUS_LABELS[booking.status]}” sang “${BOOKING_STATUS_LABELS[to]}”.`,
      { from: booking.status, to },
    );
  }
  return {
    ...booking,
    status: to,
    updatedAt: at,
    history: [
      ...(booking.history || []),
      { at, from: booking.status, to, action: action || BOOKING_STATUS_LABELS[to], actor, note },
    ],
  };
}

/** Ghi lịch sử mà không đổi trạng thái (ví dụ gửi nhắc thanh toán, khách đồng ý giá mới). */
export function addHistory(booking, { actor = 'Hệ thống', action, note = '', at = new Date().toISOString() }) {
  return {
    ...booking,
    updatedAt: at,
    history: [...(booking.history || []), { at, from: booking.status, to: booking.status, action, actor, note }],
  };
}

/** QT06: đơn Đang giữ chỗ đã quá hạn giữ chỗ chưa. */
export function isHoldExpired(booking, now = Date.now()) {
  return booking.status === S.ON_HOLD && !!booking.holdExpiresAt && new Date(booking.holdExpiresAt).getTime() <= now;
}

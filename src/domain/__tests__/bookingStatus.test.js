import { describe, expect, it } from 'vitest';
import {
  addHistory,
  BOOKING_STATUS as S,
  BOOKING_STATUS_LABELS,
  canTransition,
  isHoldExpired,
  isTerminal,
  transition,
} from '../bookingStatus.js';
import { formatOrderCode } from '../models.js';

const draft = { id: 'DL-VJ-260612-00001', status: S.DRAFT, history: [] };

describe('bookingStatus', () => {
  it('đủ 8 trạng thái, tên tiếng Việt', () => {
    expect(Object.keys(S)).toHaveLength(8);
    expect(BOOKING_STATUS_LABELS.NEEDS_ACTION).toBe('Cần xử lý');
    expect(BOOKING_STATUS_LABELS.CANCEL_REQUESTED).toBe('Yêu cầu hủy');
  });

  it('luồng chuẩn: Nháp → Đang giữ chỗ → Đã thanh toán → Đã xuất vé', () => {
    let b = transition(draft, S.ON_HOLD, { actor: 'Khách hàng' });
    b = transition(b, S.PAID);
    b = transition(b, S.TICKETED);
    expect(b.status).toBe(S.TICKETED);
    expect(b.history.map((h) => h.to)).toEqual([S.ON_HOLD, S.PAID, S.TICKETED]);
    expect(b.history[0].actor).toBe('Khách hàng');
    expect(draft.status).toBe(S.DRAFT); // không sửa đơn cũ
  });

  it('QT06: Đang giữ chỗ → Hết hạn', () => {
    expect(canTransition(S.ON_HOLD, S.EXPIRED)).toBe(true);
    expect(isTerminal(S.EXPIRED)).toBe(true);
  });

  it('xuất vé lỗi → Cần xử lý → nhân viên đặt lại → Đã xuất vé (TC11, TC12)', () => {
    expect(canTransition(S.PAID, S.NEEDS_ACTION)).toBe(true);
    expect(canTransition(S.NEEDS_ACTION, S.TICKETED)).toBe(true);
    expect(canTransition(S.NEEDS_ACTION, S.CANCELLED)).toBe(true);
  });

  it('QT09: hủy vé phải qua yêu cầu hủy và nhân viên xác nhận (TC13)', () => {
    expect(canTransition(S.TICKETED, S.CANCELLED)).toBe(false);
    expect(canTransition(S.TICKETED, S.CANCEL_REQUESTED)).toBe(true);
    expect(canTransition(S.CANCEL_REQUESTED, S.CANCELLED)).toBe(true);
    expect(canTransition(S.CANCEL_REQUESTED, S.TICKETED)).toBe(true);
  });

  it('chuyển trạng thái không hợp lệ thì ném lỗi VALIDATION_ERROR', () => {
    expect(() => transition(draft, S.TICKETED)).toThrowError(/Không thể chuyển/);
    try {
      transition({ ...draft, status: S.EXPIRED }, S.PAID);
    } catch (e) {
      expect(e.code).toBe('VALIDATION_ERROR');
    }
  });

  it('addHistory ghi lịch sử mà không đổi trạng thái', () => {
    const b = addHistory({ ...draft, status: S.ON_HOLD }, { actor: 'Trần Minh Đức', action: 'Gửi nhắc thanh toán' });
    expect(b.status).toBe(S.ON_HOLD);
    expect(b.history.at(-1)).toMatchObject({ actor: 'Trần Minh Đức', action: 'Gửi nhắc thanh toán' });
  });

  it('isHoldExpired', () => {
    const now = Date.parse('2026-12-06T10:00:00Z');
    expect(isHoldExpired({ status: S.ON_HOLD, holdExpiresAt: '2026-12-06T09:59:59Z' }, now)).toBe(true);
    expect(isHoldExpired({ status: S.ON_HOLD, holdExpiresAt: '2026-12-06T10:15:00Z' }, now)).toBe(false);
    expect(isHoldExpired({ status: S.PAID, holdExpiresAt: '2026-12-06T09:00:00Z' }, now)).toBe(false);
  });

  it('mã đơn dạng DL-<hãng>-<yyddmm>-<số thứ tự>', () => {
    expect(formatOrderCode({ airlineCode: 'VJ', date: new Date(2026, 11, 6), seq: 1 })).toBe('DL-VJ-260612-00001');
    expect(formatOrderCode({ airlineCode: 'VN', date: new Date(2027, 0, 25), seq: 123 })).toBe('DL-VN-272501-00123');
  });
});

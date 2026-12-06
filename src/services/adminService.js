// Dịch vụ khu quản trị: đăng nhập (so sánh phía client – bản demo), xử lý đơn, cấu hình.
import airports from '../data/airports.json';
import airlines from '../data/airlines.json';
import { addHistory, BOOKING_STATUS, BOOKING_STATUS_LABELS, transition } from '../domain/bookingStatus.js';
import { AppError, ERROR_CODES } from '../domain/errors.js';
import { calculateRefund } from '../domain/priceCalculator.js';
import { getAirlineGateway, notificationGateway, paymentGateway } from '../gateways/index.js';
import * as store from '../store/bookingStore.js';
import { listBookings } from './bookingService.js';
import { rebookAndIssue as rebook } from './ticketService.js';

export const ROLES = Object.freeze({ MANAGER: 'MANAGER', STAFF: 'STAFF' });
export const ROLE_LABELS = Object.freeze({ MANAGER: 'Quản lý', STAFF: 'Nhân viên' });

// ---------- Đăng nhập ----------

export function login(email, password) {
  const user = store.getStaff().find((u) => u.email === String(email || '').trim().toLowerCase());
  if (!user || user.password !== password) throw new AppError(ERROR_CODES.VALIDATION_ERROR, 'Email hoặc mật khẩu không đúng.');
  if (user.locked) throw new AppError(ERROR_CODES.VALIDATION_ERROR, 'Tài khoản đã bị khóa. Vui lòng liên hệ quản lý.');
  const session = { id: user.id, email: user.email, name: user.name, role: user.role };
  store.setAdminSession(session);
  return session;
}

export function logout() {
  store.clearAdminSession();
}

/** Người dùng đang đăng nhập; tự đăng xuất nếu tài khoản vừa bị khóa. */
export function getCurrentUser() {
  const s = store.getAdminSession();
  if (!s) return null;
  const u = store.getStaff().find((x) => x.id === s.id);
  if (!u || u.locked) {
    store.clearAdminSession();
    return null;
  }
  return { ...s, role: u.role, name: u.name };
}

export const isManager = (user) => user?.role === ROLES.MANAGER;

function requireUser({ manager = false } = {}) {
  const u = getCurrentUser();
  if (!u) throw new AppError(ERROR_CODES.VALIDATION_ERROR, 'Phiên đăng nhập đã hết. Vui lòng đăng nhập lại.');
  if (manager && !isManager(u)) throw new AppError(ERROR_CODES.VALIDATION_ERROR, 'Chức năng chỉ dành cho Quản lý.');
  return u;
}

const actorName = (u) => `${u.name} (${ROLE_LABELS[u.role]})`;

export const subscribe = (fn) => store.subscribe(fn);

// ---------- Đơn đặt vé ----------

export { BOOKING_STATUS, BOOKING_STATUS_LABELS };

const paxFullName = (p) => `${p.lastName} ${p.firstName}`.trim();

/** Lọc theo trạng thái và từ khóa (mã đơn hoặc tên khách). */
export function getBookings({ status = 'ALL', query = '' } = {}) {
  const q = query.trim().toUpperCase();
  return listBookings()
    .filter((b) => status === 'ALL' || b.status === status)
    .filter((b) => !q || b.id.includes(q) || b.passengers.some((p) => paxFullName(p).toUpperCase().includes(q)))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getStats() {
  const stats = Object.fromEntries(Object.keys(BOOKING_STATUS).map((k) => [k, 0]));
  for (const b of listBookings()) stats[b.status] += 1;
  return stats;
}

/** Số đơn cần nhân viên xử lý: Cần xử lý + Yêu cầu hủy. */
export function getPendingCount() {
  const s = getStats();
  return s.NEEDS_ACTION + s.CANCEL_REQUESTED;
}

/** Các thao tác được phép theo trạng thái đơn. */
export function getAvailableActions(booking) {
  switch (booking?.status) {
    case BOOKING_STATUS.NEEDS_ACTION:
      return [
        { id: 'rebook', label: 'Đặt lại và xuất vé', variant: 'primary' },
        { id: 'refund', label: 'Hủy và hoàn tiền', variant: 'danger', confirm: true },
      ];
    case BOOKING_STATUS.CANCEL_REQUESTED:
      return [
        { id: 'confirmCancel', label: 'Xác nhận hủy', variant: 'danger', confirm: true },
        { id: 'rejectCancel', label: 'Từ chối, giữ vé', variant: 'secondary' },
      ];
    case BOOKING_STATUS.ON_HOLD:
      return [{ id: 'remind', label: 'Gửi nhắc thanh toán', variant: 'primary' }];
    default:
      return [];
  }
}

const releaseAtAirlines = (booking) =>
  Promise.allSettled(
    [...new Map(booking.segments.filter((s) => s.pnr).map((s) => [s.pnr, s.airlineCode]))].map(([pnr, code]) =>
      getAirlineGateway(code).cancel(pnr),
    ),
  );

async function refundAndCancel(booking, { full, actor, action, note }) {
  const { refundable } = calculateRefund(booking.price, booking.segments, { full });
  let refund = null;
  if (booking.payment && refundable > 0) {
    refund = await paymentGateway.refund({ transactionId: booking.payment.transactionId, amount: refundable });
  }
  await releaseAtAirlines(booking);
  const next = transition({ ...booking, refund: refund ? { ...refund, amount: refundable } : null }, BOOKING_STATUS.CANCELLED, {
    actor,
    action,
    note: `${note} Hoàn ${refundable.toLocaleString('vi-VN')} ₫.`,
  });
  return store.saveBooking(next);
}

/** Thực hiện một thao tác của nhân viên trên đơn. Mọi thao tác ghi lịch sử kèm tên nhân viên. */
export async function performAction(bookingId, actionId, { note = '' } = {}) {
  const user = requireUser();
  const actor = actorName(user);
  const booking = store.getBooking(bookingId);
  if (!booking) throw new AppError(ERROR_CODES.VALIDATION_ERROR, 'Không tìm thấy đơn.');
  if (!getAvailableActions(booking).some((a) => a.id === actionId)) {
    throw new AppError(ERROR_CODES.VALIDATION_ERROR, `Thao tác không hợp lệ với đơn ${BOOKING_STATUS_LABELS[booking.status]}.`);
  }
  switch (actionId) {
    case 'rebook':
      return rebook(bookingId, actor);
    case 'refund':
      return refundAndCancel(booking, {
        full: true,
        actor,
        action: 'Hủy và hoàn tiền',
        note: note || 'Không xuất được vé, hoàn toàn bộ tiền cho khách.',
      });
    case 'confirmCancel':
      return refundAndCancel(booking, {
        full: false,
        actor,
        action: 'Xác nhận hủy',
        note: note || 'Hủy theo yêu cầu của khách, hoàn tiền theo điều kiện hạng giá.',
      });
    case 'rejectCancel':
      return store.saveBooking(
        transition(booking, BOOKING_STATUS.TICKETED, { actor, action: 'Từ chối yêu cầu hủy', note: note || 'Giữ nguyên vé.' }),
      );
    case 'remind': {
      await notificationGateway.send({
        to: booking.contact.email,
        subject: `Nhắc thanh toán đơn ${booking.id}`,
        body: `Đơn ${booking.id} đang được giữ chỗ đến ${new Date(booking.holdExpiresAt).toLocaleString('vi-VN')}.`,
      });
      return store.saveBooking(
        addHistory(booking, { actor, action: 'Gửi nhắc thanh toán', note: note || `Đã gửi email tới ${booking.contact.email}.` }),
      );
    }
    default:
      throw new AppError(ERROR_CODES.VALIDATION_ERROR, 'Thao tác không hỗ trợ.');
  }
}

export function estimateRefund(booking, full = false) {
  return calculateRefund(booking.price, booking.segments, { full });
}

// ---------- Phí dịch vụ (Quản lý) ----------

export function getServiceFees() {
  return airlines.map((a) => ({ ...a, fee: store.getServiceFees()[a.code] }));
}

export function saveServiceFees(fees) {
  const user = requireUser({ manager: true });
  for (const [code, fee] of Object.entries(fees)) {
    if (!Number.isInteger(fee) || fee < 0 || fee > 5000000) {
      throw new AppError(ERROR_CODES.VALIDATION_ERROR, `Phí dịch vụ của ${code} phải là số nguyên từ 0 đến 5.000.000 ₫.`);
    }
  }
  store.setServiceFees(fees);
  return { savedBy: user.name };
}

// ---------- Hãng và sân bay (Quản lý) ----------

export function getAirlinesWithStatus() {
  const enabled = store.getAirlineEnabled();
  return airlines.map((a) => ({ ...a, enabled: enabled[a.code] !== false }));
}

export function setAirlineEnabled(code, value) {
  requireUser({ manager: true });
  store.setAirlineEnabled(code, Boolean(value));
}

export const getAirports = () => airports;

// ---------- Tài khoản nhân viên (Quản lý) ----------

export function listStaff() {
  return store.getStaff().map(({ password, ...u }) => u);
}

export function setStaffLocked(userId, locked) {
  const me = requireUser({ manager: true });
  if (userId === me.id) throw new AppError(ERROR_CODES.VALIDATION_ERROR, 'Không thể tự khóa tài khoản đang đăng nhập.');
  store.updateStaff(userId, { locked: Boolean(locked) });
}

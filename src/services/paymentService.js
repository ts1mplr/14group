// Dịch vụ thanh toán: xác nhận lại giá với hãng (QT07), thu tiền giả lập, rồi xuất vé.
import { addHistory, BOOKING_STATUS, isHoldExpired, transition } from '../domain/bookingStatus.js';
import { AppError, ERROR_CODES } from '../domain/errors.js';
import { calculateBookingPrice } from '../domain/priceCalculator.js';
import { getAirlineGateway, paymentGateway } from '../gateways/index.js';
import { PAYMENT_METHODS } from '../gateways/paymentGatewayMock.js';
import * as store from '../store/bookingStore.js';
import { expireBooking } from './bookingService.js';
import { issueTickets } from './ticketService.js';

export const getPaymentMethods = () => PAYMENT_METHODS;

function requireOnHold(bookingId) {
  const booking = store.getBooking(bookingId);
  if (!booking) throw new AppError(ERROR_CODES.VALIDATION_ERROR, 'Không tìm thấy đơn.');
  if (isHoldExpired(booking)) {
    expireBooking(bookingId);
    throw new AppError(ERROR_CODES.HOLD_EXPIRED, 'Thời hạn giữ chỗ đã hết, đơn đã chuyển sang Hết hạn.');
  }
  if (booking.status === BOOKING_STATUS.EXPIRED) throw new AppError(ERROR_CODES.HOLD_EXPIRED, 'Đơn đã hết hạn giữ chỗ.');
  if (booking.status !== BOOKING_STATUS.ON_HOLD) {
    throw new AppError(ERROR_CODES.VALIDATION_ERROR, 'Đơn không ở trạng thái Đang giữ chỗ.');
  }
  return booking;
}

/**
 * QT07: hỏi lại giá của hãng. Nếu tổng tiền thay đổi, lưu giá mới chờ khách đồng ý
 * và ném PRICE_CHANGED kèm { oldTotal, newTotal, newPrice }.
 */
export async function reprice(bookingId) {
  let booking = requireOnHold(bookingId);
  const fares = {};
  try {
    for (const pnr of new Set(booking.segments.map((s) => s.pnr))) {
      const seg = booking.segments.find((s) => s.pnr === pnr);
      Object.assign(fares, (await getAirlineGateway(seg.airlineCode).reprice(pnr)).fares);
    }
  } catch (err) {
    if (err.code === ERROR_CODES.HOLD_EXPIRED) expireBooking(bookingId, Infinity);
    throw err;
  }
  const newPrice = calculateBookingPrice({
    segments: booking.segments,
    passengers: booking.passengers,
    seats: booking.seats,
    serviceFees: Object.fromEntries(booking.segments.map((s) => [s.airlineCode, s.serviceFee])),
    fareOverrides: fares,
  });
  booking = store.getBooking(bookingId);
  if (newPrice.total !== booking.price.total) {
    const oldTotal = booking.price.total;
    if (booking.pendingPrice?.total !== newPrice.total) {
      store.saveBooking(
        addHistory(
          { ...booking, pendingPrice: newPrice },
          { action: 'Hãng báo giá mới', note: `Tổng tiền đổi từ ${oldTotal.toLocaleString('vi-VN')} ₫ thành ${newPrice.total.toLocaleString('vi-VN')} ₫. Chờ khách đồng ý.` },
        ),
      );
    }
    throw new AppError(ERROR_CODES.PRICE_CHANGED, 'Hãng vừa cập nhật giá. Vui lòng xem giá mới trước khi thanh toán.', {
      oldTotal,
      newTotal: newPrice.total,
      newPrice,
    });
  }
  return booking;
}

/** Khách đồng ý giá mới (TC10). */
export function acceptNewPrice(bookingId) {
  const booking = requireOnHold(bookingId);
  if (!booking.pendingPrice) return booking;
  return store.saveBooking(
    addHistory(
      { ...booking, price: booking.pendingPrice, pendingPrice: null },
      { actor: 'Khách hàng', action: 'Đồng ý giá mới', note: `Tổng tiền mới ${booking.pendingPrice.total.toLocaleString('vi-VN')} ₫.` },
    ),
  );
}

/**
 * Thanh toán: kiểm tra điều kiện → reprice (QT07) → thu tiền → Đã thanh toán → xuất vé.
 * @returns {Promise<object>} đơn cuối cùng (Đã xuất vé hoặc Cần xử lý)
 */
export async function pay(bookingId, { method, acceptConditions }) {
  if (!acceptConditions) throw new AppError(ERROR_CODES.VALIDATION_ERROR, 'Vui lòng xác nhận đã đọc điều kiện hạng giá.');
  if (!PAYMENT_METHODS.some((m) => m.code === method)) {
    throw new AppError(ERROR_CODES.VALIDATION_ERROR, 'Vui lòng chọn phương thức thanh toán.');
  }
  await reprice(bookingId); // ném PRICE_CHANGED nếu giá đổi – chỉ thu tiền khi khách đã đồng ý
  let booking = requireOnHold(bookingId);
  const payment = await paymentGateway.charge({ bookingId, amount: booking.price.total, method });
  booking = requireOnHold(bookingId);
  const label = PAYMENT_METHODS.find((m) => m.code === method).label;
  booking = transition({ ...booking, payment }, BOOKING_STATUS.PAID, {
    actor: 'Khách hàng',
    action: 'Thanh toán',
    note: `${label}, ${payment.amount.toLocaleString('vi-VN')} ₫, mã giao dịch ${payment.transactionId}.`,
  });
  store.saveBooking(booking);
  return issueTickets(bookingId);
}

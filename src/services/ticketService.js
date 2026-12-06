// Dịch vụ xuất vé: gọi hãng xuất vé; lỗi thì chuyển đơn sang Cần xử lý (TC11).
import { addHistory, BOOKING_STATUS, transition } from '../domain/bookingStatus.js';
import { AppError, ERROR_CODES, isAppError } from '../domain/errors.js';
import { getAirlineGateway, notificationGateway } from '../gateways/index.js';
import * as store from '../store/bookingStore.js';
import { holdAtAirlines } from './bookingService.js';

const pnrGroups = (booking) => {
  const map = new Map();
  for (const s of booking.segments) if (s.pnr && !map.has(s.pnr)) map.set(s.pnr, s.airlineCode);
  return [...map.entries()].map(([pnr, airlineCode]) => ({ pnr, airlineCode }));
};

async function notifyTicketed(booking) {
  try {
    await notificationGateway.send({
      to: booking.contact.email,
      subject: `Vé điện tử cho đơn ${booking.id}`,
      body: booking.tickets.map((t) => `${t.paxId} – chặng ${t.segmentIndex + 1}: ${t.ticketNo}`).join('\n'),
    });
  } catch {
    /* gửi thông báo lỗi không ảnh hưởng việc xuất vé */
  }
}

/**
 * Xuất vé cho đơn Đã thanh toán.
 * @returns {Promise<object>} đơn sau khi xử lý (Đã xuất vé hoặc Cần xử lý)
 */
export async function issueTickets(bookingId, actor = 'Hệ thống') {
  let booking = store.getBooking(bookingId);
  if (booking?.status !== BOOKING_STATUS.PAID) {
    throw new AppError(ERROR_CODES.VALIDATION_ERROR, 'Chỉ xuất vé cho đơn Đã thanh toán.');
  }
  const tickets = [...(booking.tickets || [])];
  try {
    for (const { pnr, airlineCode } of pnrGroups(booking)) {
      const res = await getAirlineGateway(airlineCode).issue(pnr);
      tickets.push(...res.tickets.filter((t) => !tickets.some((x) => x.ticketNo === t.ticketNo)));
    }
  } catch (err) {
    const message = isAppError(err) ? err.message : 'Hãng không phản hồi khi xuất vé.';
    booking = transition({ ...booking, tickets }, BOOKING_STATUS.NEEDS_ACTION, {
      actor: 'Hệ thống',
      action: 'Xuất vé lỗi',
      note: `${message} Đại lý sẽ liên hệ khách hàng.`,
    });
    store.saveBooking(booking);
    return booking;
  }
  booking = transition({ ...booking, tickets }, BOOKING_STATUS.TICKETED, {
    actor,
    action: 'Xuất vé',
    note: `Đã xuất ${tickets.length} vé điện tử.`,
  });
  store.saveBooking(booking);
  await notifyTicketed(booking);
  return booking;
}

/**
 * Nhân viên “Đặt lại và xuất vé” cho đơn Cần xử lý (TC12):
 * hủy mã đặt chỗ cũ, giữ chỗ lại với cùng hành trình, rồi xuất vé.
 */
export async function rebookAndIssue(bookingId, actor) {
  let booking = store.getBooking(bookingId);
  if (booking?.status !== BOOKING_STATUS.NEEDS_ACTION) {
    throw new AppError(ERROR_CODES.VALIDATION_ERROR, 'Chỉ đặt lại cho đơn Cần xử lý.');
  }
  try {
    await Promise.allSettled(pnrGroups(booking).map(({ pnr, airlineCode }) => getAirlineGateway(airlineCode).cancel(pnr)));
    const held = await holdAtAirlines(booking);
    const tickets = [];
    for (const { pnr, airlineCode } of pnrGroups({ segments: held.segments })) {
      const res = await getAirlineGateway(airlineCode).issue(pnr);
      tickets.push(...res.tickets);
    }
    const pnrs = [...new Set(held.segments.map((s) => s.pnr))].join(', ');
    booking = transition({ ...booking, segments: held.segments, tickets }, BOOKING_STATUS.TICKETED, {
      actor,
      action: 'Đặt lại và xuất vé',
      note: `Mã đặt chỗ mới ${pnrs}. Đã xuất ${tickets.length} vé.`,
    });
    store.saveBooking(booking);
    await notifyTicketed(booking);
    return booking;
  } catch (err) {
    store.saveBooking(addHistory(store.getBooking(bookingId), { actor, action: 'Đặt lại thất bại', note: err.message }));
    throw err;
  }
}

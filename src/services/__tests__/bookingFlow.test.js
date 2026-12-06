// Kiểm tra tích hợp tầng services với mock gateway (tắt độ trễ giả) – bám theo TC01–TC14.
import { beforeEach, describe, expect, it } from 'vitest';
import { setLatencyEnabled, setFlag, getFlags } from '../../gateways/simulation.js';
import * as search from '../searchService.js';
import * as booking from '../bookingService.js';
import * as seat from '../seatService.js';
import * as payment from '../paymentService.js';
import * as admin from '../adminService.js';
import { resetDemoData } from '../debugService.js';
import { addDaysISO, todayISO } from '../../utils/date.js';

setLatencyEnabled(false);

const depart = addDaysISO(todayISO(), 20);
const ret = addDaysISO(todayISO(), 27);
const oneWay = { tripType: 'ONE_WAY', origin: 'HAN', destination: 'NRT', departDate: depart, returnDate: '', adults: 1, children: 0, infants: 0 };

function fillPassengers(criteria) {
  const pax = booking.createPassengers(criteria);
  return booking.samplePassengerData(pax, criteria.departDate);
}

async function createHeldBooking(criteria, pick = (r) => r.outbound.flights.find((f) => f.flightNo === 'VJ 938'), fareClass = 'ECO_SAVER', seatsFn) {
  const res = await search.search(criteria);
  const out = pick(res);
  const segments = [booking.buildSegment(out, fareClass, 0, 'OUTBOUND')];
  if (res.inbound) segments.push(booking.buildSegment(res.inbound.flights.find((f) => f.flightNo === 'VJ 939'), fareClass, 1, 'INBOUND'));
  const { passengers, contact } = fillPassengers(criteria);
  const seats = seatsFn ? seatsFn(passengers) : {};
  const draft = booking.saveDraft({ criteria, segments, passengers, contact, seats });
  return booking.placeHold(draft.id);
}

beforeEach(async () => {
  resetDemoData();
  await booking.init(); // chờ đơn mẫu được giữ chỗ thật ở hãng giả lập // xóa đơn, cấu hình, kho chỗ của các hãng và nạp lại đơn mẫu
});

describe('Kịch bản kiểm thử (tầng services)', () => {
  it('nạp sẵn 8 đơn mẫu đủ các trạng thái', () => {
    const { ALL, ...stats } = admin.getStats();
    expect(ALL).toBe(8);
    expect(Object.values(stats).reduce((a, b) => a + b, 0)).toBe(8);
    expect(Object.values(stats).every((n) => n >= 1)).toBe(true);
    expect(admin.getPendingCount()).toBe(stats.NEEDS_ACTION + stats.CANCEL_REQUESTED);
  });

  it('ghế của đơn mẫu hợp lệ: không trùng ghế có người sẵn, đúng QT01–QT03', () => {
    for (const b of admin.getBookings()) {
      for (const seg of b.segments) {
        const assigned = Object.entries(b.seats[seg.index] || {});
        for (const [paxId, seatId] of assigned) {
          const pax = b.passengers.find((p) => p.id === paxId);
          expect(seat.chooseSeat({ pax, seatId, seats: [] }).ok, `${b.id} ${seatId}`).toBe(true);
          const row = Number(seatId.slice(0, -1));
          const col = 'ABCDEF'.indexOf(seatId.slice(-1));
          expect((row * 7 + col * 3) % 5, `${b.id} ${seatId} đã có người sẵn`).not.toBe(0);
        }
        expect(new Set(assigned.map(([, s]) => s)).size).toBe(assigned.length);
      }
    }
  });

  it('TC01: tìm vé một chiều ra chuyến của 4 hãng, giờ theo giờ địa phương', async () => {
    const { outbound } = await search.search(oneWay);
    expect(new Set(outbound.flights.map((f) => f.airlineCode))).toEqual(new Set(['VN', 'VJ', 'QH', 'VU']));
    expect(outbound.flights).toHaveLength(6);
    const vj = outbound.flights.find((f) => f.flightNo === 'VJ 938');
    expect(vj).toMatchObject({ departTime: '13:50', arriveTime: '21:20' });
    expect(vj.fares[0]).toMatchObject({ fareClass: 'ECO_SAVER', adultFare: 4464000 });
  });

  it('TC02: hãng VU timeout thì vẫn hiện 3 hãng còn lại', async () => {
    setFlag('vuTimeout', true);
    const { outbound } = await search.search(oneWay, { timeoutMs: 50 });
    expect(new Set(outbound.flights.map((f) => f.airlineCode))).toEqual(new Set(['VN', 'VJ', 'QH']));
    expect(outbound.failures).toMatchObject([{ airlineCode: 'VU', code: 'AIRLINE_TIMEOUT' }]);
  });

  it('TC03: khứ hồi, 2 người lớn, 4 ghế – tổng đúng QT08, kết thúc Đã xuất vé', async () => {
    const rt = { ...oneWay, tripType: 'ROUND_TRIP', returnDate: ret, adults: 2 };
    const held = await createHeldBooking(rt, undefined, 'ECO_SAVER', () => ({ 0: { ADT1: '2A', ADT2: '15D' }, 1: { ADT1: '5D', ADT2: '13A' } }));
    expect(held.status).toBe('ON_HOLD');
    const expected = 2 * 2 * (4464000 + 1250000 + 100000) + 450000 + 150000 + 250000 + 150000;
    expect(held.price.total).toBe(expected);
    const done = await payment.pay(held.id, { method: 'CARD', acceptConditions: true });
    expect(done.status).toBe('TICKETED');
    expect(done.tickets).toHaveLength(4);
    // ghế đã bán hiện trên sơ đồ
    const map = await seat.getSeatMap(done.segments[0]);
    expect(map.seats.find((s) => s.id === '2A').status).toBe('SOLD');
  });

  it('TC05/TC06: trẻ em không ngồi 11A; hai khách không trùng ghế', async () => {
    const seg = { airlineCode: 'VJ', flightNo: 'VJ 938', date: depart, fareClass: 'ECO_SAVER' };
    const { seats } = await seat.getSeatMap(seg);
    expect(seat.chooseSeat({ pax: { id: 'CHD1', type: 'CHD' }, seatId: '11A', seats }).ok).toBe(false);
    const a = seat.chooseSeat({ pax: { id: 'ADT1', type: 'ADT' }, seatId: '15C', seats });
    expect(a.ok).toBe(true);
    expect(seat.chooseSeat({ pax: { id: 'ADT2', type: 'ADT' }, seatId: '15C', seats, assignments: a.assignments }).ok).toBe(false);
  });

  it('TC07: giữ chỗ bị SEAT_TAKEN – ghế bị bỏ khỏi đơn, sơ đồ tải lại thấy ghế đã bán', async () => {
    setFlag('seatTaken', true);
    await expect(createHeldBooking(oneWay, undefined, 'ECO_SAVER', () => ({ 0: { ADT1: '15C' } }))).rejects.toMatchObject({ code: 'SEAT_TAKEN' });
    expect(getFlags().seatTaken).toBe(false); // lỗi một lần
    const draft = admin.getBookings({ status: 'DRAFT' }).find((b) => !b.seed);
    expect(draft.seats[0]).toEqual({});
    const map = await seat.getSeatMap(draft.segments[0]);
    expect(map.seats.find((s) => s.id === '15C').status).toBe('SOLD');
  });

  it('TC08: hạng Thương gia – giá ghế bằng 0 (Miễn phí)', async () => {
    const legend = seat.getSeatLegend('BUSINESS');
    expect(legend.every((l) => l.price === 0 && l.free)).toBe(true);
    const held = await createHeldBooking(oneWay, undefined, 'BUSINESS', () => ({ 0: { ADT1: '1A' } }));
    expect(held.price.totals.seat).toBe(0);
  });

  it('TC09: hết thời hạn giữ chỗ thì đơn chuyển Hết hạn và trả ghế', async () => {
    const held = await createHeldBooking(oneWay, undefined, 'ECO_SAVER', () => ({ 0: { ADT1: '16A' } }));
    booking.sweepExpired(Date.now() + 16 * 60000);
    const b = booking.getBooking(held.id);
    expect(b.status).toBe('EXPIRED');
    const map = await seat.getSeatMap(held.segments[0]);
    expect(map.seats.find((s) => s.id === '16A').status).toBe('AVAILABLE');
  });

  it('TC10: giá đổi thì chỉ thu tiền khi khách đồng ý', async () => {
    const held = await createHeldBooking(oneWay);
    setFlag('priceUp', true);
    await expect(payment.pay(held.id, { method: 'CARD', acceptConditions: true })).rejects.toMatchObject({
      code: 'PRICE_CHANGED',
      details: { oldTotal: held.price.total, newTotal: held.price.total + 300000 },
    });
    expect(booking.getBooking(held.id).status).toBe('ON_HOLD'); // chưa thu tiền
    payment.acceptNewPrice(held.id);
    const done = await payment.pay(held.id, { method: 'BANK_QR', acceptConditions: true });
    expect(done.status).toBe('TICKETED');
    expect(done.payment.amount).toBe(held.price.total + 300000);
  });

  it('TC11 + TC12: xuất vé lỗi → Cần xử lý → nhân viên đặt lại → Đã xuất vé', async () => {
    const held = await createHeldBooking(oneWay);
    setFlag('issueFail', true);
    const after = await payment.pay(held.id, { method: 'CARD', acceptConditions: true });
    expect(after.status).toBe('NEEDS_ACTION');
    expect(admin.getBookings({ status: 'NEEDS_ACTION' }).some((b) => b.id === held.id)).toBe(true);
    admin.login('nhanvien@daily.vn', 'demo123');
    const fixed = await admin.performAction(held.id, 'rebook');
    expect(fixed.status).toBe('TICKETED');
    expect(fixed.history.at(-1).actor).toMatch(/Trần Minh Đức/);
  });

  it('TC13: khách gửi yêu cầu hủy, nhân viên xác nhận, đơn chuyển Đã hủy', async () => {
    const held = await createHeldBooking(oneWay);
    const done = await payment.pay(held.id, { method: 'CARD', acceptConditions: true });
    const req = booking.requestCancel(done.id, done.contact.email, 'Đổi kế hoạch');
    expect(req.status).toBe('CANCEL_REQUESTED');
    admin.login('nhanvien@daily.vn', 'demo123');
    const c = await admin.performAction(done.id, 'confirmCancel');
    expect(c.status).toBe('CANCELLED');
  });

  it('TC14: đổi phí dịch vụ của Vietjet Air thì kết quả tìm kiếm áp dụng phí mới', async () => {
    admin.login('quanly@daily.vn', 'demo123');
    admin.saveServiceFees({ VJ: 150000 });
    const { outbound } = await search.search(oneWay);
    expect(outbound.flights.find((f) => f.flightNo === 'VJ 938').serviceFee).toBe(150000);
    expect(outbound.flights.find((f) => f.flightNo === 'VN 310').serviceFee).toBe(100000);
  });

  it('hãng bị tắt không hiện trong kết quả; nhân viên không được đổi cấu hình', async () => {
    admin.login('nhanvien@daily.vn', 'demo123');
    expect(() => admin.setAirlineEnabled('QH', false)).toThrow(/Quản lý/);
    admin.login('quanly@daily.vn', 'demo123');
    admin.setAirlineEnabled('QH', false);
    const { outbound } = await search.search(oneWay);
    expect(outbound.flights.some((f) => f.airlineCode === 'QH')).toBe(false);
  });

  it('đơn mẫu Đang giữ chỗ thanh toán được; đơn mẫu Đã thanh toán được nhân viên xuất vé', async () => {
    const onHold = admin.getBookings({ status: 'ON_HOLD' })[0];
    expect(onHold.segments[0].pnr).toBeTruthy();
    const done = await payment.pay(onHold.id, { method: 'EWALLET', acceptConditions: true });
    expect(done.status).toBe('TICKETED');
    const paid = admin.getBookings({ status: 'PAID' })[0];
    admin.login('nhanvien@daily.vn', 'demo123');
    expect((await admin.performAction(paid.id, 'issue')).status).toBe('TICKETED');
  });

  it('tra cứu đơn: sai email thì không thấy; đúng thì gửi được yêu cầu hủy một lần', () => {
    const t = admin.getBookings({ status: 'TICKETED' })[0];
    expect(() => booking.lookup(t.id, 'sai@example.com')).toThrow(/Không tìm thấy/);
    expect(booking.lookup(t.id.toLowerCase(), t.contact.email.toUpperCase()).id).toBe(t.id);
    booking.requestCancel(t.id, t.contact.email, 'Thay đổi kế hoạch');
    expect(() => booking.requestCancel(t.id, t.contact.email)).toThrow(/Đã xuất vé/);
  });

  it('tài khoản bị khóa không đăng nhập được', () => {
    expect(() => admin.login('levanan@daily.vn', 'demo123')).toThrow(/khóa/);
    expect(() => admin.login('quanly@daily.vn', 'sai')).toThrow(/không đúng/);
  });

  it('quản lý khóa tài khoản đang đăng nhập thì phiên của người đó hết; không tự khóa được', () => {
    admin.login('nhanvien@daily.vn', 'demo123');
    expect(admin.getCurrentUser()?.id).toBe('U2');
    expect(() => admin.setStaffLocked('U3', false)).toThrow(/Quản lý/);
    admin.login('quanly@daily.vn', 'demo123');
    expect(() => admin.setStaffLocked('U1', true)).toThrow(/tự khóa/);
    admin.setStaffLocked('U2', true);
    expect(admin.listStaff().find((u) => u.id === 'U2').locked).toBe(true);
    expect(admin.listStaff().every((u) => !('password' in u))).toBe(true);
    admin.login('quanly@daily.vn', 'demo123');
    admin.setStaffLocked('U3', false);
    expect(admin.login('levanan@daily.vn', 'demo123').name).toBe('Lê Văn An');
  });

  it('thao tác của nhân viên ghi lịch sử kèm tên; từ chối hủy thì giữ vé', async () => {
    const onHold = admin.getBookings({ status: 'ON_HOLD' })[0];
    admin.login('nhanvien@daily.vn', 'demo123');
    const reminded = await admin.performAction(onHold.id, 'remind');
    expect(reminded.history.at(-1)).toMatchObject({ action: 'Gửi nhắc thanh toán', actor: 'Trần Minh Đức (Nhân viên)' });

    const t = admin.getBookings({ status: 'TICKETED' })[0];
    booking.requestCancel(t.id, t.contact.email, 'Lý do sức khỏe');
    expect(admin.cancelReasonOf(admin.getBookingDetail(t.id))).toBe('Lý do sức khỏe');
    const kept = await admin.performAction(t.id, 'rejectCancel');
    expect(kept.status).toBe('TICKETED');
    expect(kept.history.at(-1).actor).toBe('Trần Minh Đức (Nhân viên)');
    await expect(admin.performAction(t.id, 'confirmCancel')).rejects.toThrow(/không hợp lệ/);
  });

  it('nạp đơn mẫu không dùng mất công tắc giả lập lỗi “một lần” và không bị rút thời hạn giữ chỗ', async () => {
    const done = resetDemoData(); // đơn mẫu được giữ chỗ ngầm (bất đồng bộ)
    setFlag('seatTaken', true); // người demo bật công tắc ngay lúc đó
    setFlag('shortHold', true);
    await done;
    expect(getFlags().seatTaken).toBe(true);
    const onHold = admin.getBookings({ status: 'ON_HOLD' })[0];
    expect(onHold.segments.every((s) => s.pnr)).toBe(true);
    expect(new Date(onHold.holdExpiresAt) - Date.now()).toBeGreaterThan(60 * 1000);
  });
});

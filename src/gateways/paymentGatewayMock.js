// Cổng thanh toán giả lập – không thu tiền thật.
import { fakeDelay } from './simulation.js';

let seq = 0;
const txId = (prefix) => `${prefix}${Date.now().toString(36).toUpperCase()}${(seq += 1)}`;

export const PAYMENT_METHODS = Object.freeze([
  { code: 'CARD', label: 'Thẻ quốc tế (giả lập)', description: 'Visa, Mastercard, JCB – không nhập thông tin thẻ trong bản demo.' },
  { code: 'BANK_QR', label: 'Chuyển khoản QR (giả lập)', description: 'Quét mã QR ngân hàng – bản demo xác nhận ngay.' },
  { code: 'EWALLET', label: 'Ví điện tử (giả lập)', description: 'Thanh toán qua ví điện tử – bản demo xác nhận ngay.' },
]);

export default {
  async charge({ bookingId, amount, method }) {
    await fakeDelay(500, 1200);
    if (!PAYMENT_METHODS.some((m) => m.code === method)) throw new Error('Phương thức thanh toán không hợp lệ.');
    return { transactionId: txId('PAY'), bookingId, amount, method, paidAt: new Date().toISOString() };
  },
  async refund({ transactionId, amount }) {
    await fakeDelay(300, 800);
    return { refundId: txId('RF'), transactionId, amount, refundedAt: new Date().toISOString() };
  },
};

import { BOOKING_STATUS_LABELS } from '../services/bookingService.js';

/** Nhãn trạng thái đơn. Mỗi trạng thái có kiểu chữ/viền riêng, không chỉ khác màu. */
export default function StatusChip({ status }) {
  return <span className={`status-chip status-chip--${status}`}>{BOOKING_STATUS_LABELS[status] || status}</span>;
}

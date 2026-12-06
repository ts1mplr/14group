import { useEffect, useState } from 'react';
import { getBooking, subscribe } from '../services/bookingService.js';

/** Đọc một đơn và tự cập nhật khi dữ liệu đơn thay đổi (kể cả từ tab khác). */
export function useBooking(id) {
  const [booking, setBooking] = useState(() => (id ? getBooking(id) : null));
  useEffect(() => {
    setBooking(id ? getBooking(id) : null);
    if (!id) return undefined;
    return subscribe(() => setBooking(getBooking(id)));
  }, [id]);
  return booking;
}

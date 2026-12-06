import { useEffect, useState } from 'react';
import { getCurrentUser, subscribe } from '../services/adminService.js';

/** Vẽ lại component mỗi khi kho dữ liệu thay đổi (kể cả từ tab khác). */
function useStoreVersion() {
  const [, setVersion] = useState(0);
  useEffect(() => subscribe(() => setVersion((v) => v + 1)), []);
}

/**
 * Đọc dữ liệu qua service ngay trong lúc render, nên bộ lọc mới có kết quả ngay,
 * và đọc lại khi dữ liệu thay đổi. Dữ liệu demo nhỏ nên không cần ghi nhớ.
 */
export function useAdminData(read) {
  useStoreVersion();
  return read();
}

/** Người dùng quản trị đang đăng nhập; null khi chưa đăng nhập hoặc tài khoản vừa bị khóa. */
export function useAdminUser() {
  return useAdminData(getCurrentUser);
}

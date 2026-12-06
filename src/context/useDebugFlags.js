import { useEffect, useState } from 'react';
import { getFlags, subscribeFlags } from '../services/debugService.js';

/** Trạng thái các công tắc giả lập lỗi, tự cập nhật (kể cả khi lỗi “một lần” tự tắt). */
export function useDebugFlags() {
  const [flags, setFlags] = useState(getFlags);
  useEffect(() => {
    setFlags(getFlags());
    return subscribeFlags(() => setFlags(getFlags()));
  }, []);
  return flags;
}

import { useEffect, useState } from 'react';

/** Số giây còn lại tới thời điểm target (ISO). Tính lại theo đồng hồ thật mỗi giây. */
export function useCountdown(targetISO) {
  const calc = () => (targetISO ? Math.max(0, Math.ceil((new Date(targetISO).getTime() - Date.now()) / 1000)) : 0);
  const [left, setLeft] = useState(calc);
  useEffect(() => {
    setLeft(calc());
    if (!targetISO) return undefined;
    const t = setInterval(() => setLeft(calc()), 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetISO]);
  return left;
}

import { useEffect, useRef, useState } from 'react';
import { useCountdown } from '../context/useCountdown.js';
import { formatCountdown } from '../utils/format.js';
import { IconClock } from './icons/Icons.jsx';

const ANNOUNCE_AT = [600, 300, 120, 60, 30, 10];

/** Đồng hồ đếm ngược thời hạn giữ chỗ (chạy theo giờ thật). Gọi onExpire khi về 0. */
export default function Countdown({ until, onExpire }) {
  const left = useCountdown(until);
  const [announce, setAnnounce] = useState('');
  const fired = useRef(false);

  useEffect(() => {
    if (ANNOUNCE_AT.includes(left)) {
      setAnnounce(left >= 60 ? `Còn ${Math.round(left / 60)} phút giữ chỗ` : `Còn ${left} giây giữ chỗ`);
    }
    if (left === 0 && until && !fired.current) {
      fired.current = true;
      onExpire?.();
    }
  }, [left, until, onExpire]);

  const urgent = left <= 60;
  return (
    <div className={`countdown${urgent ? ' is-urgent' : ''}`}>
      <IconClock size={24} />
      <div>
        <span className="countdown__label">Thời gian giữ chỗ còn lại</span>
        <span className="countdown__time" role="timer" aria-label={`Còn ${formatCountdown(left)}`}>
          {formatCountdown(left)}
        </span>
        {urgent && left > 0 && <span className="countdown__hint">Sắp hết thời gian, vui lòng thanh toán ngay.</span>}
      </div>
      <span className="visually-hidden" aria-live="polite">
        {announce}
      </span>
    </div>
  );
}

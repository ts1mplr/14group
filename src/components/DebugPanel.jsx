import { useEffect, useId, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useBookingFlow } from '../context/BookingFlowContext.jsx';
import { useDebugFlags } from '../context/useDebugFlags.js';
import {
  countActiveFlags,
  isDebugVisible,
  resetDemoData,
  setFlag,
  SIMULATION_FLAGS,
  turnOffAllFlags,
} from '../services/debugService.js';
import { IconClose, IconWrench } from './icons/Icons.jsx';

/**
 * Panel giả lập lỗi cho buổi demo / kiểm thử. Chỉ hiện khi chạy dev hoặc URL có ?debug=1
 * (ghi nhớ trong phiên). Không phải chức năng của khách hay nhân viên.
 */
export default function DebugPanel() {
  const location = useLocation();
  const [visible, setVisible] = useState(() => isDebugVisible());
  const [open, setOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const flags = useDebugFlags();
  const { reset: resetFlow } = useBookingFlow();
  const toggleRef = useRef(null);
  const panelRef = useRef(null);
  const id = useId();

  useEffect(() => {
    if (!visible && isDebugVisible()) setVisible(true);
  }, [location, visible]);

  useEffect(() => {
    if (!open) return undefined;
    panelRef.current?.querySelector('h2')?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  if (!visible) return null;

  const active = countActiveFlags(flags);

  async function doReset() {
    setBusy(true);
    setMessage('');
    try {
      await resetDemoData();
      resetFlow();
      setMessage('Đã xóa dữ liệu và nạp lại 8 đơn mẫu. Các công tắc đã tắt.');
    } finally {
      setBusy(false);
      setConfirmReset(false);
    }
  }

  function toggle(key) {
    setFlag(key, !flags[key]);
    setMessage('');
  }

  return (
    <div className="debug">
      {open && (
        <section ref={panelRef} id={`${id}-panel`} className="debug__panel" aria-labelledby={`${id}-title`}>
          <header className="debug__head">
            <div>
              <h2 id={`${id}-title`} className="debug__title" tabIndex={-1}>
                Giả lập lỗi
              </h2>
              <p className="debug__sub">Dành cho demo và kiểm thử – không phải chức năng của hệ thống.</p>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              aria-label="Đóng bảng giả lập lỗi"
              onClick={() => {
                setOpen(false);
                toggleRef.current?.focus();
              }}
            >
              <IconClose />
            </button>
          </header>

          <ul className="debug__list">
            {SIMULATION_FLAGS.map((f) => (
              <li key={f.key} className="debug__item">
                <button
                  type="button"
                  role="switch"
                  aria-checked={!!flags[f.key]}
                  aria-describedby={`${id}-${f.key}`}
                  className="switch debug__switch"
                  onClick={() => toggle(f.key)}
                >
                  <span className="switch__track" aria-hidden="true">
                    <span className="switch__thumb" />
                  </span>
                  <span className="debug__label">{f.label}</span>
                </button>
                <p className="debug__hint" id={`${id}-${f.key}`}>
                  <span className={`debug__kind${f.oneShot ? '' : ' debug__kind--sticky'}`}>
                    {f.oneShot ? 'Một lần' : 'Bật đến khi tắt'}
                  </span>{' '}
                  {f.hint}
                </p>
              </li>
            ))}
          </ul>

          <div className="debug__foot">
            {!confirmReset ? (
              <div className="row">
                <button type="button" className="btn btn-ghost" onClick={turnOffAllFlags} disabled={active === 0}>
                  Tắt tất cả
                </button>
                <button type="button" className="btn btn-danger" onClick={() => setConfirmReset(true)}>
                  Đặt lại dữ liệu demo
                </button>
              </div>
            ) : (
              <div>
                <p className="small mb-12">
                  Xóa mọi đơn, phí dịch vụ, trạng thái hãng, tài khoản đã khóa và nạp lại 8 đơn mẫu?
                </p>
                <div className="row">
                  <button type="button" className="btn btn-danger" onClick={doReset} disabled={busy}>
                    {busy ? 'Đang nạp lại…' : 'Xóa và nạp lại'}
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={() => setConfirmReset(false)} disabled={busy}>
                    Quay lại
                  </button>
                </div>
              </div>
            )}
            <p className="small debug__msg" aria-live="polite">
              {message}
            </p>
          </div>
        </section>
      )}

      <button
        ref={toggleRef}
        type="button"
        className={`debug__toggle${active ? ' is-active' : ''}`}
        aria-expanded={open}
        aria-controls={open ? `${id}-panel` : undefined}
        onClick={() => setOpen((v) => !v)}
      >
        <IconWrench size={18} />
        <span>Giả lập lỗi</span>
        {active > 0 && (
          <span className="badge" aria-label={`${active} công tắc đang bật`}>
            {active}
          </span>
        )}
      </button>
    </div>
  );
}

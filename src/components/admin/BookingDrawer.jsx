import { useEffect, useRef, useState } from 'react';
import {
  BOOKING_STATUS,
  cancelReasonOf,
  getAvailableActions,
  performAction,
} from '../../services/adminService.js';
import { getFareClassInfo } from '../../services/bookingService.js';
import { getPaymentMethods } from '../../services/paymentService.js';
import { formatDateTime, formatMoney } from '../../utils/format.js';
import Alert from '../Alert.jsx';
import { IconClose } from '../icons/Icons.jsx';
import SampleDataNote from '../SampleDataNote.jsx';
import SegmentSummary from '../SegmentSummary.jsx';
import Spinner from '../Spinner.jsx';
import StatusChip from '../StatusChip.jsx';
import TicketTable from '../TicketTable.jsx';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

const lastNote = (b, action) => [...b.history].reverse().find((h) => h.action === action)?.note || '';

/** Gợi ý việc cần làm cho nhân viên theo trạng thái đơn. */
function guidance(b) {
  switch (b.status) {
    case BOOKING_STATUS.NEEDS_ACTION:
    {
      const err = lastNote(b, 'Xuất vé lỗi').replace(/\s*Đại lý sẽ liên hệ khách hàng\.?$/, '');
      return {
        tone: 'error',
        title: 'Cần nhân viên xử lý',
        text: `${err ? `Lỗi khi xuất vé: ${err} ` : ''}Khách đã thanh toán. Đặt lại chỗ và xuất vé, hoặc hủy đơn và hoàn tiền cho khách.`,
      };
    }
    case BOOKING_STATUS.CANCEL_REQUESTED: {
      const reason = cancelReasonOf(b);
      return {
        tone: 'warn',
        title: 'Khách gửi yêu cầu hủy',
        text: `${reason ? `Lý do: ${reason}. ` : ''}Kiểm tra điều kiện hạng giá rồi xác nhận hủy hoặc từ chối để giữ vé.`,
        conditions: true,
      };
    }
    case BOOKING_STATUS.ON_HOLD:
      return {
        tone: 'info',
        title: 'Đang chờ khách thanh toán',
        text: `Chỗ được giữ đến ${formatDateTime(b.holdExpiresAt)}. Có thể gửi email nhắc khách thanh toán.`,
      };
    case BOOKING_STATUS.PAID:
      return { tone: 'info', title: 'Đã thanh toán, chưa có vé', text: 'Xuất vé điện tử cho khách.' };
    default:
      return null;
  }
}

function successText(actionId, b) {
  switch (actionId) {
    case 'rebook':
      return 'Đã đặt lại chỗ và xuất vé thành công.';
    case 'issue':
      return b.status === BOOKING_STATUS.TICKETED ? 'Đã xuất vé điện tử.' : 'Hãng chưa xuất được vé, đơn chuyển sang Cần xử lý.';
    case 'refund':
      return 'Đã hủy đơn. Hoàn tiền cho khách theo điều kiện hạng giá.';
    case 'confirmCancel':
      return 'Đã xác nhận hủy. Hoàn tiền theo điều kiện hạng giá.';
    case 'rejectCancel':
      return 'Đã từ chối yêu cầu hủy, vé được giữ nguyên.';
    case 'remind':
      return `Đã gửi email nhắc thanh toán tới ${b.contact.email}.`;
    default:
      return 'Đã thực hiện.';
  }
}

/**
 * Khung chi tiết đơn (trượt từ bên phải). role="dialog", giữ focus bên trong, Esc để đóng.
 */
export default function BookingDrawer({ booking, onClose }) {
  const ref = useRef(null);
  const headingRef = useRef(null);
  const [busy, setBusy] = useState(null);
  const [confirming, setConfirming] = useState(null);
  const [note, setNote] = useState('');
  const [result, setResult] = useState(null);

  // Đổi đơn thì xóa trạng thái thao tác cũ.
  useEffect(() => {
    setConfirming(null);
    setNote('');
    setResult(null);
    headingRef.current?.focus();
  }, [booking.id]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Esc đóng khung ở bất cứ đâu, kể cả khi focus đã rơi ra ngoài (nút vừa bấm biến mất).
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  function onKeyDown(e) {
    if (e.key !== 'Tab') return;
    const items = [...ref.current.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === headingRef.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  async function run(action) {
    setBusy(action.id);
    setResult(null);
    try {
      const b = await performAction(booking.id, action.id, { note: note.trim() });
      const failed = action.id === 'issue' && b.status !== BOOKING_STATUS.TICKETED;
      setResult({ tone: failed ? 'warn' : 'ok', text: successText(action.id, b) });
    } catch (err) {
      setResult({ tone: 'error', text: err.message || 'Không thực hiện được thao tác.' });
    } finally {
      setBusy(null);
      setConfirming(null);
      setNote('');
      // Nút vừa bấm có thể không còn (đơn đổi trạng thái): đưa focus về tiêu đề khung.
      requestAnimationFrame(() => {
        if (!ref.current?.contains(document.activeElement)) headingRef.current?.focus();
      });
    }
  }

  const actions = getAvailableActions(booking);
  const tip = guidance(booking);
  const method = getPaymentMethods().find((m) => m.code === booking.payment?.method);
  const pnrs = [...new Set(booking.segments.map((s) => s.pnr).filter(Boolean))];

  return (
    <div className="drawer" role="presentation">
      <div className="drawer__backdrop" onClick={() => !busy && onClose()} aria-hidden="true" />
      <section
        ref={ref}
        className="drawer__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
        onKeyDown={onKeyDown}
      >
        <header className="drawer__head">
          <div>
            <p className="small muted mb-0">Chi tiết đơn</p>
            <h2 id="drawer-title" className="drawer__title mono" tabIndex={-1} ref={headingRef}>
              {booking.id}
            </h2>
            <div className="row drawer__chips">
              <StatusChip status={booking.status} />
              <SampleDataNote />
            </div>
          </div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} disabled={!!busy} aria-label="Đóng chi tiết đơn">
            <IconClose />
          </button>
        </header>

        <div className="drawer__body stack">
          {tip && (
            <Alert tone={tip.tone} title={tip.title}>
              <p>{tip.text}</p>
              {tip.conditions && (
                <ul>
                  {booking.segments.map((s) => {
                    const fc = getFareClassInfo(s.fareClass);
                    return (
                      <li key={s.index}>
                        {s.flightNo} · {fc.label}: {fc.refund.toLowerCase()}
                      </li>
                    );
                  })}
                </ul>
              )}
            </Alert>
          )}

          {actions.length > 0 && (
            <div className="drawer__actions" aria-busy={!!busy}>
              {!confirming && (
                <div className="row">
                  {actions.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      className={`btn btn-${a.variant}`}
                      disabled={!!busy}
                      onClick={() => (a.confirm ? setConfirming(a) : run(a))}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
              )}
              {confirming && (
                <div className="confirm-box">
                  <p className="confirm-box__title">
                    {confirming.label} đơn {booking.id}?
                  </p>
                  <p className="small muted">Thao tác này trả chỗ cho hãng và không hoàn tác được.</p>
                  <div className="field">
                    <label className="label" htmlFor="act-note">
                      Ghi chú (không bắt buộc)
                    </label>
                    <textarea
                      id="act-note"
                      className="textarea"
                      rows={2}
                      maxLength={200}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                    />
                  </div>
                  <div className="row mt-16">
                    <button type="button" className="btn btn-danger" disabled={!!busy} onClick={() => run(confirming)}>
                      Xác nhận
                    </button>
                    <button type="button" className="btn btn-ghost" disabled={!!busy} onClick={() => setConfirming(null)}>
                      Quay lại
                    </button>
                  </div>
                </div>
              )}
              {busy && <Spinner inline label="Đang xử lý với hãng…" />}
            </div>
          )}

          <div aria-live="polite">{result && <Alert tone={result.tone}>{result.text}</Alert>}</div>

          <dl className="detail-grid">
            <div>
              <dt>Ngày đặt</dt>
              <dd>{formatDateTime(booking.createdAt)}</dd>
            </div>
            <div>
              <dt>Mã đặt chỗ</dt>
              <dd className="mono">{pnrs.join(' · ') || '—'}</dd>
            </div>
            <div>
              <dt>Tổng tiền</dt>
              <dd>{formatMoney(booking.price?.total)}</dd>
            </div>
            <div>
              <dt>Thanh toán</dt>
              <dd>
                {booking.payment
                  ? `${formatMoney(booking.payment.amount)} · ${method?.label || booking.payment.method}`
                  : 'Chưa thanh toán'}
              </dd>
            </div>
            {booking.status === BOOKING_STATUS.ON_HOLD && (
              <div>
                <dt>Giữ chỗ đến</dt>
                <dd>{formatDateTime(booking.holdExpiresAt)}</dd>
              </div>
            )}
            <div className="detail-grid__wide">
              <dt>Liên hệ</dt>
              <dd className="break">
                {booking.contact.email}
                <br />
                {booking.contact.phone}
              </dd>
            </div>
          </dl>

          <div>
            <h3 className="drawer__section">Hành trình</h3>
            <div className="segment-list">
              {booking.segments.map((s) => (
                <SegmentSummary key={s.index} segment={s} />
              ))}
            </div>
          </div>

          <div>
            <h3 className="drawer__section">Hành khách và số vé</h3>
            <TicketTable booking={booking} />
          </div>

          <div>
            <h3 className="drawer__section">Lịch sử đơn</h3>
            <ol className="history__list">
              {[...booking.history].reverse().map((h, i) => (
                <li key={`${h.at}-${i}`}>
                  <span className="history__time">{formatDateTime(h.at)}</span>
                  <span>
                    <strong>{h.action}</strong> · {h.actor}
                    {h.note && <span className="muted"> – {h.note}</span>}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>
    </div>
  );
}

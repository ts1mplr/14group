import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useBooking } from '../../context/useBooking.js';
import {
  BOOKING_STATUS,
  canRequestCancel,
  getFareClassInfo,
  lookup,
  requestCancel,
} from '../../services/bookingService.js';
import { SUPPORT_PHONE } from '../../config.js';
import { formatDateTime, formatMoney } from '../../utils/format.js';
import Alert from '../Alert.jsx';
import SampleDataNote from '../SampleDataNote.jsx';
import SegmentSummary from '../SegmentSummary.jsx';
import StatusChip from '../StatusChip.jsx';
import TicketTable from '../TicketTable.jsx';

const CANCEL_REASONS = ['Thay đổi kế hoạch', 'Đặt nhầm chuyến hoặc ngày bay', 'Lý do sức khỏe', 'Lý do khác'];

/** Lời giải thích trạng thái đơn dành cho khách. */
function statusMessage(b) {
  switch (b.status) {
    case BOOKING_STATUS.DRAFT:
      return { tone: 'info', text: 'Đơn chưa được giữ chỗ. Bạn cần đặt lại từ bước tìm chuyến.' };
    case BOOKING_STATUS.ON_HOLD:
      return {
        tone: 'info',
        text: `Chỗ đang được giữ đến ${formatDateTime(b.holdExpiresAt)}. Hãy thanh toán trước thời điểm này.`,
        action: { to: `/thanh-toan?don=${b.id}`, label: 'Tiếp tục thanh toán' },
      };
    case BOOKING_STATUS.PAID:
      return { tone: 'info', text: 'Đã nhận thanh toán, vé điện tử đang được xuất.' };
    case BOOKING_STATUS.TICKETED:
      return { tone: 'ok', text: 'Vé điện tử đã được xuất. Nếu cần hủy, bạn có thể gửi yêu cầu hủy bên dưới.' };
    case BOOKING_STATUS.NEEDS_ACTION:
      return { tone: 'warn', text: `Hãng chưa xuất được vé. Nhân viên đại lý sẽ liên hệ với bạn; cần gấp xin gọi ${SUPPORT_PHONE}.` };
    case BOOKING_STATUS.EXPIRED:
      return { tone: 'info', text: 'Đơn đã hết thời hạn giữ chỗ mà chưa thanh toán, ghế đã được trả lại cho hãng.' };
    case BOOKING_STATUS.CANCEL_REQUESTED:
      return { tone: 'warn', text: 'Đại lý đã nhận yêu cầu hủy và đang xem xét. Kết quả sẽ được thông báo qua email.' };
    case BOOKING_STATUS.CANCELLED:
      return { tone: 'info', text: 'Đơn đã được hủy. Tiền được hoàn theo điều kiện hạng giá.' };
    default:
      return null;
  }
}

/** Tên người thực hiện hiển thị cho khách: ẩn tên nhân viên. */
const publicActor = (actor) => (actor === 'Khách hàng' || actor === 'Hệ thống' ? actor : 'Đại lý');

/**
 * Tra cứu đơn theo mã đơn + email, kết quả hiện ngay trong tab.
 * Khách gửi được yêu cầu hủy cho đơn Đã xuất vé; nhân viên xác nhận sau (QT09).
 */
export default function LookupPanel({ initialCode = '' }) {
  const [code, setCode] = useState(initialCode);
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState({});
  const [query, setQuery] = useState(null); // { code, email } đã tra cứu thành công
  const [notFound, setNotFound] = useState('');
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState(CANCEL_REASONS[0]);
  const [reasonNote, setReasonNote] = useState('');
  const [cancelMsg, setCancelMsg] = useState(null);
  const resultRef = useRef(null);
  const booking = useBooking(query?.code);

  useEffect(() => {
    if (initialCode) setCode(initialCode);
  }, [initialCode]);

  function onSubmit(e) {
    e.preventDefault();
    const errs = {};
    if (!code.trim()) errs.code = 'Vui lòng nhập mã đơn.';
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) errs.email = 'Email chưa đúng định dạng.';
    setErrors(errs);
    setNotFound('');
    setCancelOpen(false);
    setCancelMsg(null);
    if (Object.keys(errs).length) return;
    try {
      const b = lookup(code, email);
      setQuery({ code: b.id, email: b.contact.email });
      requestAnimationFrame(() => resultRef.current?.focus());
    } catch (err) {
      setQuery(null);
      setNotFound(err.message);
    }
  }

  function submitCancel(e) {
    e.preventDefault();
    const text = reason === 'Lý do khác' ? reasonNote.trim() || 'Lý do khác' : reason + (reasonNote.trim() ? ` – ${reasonNote.trim()}` : '');
    try {
      requestCancel(query.code, query.email, text);
      setCancelOpen(false);
      setCancelMsg({ tone: 'ok', text: 'Đã gửi yêu cầu hủy. Nhân viên đại lý sẽ kiểm tra và xác nhận theo điều kiện hạng giá.' });
    } catch (err) {
      setCancelMsg({ tone: 'error', text: err.message });
    }
  }

  const status = booking ? statusMessage(booking) : null;
  const pnrs = booking ? [...new Set(booking.segments.map((s) => s.pnr).filter(Boolean))] : [];

  return (
    <div className="stack">
      <p className="muted mb-0">Nhập mã đơn (ví dụ DL-VJ-260612-00001) và email đã dùng khi đặt vé.</p>
      <form onSubmit={onSubmit} noValidate className="form-grid form-grid-3" aria-label="Tra cứu đơn">
        <div className="field">
          <label className="label" htmlFor="lk-code">
            Mã đơn
          </label>
          <input
            id="lk-code"
            className="input input-upper"
            value={code}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={!!errors.code}
            aria-describedby={errors.code ? 'lk-code-err' : undefined}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
          />
          {errors.code && (
            <span className="error-text" id="lk-code-err">
              {errors.code}
            </span>
          )}
        </div>
        <div className="field">
          <label className="label" htmlFor="lk-email">
            Email
          </label>
          <input
            id="lk-email"
            type="email"
            className="input"
            value={email}
            autoComplete="email"
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? 'lk-email-err' : undefined}
            onChange={(e) => setEmail(e.target.value)}
          />
          {errors.email && (
            <span className="error-text" id="lk-email-err">
              {errors.email}
            </span>
          )}
        </div>
        <div className="field field--action">
          <button type="submit" className="btn btn-primary">
            Tra cứu
          </button>
        </div>
      </form>

      <div aria-live="polite">
        {notFound && (
          <Alert tone="error" title="Không tìm thấy đơn">
            <p className="mb-0">{notFound} Hãy kiểm tra lại mã đơn (dạng DL-…) và email.</p>
          </Alert>
        )}
      </div>

      {booking && (
        <section className="lookup-result" aria-labelledby="lk-result-title" ref={resultRef} tabIndex={-1}>
          <header className="lookup-result__head">
            <div>
              <p className="muted small mb-0">Mã đơn</p>
              <h3 id="lk-result-title" className="lookup-result__code mono">
                {booking.id}
              </h3>
              <p className="small muted mb-0">Đặt lúc {formatDateTime(booking.createdAt)}</p>
            </div>
            <div className="lookup-result__status">
              <StatusChip status={booking.status} />
              <SampleDataNote />
            </div>
          </header>

          {status && (
            <Alert tone={status.tone}>
              <p className={status.action ? '' : 'mb-0'}>{status.text}</p>
              {status.action && (
                <Link to={status.action.to} className="btn btn-primary">
                  {status.action.label}
                </Link>
              )}
            </Alert>
          )}

          <div aria-live="polite">{cancelMsg && <Alert tone={cancelMsg.tone}>{cancelMsg.text}</Alert>}</div>

          <dl className="code-grid">
            <div>
              <dt>Mã đặt chỗ</dt>
              <dd className="mono">{pnrs.join(' · ') || '—'}</dd>
            </div>
            <div>
              <dt>{booking.payment ? 'Đã thanh toán' : 'Tổng tiền'}</dt>
              <dd>{formatMoney(booking.payment?.amount ?? booking.price?.total)}</dd>
            </div>
            <div>
              <dt>Liên hệ</dt>
              <dd className="lookup-result__contact">
                {booking.contact.email}
                <br />
                {booking.contact.phone}
              </dd>
            </div>
          </dl>

          <div className="segment-list">
            {booking.segments.map((s) => (
              <SegmentSummary key={s.index} segment={s} />
            ))}
          </div>

          <TicketTable booking={booking} />

          {canRequestCancel(booking) && !cancelOpen && (
            <div className="row">
              <button type="button" className="btn btn-danger" onClick={() => setCancelOpen(true)} aria-expanded={cancelOpen} aria-controls="lk-cancel">
                Gửi yêu cầu hủy
              </button>
              <span className="small muted">Yêu cầu hủy cần nhân viên đại lý xác nhận.</span>
            </div>
          )}

          {cancelOpen && (
            <form id="lk-cancel" className="card cancel-form" onSubmit={submitCancel}>
              <h4 className="h3 mt-0">Gửi yêu cầu hủy đơn {booking.id}</h4>
              <ul className="conditions">
                {booking.segments.map((s) => {
                  const fc = getFareClassInfo(s.fareClass);
                  return (
                    <li key={s.index}>
                      {s.direction === 'INBOUND' ? 'Chiều về' : 'Chiều đi'} · {s.flightNo} · {fc.label}: {fc.refund.toLowerCase()}.
                    </li>
                  );
                })}
              </ul>
              <p className="small muted">
                Vé chỉ bị hủy sau khi nhân viên đại lý xác nhận. Tiền được hoàn theo điều kiện hạng giá.
              </p>
              <div className="form-grid">
                <div className="field">
                  <label className="label" htmlFor="lk-reason">
                    Lý do hủy
                  </label>
                  <select id="lk-reason" className="select" value={reason} onChange={(e) => setReason(e.target.value)}>
                    {CANCEL_REASONS.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label className="label" htmlFor="lk-reason-note">
                    Ghi chú {reason === 'Lý do khác' ? '' : '(không bắt buộc)'}
                  </label>
                  <input id="lk-reason-note" className="input" value={reasonNote} maxLength={200} onChange={(e) => setReasonNote(e.target.value)} />
                </div>
              </div>
              <div className="row mt-16">
                <button type="submit" className="btn btn-danger">
                  Xác nhận gửi yêu cầu hủy
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => setCancelOpen(false)}>
                  Không hủy nữa
                </button>
              </div>
            </form>
          )}

          <details className="history">
            <summary>Lịch sử đơn ({booking.history.length})</summary>
            <ol className="history__list">
              {[...booking.history].reverse().map((h, i) => (
                <li key={`${h.at}-${i}`}>
                  <span className="history__time">{formatDateTime(h.at)}</span>
                  <span>
                    <strong>{h.action}</strong> · {publicActor(h.actor)}
                    {h.note && <span className="muted"> – {h.note}</span>}
                  </span>
                </li>
              ))}
            </ol>
          </details>
        </section>
      )}
    </div>
  );
}

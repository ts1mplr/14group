import { useCallback, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import Alert from '../components/Alert.jsx';
import Countdown from '../components/Countdown.jsx';
import PriceSummary from '../components/PriceSummary.jsx';
import SegmentSummary from '../components/SegmentSummary.jsx';
import StatusChip from '../components/StatusChip.jsx';
import BookingLayout from '../components/layout/BookingLayout.jsx';
import { useBookingFlow } from '../context/BookingFlowContext.jsx';
import { useBooking } from '../context/useBooking.js';
import {
  BOOKING_STATUS,
  ERROR_CODES,
  expireBooking,
  getFareClassInfo,
  isAppError,
  passengerLabel,
} from '../services/bookingService.js';
import { acceptNewPrice, getPaymentMethods, pay } from '../services/paymentService.js';
import { criteriaToQuery } from '../services/searchService.js';
import { formatMoney } from '../utils/format.js';

export default function PaymentPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { flow } = useBookingFlow();
  const id = params.get('don') || flow.bookingId;
  const booking = useBooking(id);

  const [method, setMethod] = useState('');
  const [accept, setAccept] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [priceChange, setPriceChange] = useState(null); // { oldTotal, newTotal }
  const [declined, setDeclined] = useState(false);
  const [triedSubmit, setTriedSubmit] = useState(false);

  const onExpire = useCallback(() => {
    if (id) expireBooking(id);
  }, [id]);

  if (!booking) {
    return (
      <BookingLayout step={4} title="Thanh toán">
        <Alert tone="error" title="Không tìm thấy đơn">
          <p>Đơn cần thanh toán không tồn tại hoặc đã bị xóa.</p>
          <Link to="/" className="btn btn-primary">
            Về Trang chủ
          </Link>
        </Alert>
      </BookingLayout>
    );
  }
  if (!busy && [BOOKING_STATUS.PAID, BOOKING_STATUS.TICKETED, BOOKING_STATUS.NEEDS_ACTION].includes(booking.status)) {
    return <Navigate to={`/hoan-tat?don=${booking.id}`} replace />;
  }
  if (booking.status === BOOKING_STATUS.DRAFT) return <Navigate to="/chon-ghe" replace />;

  const pnrs = [...new Set(booking.segments.map((s) => s.pnr).filter(Boolean))];
  const methods = getPaymentMethods();

  async function submit(e) {
    e?.preventDefault();
    setTriedSubmit(true);
    setError(null);
    setDeclined(false);
    if (!method || !accept) return;
    setBusy(true);
    try {
      await pay(booking.id, { method, acceptConditions: accept });
      navigate(`/hoan-tat?don=${booking.id}`);
    } catch (err) {
      setBusy(false);
      if (isAppError(err, ERROR_CODES.PRICE_CHANGED)) setPriceChange(err.details);
      else if (!isAppError(err, ERROR_CODES.HOLD_EXPIRED)) setError(err.message || 'Thanh toán chưa thành công.');
    }
  }

  async function agreeNewPrice() {
    acceptNewPrice(booking.id);
    setPriceChange(null);
    await submit();
  }

  const expired = booking.status === BOOKING_STATUS.EXPIRED;

  if (booking.status !== BOOKING_STATUS.ON_HOLD && !expired && !busy) {
    return (
      <BookingLayout step={4} title="Thanh toán">
        <Alert tone="info" title={`Đơn ${booking.id}`}>
          <p>
            Trạng thái hiện tại: <StatusChip status={booking.status} />
          </p>
          <Link to="/?tab=tra-cuu" className="btn btn-secondary">
            Tra cứu đơn
          </Link>
        </Alert>
      </BookingLayout>
    );
  }

  return (
    <BookingLayout
      step={4}
      title="Thanh toán"
      total={booking.price.total}
      aside={<PriceSummary segments={booking.segments} passengers={booking.passengers} price={booking.price} />}
    >
      <div className="stack">
        <div className="card hold-card">
          <div className="hold-card__info">
            <p className="muted small mb-0">Mã đặt chỗ</p>
            <p className="hold-card__pnr mono">{pnrs.join(' · ') || '—'}</p>
            <p className="small mb-0">
              Mã đơn <strong className="mono">{booking.id}</strong> · <StatusChip status={booking.status} />
            </p>
          </div>
          {booking.status === BOOKING_STATUS.ON_HOLD && <Countdown until={booking.holdExpiresAt} onExpire={onExpire} />}
        </div>

        {expired ? (
          <Alert tone="error" title="Đã hết thời gian giữ chỗ">
            <p>Đơn {booking.id} đã chuyển sang trạng thái Hết hạn và ghế đã được trả lại cho hãng. Vui lòng tìm và đặt lại chuyến bay.</p>
            <Link to={booking.criteria ? `/ket-qua?${criteriaToQuery(booking.criteria)}` : '/'} className="btn btn-primary">
              Tìm lại chuyến bay
            </Link>
          </Alert>
        ) : (
          <form className="stack" onSubmit={submit} noValidate>
            <section className="card" aria-labelledby="pay-trip">
              <h2 id="pay-trip" className="h3">
                Hành trình và hành khách
              </h2>
              <div className="segment-list">
                {booking.segments.map((s) => (
                  <SegmentSummary key={s.index} segment={s} />
                ))}
              </div>
              <ul className="pax-list">
                {booking.passengers.map((p) => (
                  <li key={p.id}>
                    <span className="muted">{passengerLabel(p)}:</span> {p.lastName} {p.firstName}
                    {booking.segments.map((s) => booking.seats?.[s.index]?.[p.id] && (
                      <span key={s.index} className="muted"> · ghế {s.direction === 'INBOUND' ? 'về' : 'đi'} {booking.seats[s.index][p.id]}</span>
                    ))}
                  </li>
                ))}
              </ul>
            </section>

            <fieldset className="card" aria-describedby={triedSubmit && !method ? 'method-err' : undefined}>
              <legend className="card-legend">Phương thức thanh toán</legend>
              <p className="small muted">Bản demo không thu tiền thật và không cần nhập thông tin thẻ.</p>
              <div className="method-list">
                {methods.map((m) => (
                  <label key={m.code} className={`method${method === m.code ? ' is-selected' : ''}`}>
                    <input type="radio" name="method" value={m.code} checked={method === m.code} onChange={() => setMethod(m.code)} />
                    <span>
                      <span className="method__label">{m.label}</span>
                      <span className="method__desc">{m.description}</span>
                    </span>
                  </label>
                ))}
              </div>
              {triedSubmit && !method && (
                <p className="error-text mb-0" id="method-err">
                  Vui lòng chọn phương thức thanh toán.
                </p>
              )}
            </fieldset>

            <section className="card" aria-labelledby="pay-conditions">
              <h2 id="pay-conditions" className="h3">
                Điều kiện hạng giá
              </h2>
              <ul className="conditions">
                {booking.segments.map((s) => {
                  const fc = getFareClassInfo(s.fareClass);
                  return (
                    <li key={s.index}>
                      <strong>
                        {s.direction === 'INBOUND' ? 'Chiều về' : 'Chiều đi'} · {s.flightNo} · {fc.label}:
                      </strong>{' '}
                      {fc.cabinBag} kg xách tay, {fc.checkedBag} kg ký gửi; {fc.refund.toLowerCase()}; {fc.change.toLowerCase()}
                      {fc.freeSeat ? '; chọn ghế miễn phí' : ''}.
                    </li>
                  );
                })}
              </ul>
              <label className="checkbox">
                <input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} aria-invalid={triedSubmit && !accept} aria-describedby={triedSubmit && !accept ? 'accept-err' : undefined} />
                <span>Tôi đã đọc và đồng ý với điều kiện hạng giá, đồng thời xác nhận thông tin hành khách đúng như hộ chiếu.</span>
              </label>
              {triedSubmit && !accept && (
                <p className="error-text mb-0" id="accept-err">
                  Vui lòng xác nhận điều kiện hạng giá.
                </p>
              )}
            </section>

            {priceChange && (
              <div className="card price-change" role="alertdialog" aria-labelledby="pc-title" aria-describedby="pc-desc">
                <h2 id="pc-title" className="h3">
                  Giá vé vừa thay đổi
                </h2>
                <p id="pc-desc">Hãng vừa cập nhật giá cho đơn của bạn. Đại lý chỉ thu tiền khi bạn đồng ý với giá mới.</p>
                <dl className="price-compare">
                  <div>
                    <dt>Giá cũ</dt>
                    <dd className="strike">{formatMoney(priceChange.oldTotal)}</dd>
                  </div>
                  <div>
                    <dt>Giá mới</dt>
                    <dd>
                      <strong>{formatMoney(priceChange.newTotal)}</strong>
                    </dd>
                  </div>
                  <div>
                    <dt>Chênh lệch</dt>
                    <dd>
                      {priceChange.newTotal > priceChange.oldTotal ? '+' : '−'}
                      {formatMoney(Math.abs(priceChange.newTotal - priceChange.oldTotal))}
                    </dd>
                  </div>
                </dl>
                <div className="row">
                  <button type="button" className="btn btn-primary" onClick={agreeNewPrice} disabled={busy}>
                    Đồng ý giá mới và thanh toán
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => {
                      setPriceChange(null);
                      setDeclined(true);
                    }}
                  >
                    Không đồng ý
                  </button>
                </div>
              </div>
            )}

            {declined && (
              <Alert tone="info" role="status">
                Bạn chưa đồng ý giá mới nên đại lý chưa thu tiền. Chỗ vẫn được giữ đến hết thời gian giữ chỗ.
              </Alert>
            )}
            {error && <Alert tone="error">{error}</Alert>}

            <div className="form-actions">
              <span className="small muted">Trước khi thu tiền, hệ thống xác nhận lại giá với hãng.</span>
              <button type="submit" className="btn btn-primary btn-lg" disabled={busy || !!priceChange}>
                {busy ? 'Đang xác nhận giá và thanh toán…' : `Thanh toán ${formatMoney(booking.price.total)}`}
              </button>
            </div>
          </form>
        )}
      </div>
    </BookingLayout>
  );
}

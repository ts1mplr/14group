import { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Alert from '../components/Alert.jsx';
import Spinner from '../components/Spinner.jsx';
import SegmentSummary from '../components/SegmentSummary.jsx';
import StatusChip from '../components/StatusChip.jsx';
import BookingLayout from '../components/layout/BookingLayout.jsx';
import { useBookingFlow } from '../context/BookingFlowContext.jsx';
import { useBooking } from '../context/useBooking.js';
import { BOOKING_STATUS, passengerLabel } from '../services/bookingService.js';
import { SUPPORT_EMAIL, SUPPORT_PHONE } from '../config.js';
import { formatDateTime, formatMoney } from '../utils/format.js';
import { IconCheck } from '../components/icons/Icons.jsx';

export default function DonePage() {
  const [params] = useSearchParams();
  const { flow, reset } = useBookingFlow();
  const id = params.get('don') || flow.bookingId;
  const booking = useBooking(id);
  const finished = booking && [BOOKING_STATUS.TICKETED, BOOKING_STATUS.NEEDS_ACTION, BOOKING_STATUS.PAID].includes(booking.status);

  // Đặt vé xong thì xóa dữ liệu luồng để lần đặt sau bắt đầu lại.
  useEffect(() => {
    if (finished && flow.bookingId === booking.id) reset();
  }, [finished, flow.bookingId, booking?.id, reset]);

  if (!booking) {
    return (
      <BookingLayout step={5} title="Hoàn tất">
        <Alert tone="error" title="Không tìm thấy đơn">
          <Link to="/" className="btn btn-primary">
            Về Trang chủ
          </Link>
        </Alert>
      </BookingLayout>
    );
  }

  const pnrs = [...new Set(booking.segments.map((s) => s.pnr).filter(Boolean))];
  const ticketOf = (paxId, segIndex) => booking.tickets?.find((t) => t.paxId === paxId && t.segmentIndex === segIndex)?.ticketNo;
  const ticketed = booking.status === BOOKING_STATUS.TICKETED;
  const needsAction = booking.status === BOOKING_STATUS.NEEDS_ACTION;

  return (
    <BookingLayout step={5} title={null}>
      <div className="stack done-page">
        {ticketed && (
          <div className="done-hero">
            <span className="done-hero__icon" aria-hidden="true">
              <IconCheck size={28} />
            </span>
            <div>
              <h1 className="mb-0">Đặt vé thành công</h1>
              <p className="muted mb-0">Vé điện tử đã được gửi tới {booking.contact.email} (giả lập).</p>
            </div>
          </div>
        )}
        {needsAction && (
          <>
            <h1>Đã nhận thanh toán, vé đang được xử lý</h1>
            <Alert tone="warn" title="Hãng chưa xuất được vé">
              <p>
                Đơn của bạn đang ở trạng thái <strong>Cần xử lý</strong>. Nhân viên đại lý sẽ liên hệ với bạn qua {booking.contact.phone} hoặc{' '}
                {booking.contact.email} để hoàn tất việc xuất vé. Bạn không cần thanh toán lại.
              </p>
              <p className="mb-0">
                Cần hỗ trợ gấp: {SUPPORT_PHONE} · {SUPPORT_EMAIL}
              </p>
            </Alert>
          </>
        )}
        {booking.status === BOOKING_STATUS.PAID && (
          <>
            <h1>Đã nhận thanh toán</h1>
            <Spinner label="Đang xuất vé điện tử…" />
          </>
        )}
        {!ticketed && !needsAction && booking.status !== BOOKING_STATUS.PAID && (
          <>
            <h1>Thông tin đơn</h1>
            <Alert tone="info">
              Đơn đang ở trạng thái <StatusChip status={booking.status} />.
            </Alert>
          </>
        )}

        <section className="card" aria-labelledby="done-codes">
          <h2 id="done-codes" className="visually-hidden">
            Mã đơn và mã đặt chỗ
          </h2>
          <dl className="code-grid">
            <div>
              <dt>Mã đơn</dt>
              <dd className="mono">{booking.id}</dd>
            </div>
            <div>
              <dt>Mã đặt chỗ</dt>
              <dd className="mono">{pnrs.join(' · ') || '—'}</dd>
            </div>
            <div>
              <dt>Trạng thái</dt>
              <dd>
                <StatusChip status={booking.status} />
              </dd>
            </div>
            <div>
              <dt>Đã thanh toán</dt>
              <dd>{booking.payment ? formatMoney(booking.payment.amount) : '—'}</dd>
            </div>
          </dl>
          {booking.payment && <p className="small muted mb-0">Thanh toán lúc {formatDateTime(booking.payment.paidAt)} · mã giao dịch {booking.payment.transactionId}</p>}
        </section>

        <section className="card" aria-labelledby="done-tickets">
          <h2 id="done-tickets" className="h3">
            Số vé điện tử
          </h2>
          <div className="table-scroll">
            <table className="table">
              <caption className="visually-hidden">Số vé của từng hành khách trên từng chặng</caption>
              <thead>
                <tr>
                  <th scope="col">Hành khách</th>
                  {booking.segments.map((s) => (
                    <th scope="col" key={s.index}>
                      {s.direction === 'INBOUND' ? 'Chiều về' : 'Chiều đi'} · {s.flightNo}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {booking.passengers.map((p) => (
                  <tr key={p.id}>
                    <th scope="row">
                      {p.lastName} {p.firstName}
                      <span className="muted small"> · {passengerLabel(p)}</span>
                    </th>
                    {booking.segments.map((s) => (
                      <td key={s.index}>
                        <span className="mono">{ticketOf(p.id, s.index) || 'Chưa xuất'}</span>
                        {booking.seats?.[s.index]?.[p.id] && <span className="muted small"> · ghế {booking.seats[s.index][p.id]}</span>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card" aria-labelledby="done-trip">
          <h2 id="done-trip" className="h3">
            Hành trình
          </h2>
          <div className="segment-list">
            {booking.segments.map((s) => (
              <SegmentSummary key={s.index} segment={s} />
            ))}
          </div>
        </section>

        <div className="row">
          <Link to="/?tab=tra-cuu" className="btn btn-secondary">
            Tra cứu đơn
          </Link>
          <Link to="/" className="btn btn-primary">
            Đặt chuyến khác
          </Link>
        </div>
      </div>
    </BookingLayout>
  );
}

import Stepper from '../Stepper.jsx';
import { formatMoney } from '../../utils/format.js';

/**
 * Bố cục các bước đặt vé: thanh tiến trình + nội dung chính + cột phải Tóm tắt đơn.
 * Trên điện thoại, cột tóm tắt xuống dưới và có thanh tổng tiền dính đáy màn hình.
 */
export default function BookingLayout({ step, title, children, aside, total }) {
  return (
    <div className="container page booking-page">
      <Stepper current={step} />
      {title && <h1 className="booking-page__title">{title}</h1>}
      <div className={aside ? 'booking-grid' : 'booking-grid booking-grid--single'}>
        <div className="booking-grid__main">{children}</div>
        {aside && <aside className="booking-grid__aside">{aside}</aside>}
      </div>
      {aside && total != null && (
        <div className="mobile-total">
          <span>Tổng tiền</span>
          <strong>{formatMoney(total)}</strong>
          <a href="#tom-tat-don" onClick={(e) => { e.preventDefault(); document.getElementById('tom-tat-don')?.scrollIntoView({ behavior: 'smooth' }); }}>
            Xem chi tiết
          </a>
        </div>
      )}
    </div>
  );
}

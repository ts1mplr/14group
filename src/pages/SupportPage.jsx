import { Link } from 'react-router-dom';
import { AGENCY_NAME, SUPPORT_EMAIL, SUPPORT_PHONE } from '../config.js';
import { IconClock, IconMail, IconPhone } from '../components/icons/Icons.jsx';

export default function SupportPage() {
  return (
    <div className="container page">
      <div className="prose stack">
        <header className="page__header">
          <h1>Hỗ trợ</h1>
          <p className="muted mb-0">
            Đội ngũ {AGENCY_NAME} hỗ trợ đặt vé, thanh toán, đổi thông tin và hủy vé cho mọi đơn đặt trên website.
          </p>
        </header>

        <div className="card">
          <h2>Liên hệ</h2>
          <ul className="contact-list">
            <li>
              <IconPhone />
              <span>
                Điện thoại: <strong>{SUPPORT_PHONE}</strong>
              </span>
            </li>
            <li>
              <IconMail />
              <span>
                Email: <strong>{SUPPORT_EMAIL}</strong>
              </span>
            </li>
            <li>
              <IconClock />
              <span>Giờ làm việc: 8:00 – 22:00, tất cả các ngày trong tuần</span>
            </li>
          </ul>
        </div>

        <div className="card">
          <h2>Trước khi liên hệ</h2>
          <ul>
            <li>
              Xem trạng thái đơn tại mục <Link to="/?tab=tra-cuu">Tra cứu đơn</Link> bằng mã đơn và email.
            </li>
            <li>Muốn hủy vé, hãy gửi yêu cầu hủy trong mục Tra cứu đơn. Nhân viên sẽ xác nhận theo điều kiện hạng giá.</li>
            <li>Chuẩn bị sẵn mã đơn (dạng DL-…) để được hỗ trợ nhanh hơn.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

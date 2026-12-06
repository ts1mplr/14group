import { useState } from 'react';
import AdminPageHead from '../../components/admin/AdminPageHead.jsx';
import ManagerOnly from '../../components/admin/ManagerOnly.jsx';
import Alert from '../../components/Alert.jsx';
import { useAdminData } from '../../context/useAdmin.js';
import { getAirlinesWithStatus, getAirports, setAirlineEnabled } from '../../services/adminService.js';

const ROLE = { origin: 'Điểm đi', destination: 'Điểm đến' };

/** Bật/tắt hãng bay được bán trên trang khách; danh sách sân bay đang khai thác (chỉ Quản lý). */
export default function AirlinesAirportsPage() {
  const airlines = useAdminData(getAirlinesWithStatus);
  const airports = getAirports();
  const [message, setMessage] = useState(null);
  const activeCount = airlines.filter((a) => a.enabled).length;

  function toggle(a) {
    try {
      setAirlineEnabled(a.code, !a.enabled);
      setMessage({
        tone: 'ok',
        text: a.enabled
          ? `Đã tạm ngừng bán ${a.name}. Kết quả tìm kiếm mới sẽ không có chuyến của hãng này; đơn đã đặt không bị ảnh hưởng.`
          : `Đã mở bán lại ${a.name}.`,
      });
    } catch (err) {
      setMessage({ tone: 'error', text: err.message });
    }
  }

  return (
    <ManagerOnly>
      <div className="stack">
        <AdminPageHead title="Hãng và sân bay" description="Chọn hãng được bán trên trang khách và xem các sân bay đang khai thác." />

        <section className="card admin-card" aria-labelledby="al-title">
          <div className="row-between mb-12">
            <h2 id="al-title" className="h3 mb-0">
              Hãng bay
            </h2>
            <span className="small muted">
              Đang bán {activeCount}/{airlines.length} hãng
            </span>
          </div>
          {activeCount === 0 && (
            <Alert tone="warn" className="mb-12">
              <p>Tất cả hãng đang tạm ngừng: khách sẽ không tìm thấy chuyến bay nào.</p>
            </Alert>
          )}
          <ul className="airline-list">
            {airlines.map((a) => (
              <li key={a.code} className="airline-list__item">
                <div>
                  <p className="airline-list__name">
                    {a.name} <span className="muted small">· {a.code}</span>
                  </p>
                  <p className="small muted mb-0">
                    Tiền tố số vé <span className="mono">{a.ticketPrefix}</span> · {a.enabled ? 'Đang bán' : 'Tạm ngừng'}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={a.enabled}
                  aria-label={`Bán vé ${a.name}`}
                  className="switch"
                  onClick={() => toggle(a)}
                >
                  <span className="switch__track" aria-hidden="true">
                    <span className="switch__thumb" />
                  </span>
                  <span className="switch__text">{a.enabled ? 'Bật' : 'Tắt'}</span>
                </button>
              </li>
            ))}
          </ul>
          <div aria-live="polite" className="mt-16">
            {message && <Alert tone={message.tone}>{message.text}</Alert>}
          </div>
        </section>

        <section className="card admin-card" aria-labelledby="ap-title">
          <h2 id="ap-title" className="h3">
            Sân bay
          </h2>
          <p className="small muted">Bản demo bán các chặng từ 3 sân bay Việt Nam đến 5 điểm đến châu Á.</p>
          <div className="table-scroll">
            <table className="table">
              <caption className="visually-hidden">Danh sách sân bay</caption>
              <thead>
                <tr>
                  <th scope="col">Mã</th>
                  <th scope="col">Sân bay</th>
                  <th scope="col">Thành phố</th>
                  <th scope="col">Quốc gia</th>
                  <th scope="col">Vai trò</th>
                  <th scope="col">Múi giờ</th>
                </tr>
              </thead>
              <tbody>
                {airports.map((ap) => (
                  <tr key={ap.code}>
                    <th scope="row" className="mono">
                      {ap.code}
                    </th>
                    <td>{ap.name}</td>
                    <td>{ap.city}</td>
                    <td>{ap.country}</td>
                    <td>{ROLE[ap.role]}</td>
                    <td className="nowrap">UTC+{ap.utcOffset}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </ManagerOnly>
  );
}

import { useState } from 'react';
import AdminPageHead from '../../components/admin/AdminPageHead.jsx';
import ManagerOnly from '../../components/admin/ManagerOnly.jsx';
import Alert from '../../components/Alert.jsx';
import SampleDataNote from '../../components/SampleDataNote.jsx';
import { useAdminData } from '../../context/useAdmin.js';
import { DEFAULT_SERVICE_FEE, getServiceFees, saveServiceFees } from '../../services/adminService.js';
import { formatMoney } from '../../utils/format.js';

const MAX_FEE = 5000000;
const toDigits = (v) => String(v).replace(/\D/g, '');
const withDots = (digits) => (digits === '' ? '' : Number(digits).toLocaleString('vi-VN'));

function FeeForm({ airlines, message, setMessage }) {
  const [values, setValues] = useState(() => Object.fromEntries(airlines.map((a) => [a.code, String(a.fee)])));
  const [errors, setErrors] = useState({});

  const dirty = airlines.some((a) => values[a.code] !== String(a.fee));

  function onChange(code, raw) {
    const digits = toDigits(raw).slice(0, 7);
    setValues((v) => ({ ...v, [code]: digits }));
    setMessage(null);
  }

  function onSubmit(e) {
    e.preventDefault();
    const errs = {};
    const fees = {};
    for (const a of airlines) {
      const d = values[a.code];
      if (d === '') errs[a.code] = 'Vui lòng nhập phí (có thể là 0).';
      else if (Number(d) > MAX_FEE) errs[a.code] = `Tối đa ${formatMoney(MAX_FEE)}.`;
      else if (Number(d) % 1000 !== 0) errs[a.code] = 'Phí phải là bội số của 1.000 ₫.';
      else fees[a.code] = Number(d);
    }
    setErrors(errs);
    if (Object.keys(errs).length) {
      setMessage({ tone: 'error', text: 'Chưa lưu được: kiểm tra lại các ô báo lỗi.' });
      return;
    }
    try {
      const { savedBy } = saveServiceFees(fees);
      setMessage({ tone: 'ok', text: `Đã lưu phí dịch vụ (${savedBy}). Các lượt tìm kiếm mới sẽ áp dụng phí này; đơn đã đặt giữ nguyên giá.` });
    } catch (err) {
      setMessage({ tone: 'error', text: err.message });
    }
  }

  function resetDefaults() {
    setValues(Object.fromEntries(airlines.map((a) => [a.code, String(DEFAULT_SERVICE_FEE)])));
    setErrors({});
    setMessage({ tone: 'info', text: `Đã điền lại mức mặc định ${formatMoney(DEFAULT_SERVICE_FEE)}. Bấm Lưu thay đổi để áp dụng.` });
  }

  return (
    <form className="card admin-card" onSubmit={onSubmit} noValidate>
      <div className="row-between mb-12">
        <h2 className="h3 mb-0">Phí dịch vụ theo hãng</h2>
        <SampleDataNote />
      </div>
      <p className="small muted">
        Phí cộng vào giá mỗi hành khách trên mỗi chặng bay, kể cả trẻ em và em bé (QT08). Đơn vị: đồng, bội số của 1.000 ₫.
      </p>

      <div className="table-scroll">
        <table className="table fee-table">
          <caption className="visually-hidden">Phí dịch vụ của từng hãng</caption>
          <thead>
            <tr>
              <th scope="col">Hãng</th>
              <th scope="col" className="num">
                Đang áp dụng
              </th>
              <th scope="col">Phí mới</th>
            </tr>
          </thead>
          <tbody>
            {airlines.map((a) => (
              <tr key={a.code}>
                <th scope="row">
                  {a.name}
                  <span className="muted small"> · {a.code}</span>
                </th>
                <td className="num nowrap">{formatMoney(a.fee)}</td>
                <td>
                  <div className="money-input">
                    <label className="visually-hidden" htmlFor={`fee-${a.code}`}>
                      Phí mới cho {a.name}
                    </label>
                    <input
                      id={`fee-${a.code}`}
                      className="input"
                      inputMode="numeric"
                      autoComplete="off"
                      value={withDots(values[a.code])}
                      aria-invalid={!!errors[a.code]}
                      aria-describedby={errors[a.code] ? `fee-${a.code}-err` : undefined}
                      onChange={(e) => onChange(a.code, e.target.value)}
                    />
                    <span className="money-input__unit" aria-hidden="true">
                      ₫
                    </span>
                  </div>
                  {errors[a.code] && (
                    <span className="error-text" id={`fee-${a.code}-err`}>
                      {errors[a.code]}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div aria-live="polite" className="mt-16">
        {message && <Alert tone={message.tone}>{message.text}</Alert>}
      </div>

      <div className="row mt-16">
        <button type="submit" className="btn btn-primary" disabled={!dirty}>
          Lưu thay đổi
        </button>
        <button type="button" className="btn btn-ghost" onClick={resetDefaults}>
          Về mức mặc định
        </button>
      </div>
    </form>
  );
}

/** Phí dịch vụ của đại lý theo từng hãng (chỉ Quản lý) – TC14. */
export default function ServiceFeePage() {
  const airlines = useAdminData(getServiceFees);
  const version = airlines.map((a) => a.fee).join('-');
  // Thông báo giữ ở trang: form được nạp lại sau khi lưu nhưng thông báo vẫn còn.
  const [message, setMessage] = useState(null);
  return (
    <ManagerOnly>
      <div className="stack">
        <AdminPageHead title="Phí dịch vụ" description="Mức phí đại lý thu thêm trên giá vé của từng hãng." />
        {/* key theo mức phí đã lưu: khi dữ liệu đổi (kể cả từ tab khác) form nạp lại giá trị mới. */}
        <FeeForm key={version} airlines={airlines} message={message} setMessage={setMessage} />
      </div>
    </ManagerOnly>
  );
}

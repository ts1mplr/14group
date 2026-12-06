import { useState } from 'react';

/**
 * Tra cứu đơn theo mã đơn + email.
 * Giai đoạn 1: chỉ có form; giai đoạn 4 nối bookingService và nút “Gửi yêu cầu hủy”.
 */
export default function LookupPanel({ onLookup, renderResult }) {
  const [code, setCode] = useState('');
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState({});

  function onSubmit(e) {
    e.preventDefault();
    const errs = {};
    if (!code.trim()) errs.code = 'Vui lòng nhập mã đơn.';
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) errs.email = 'Email chưa đúng định dạng.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    onLookup?.({ code: code.trim().toUpperCase(), email: email.trim().toLowerCase() });
  }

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
            aria-invalid={!!errors.code}
            aria-describedby={errors.code ? 'lk-code-err' : undefined}
            onChange={(e) => setCode(e.target.value)}
          />
          {errors.code && <span className="error-text" id="lk-code-err">{errors.code}</span>}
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
          {errors.email && <span className="error-text" id="lk-email-err">{errors.email}</span>}
        </div>
        <div className="field" style={{ justifyContent: 'flex-end' }}>
          <button type="submit" className="btn btn-primary">
            Tra cứu
          </button>
        </div>
      </form>
      {renderResult?.()}
    </div>
  );
}

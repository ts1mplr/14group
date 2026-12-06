import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import Alert from '../../components/Alert.jsx';
import { IconArrowLeft, IconPlane } from '../../components/icons/Icons.jsx';
import { AGENCY_NAME } from '../../config.js';
import { useAdminUser } from '../../context/useAdmin.js';
import { DEMO_ACCOUNTS, login } from '../../services/adminService.js';

/** Đăng nhập nhân viên. Bản demo: mật khẩu so sánh ngay trên trình duyệt, tài khoản demo hiện công khai. */
export default function AdminLoginPage() {
  const user = useAdminUser();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from || '/admin/don-dat-ve';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const emailRef = useRef(null);

  useEffect(() => {
    document.title = `Đăng nhập nhân viên – ${AGENCY_NAME}`;
  }, []);

  if (user) return <Navigate to={from} replace />;

  function onSubmit(e) {
    e.preventDefault();
    const errs = {};
    if (!email.trim()) errs.email = 'Vui lòng nhập email.';
    if (!password) errs.password = 'Vui lòng nhập mật khẩu.';
    setErrors(errs);
    setFormError('');
    if (Object.keys(errs).length) return;
    try {
      login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setFormError(err.message);
    }
  }

  function fillAccount(acc) {
    setEmail(acc.email);
    setPassword(acc.password);
    setErrors({});
    setFormError('');
    emailRef.current?.focus();
  }

  return (
    <div className="admin-login">
      <main id="main" className="admin-login__inner">
        <Link to="/" className="admin-login__back">
          <IconArrowLeft size={18} />
          Về trang khách hàng
        </Link>

        <div className="card admin-login__card">
          <p className="logo admin-login__logo">
            <IconPlane size={24} />
            <span>{AGENCY_NAME}</span>
          </p>
          <h1 className="admin-login__title">Đăng nhập nhân viên</h1>
          <p className="muted">Khu quản trị dành cho nhân viên và quản lý đại lý.</p>

          {formError && (
            <Alert tone="error" className="mb-12">
              <p>{formError}</p>
            </Alert>
          )}

          <form onSubmit={onSubmit} noValidate className="stack">
            <div className="field">
              <label className="label" htmlFor="ad-email">
                Email
              </label>
              <input
                id="ad-email"
                ref={emailRef}
                type="email"
                className="input"
                autoComplete="username"
                value={email}
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? 'ad-email-err' : undefined}
                onChange={(e) => setEmail(e.target.value)}
              />
              {errors.email && (
                <span className="error-text" id="ad-email-err">
                  {errors.email}
                </span>
              )}
            </div>
            <div className="field">
              <label className="label" htmlFor="ad-pass">
                Mật khẩu
              </label>
              <input
                id="ad-pass"
                type="password"
                className="input"
                autoComplete="current-password"
                value={password}
                aria-invalid={!!errors.password}
                aria-describedby={errors.password ? 'ad-pass-err' : undefined}
                onChange={(e) => setPassword(e.target.value)}
              />
              {errors.password && (
                <span className="error-text" id="ad-pass-err">
                  {errors.password}
                </span>
              )}
            </div>
            <button type="submit" className="btn btn-primary btn-block btn-lg">
              Đăng nhập
            </button>
          </form>
        </div>

        <section className="card admin-login__demo" aria-labelledby="demo-title">
          <h2 id="demo-title" className="h3">
            Tài khoản demo
          </h2>
          <p className="small muted">
            Bản demo cho đồ án: mật khẩu được kiểm tra ngay trên trình duyệt, không có máy chủ. Không dùng cách này cho hệ
            thống thật.
          </p>
          <ul className="demo-accounts">
            {DEMO_ACCOUNTS.map((acc) => (
              <li key={acc.email} className="demo-accounts__item">
                <div>
                  <p className="demo-accounts__role">{acc.roleLabel}</p>
                  <p className="small mb-0">
                    <span className="mono">{acc.email}</span>
                    <span className="muted"> · mật khẩu </span>
                    <span className="mono">{acc.password}</span>
                  </p>
                </div>
                <button type="button" className="btn btn-secondary" onClick={() => fillAccount(acc)}>
                  Dùng tài khoản này
                </button>
              </li>
            ))}
          </ul>
        </section>
        <p className="small muted admin-login__foot">Bản demo cho đồ án – mọi dữ liệu là dữ liệu mẫu</p>
      </main>
    </div>
  );
}

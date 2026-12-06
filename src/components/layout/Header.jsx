import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AGENCY_NAME } from '../../config.js';
import { IconClose, IconMenu, IconPlane } from '../icons/Icons.jsx';

const NAV = [
  { to: '/', label: 'Trang chủ', end: true },
  { to: '/?tab=tra-cuu', label: 'Tra cứu đơn', match: 'tra-cuu' },
  { to: '/ho-tro', label: 'Hỗ trợ' },
];

export default function Header() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const tab = new URLSearchParams(location.search).get('tab');

  // Đóng menu khi chuyển trang.
  useEffect(() => {
    setOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  function isActive(item) {
    if (item.match) return location.pathname === '/' && tab === item.match;
    if (item.end) return location.pathname === '/' && tab !== 'tra-cuu';
    return location.pathname.startsWith(item.to);
  }

  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <Link to="/" className="logo" aria-label={`${AGENCY_NAME} – về Trang chủ`}>
          <IconPlane size={24} />
          <span>{AGENCY_NAME}</span>
        </Link>

        <button
          type="button"
          className="btn btn-ghost btn-icon nav-toggle"
          aria-expanded={open}
          aria-controls="site-nav"
          aria-label={open ? 'Đóng menu' : 'Mở menu'}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <IconClose /> : <IconMenu />}
        </button>

        <nav id="site-nav" className={`site-nav${open ? ' is-open' : ''}`} aria-label="Điều hướng chính">
          <ul>
            {NAV.map((item) => (
              <li key={item.label}>
                <Link
                  to={item.to}
                  className={isActive(item) ? 'active' : undefined}
                  aria-current={isActive(item) ? 'page' : undefined}
                >
                  {item.label}
                </Link>
              </li>
            ))}
            <li className="staff-link">
              <Link to="/admin/login">Dành cho nhân viên</Link>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}

import { useEffect } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { IconList, IconLogout, IconPlane, IconTag, IconUsers } from '../../components/icons/Icons.jsx';
import { AGENCY_NAME } from '../../config.js';
import { useAdminData, useAdminUser } from '../../context/useAdmin.js';
import { getPendingCount, isManager, logout, ROLE_LABELS } from '../../services/adminService.js';

const NAV = [
  { to: 'don-dat-ve', label: 'Đơn đặt vé', icon: IconList, badge: true },
  { to: 'phi-dich-vu', label: 'Phí dịch vụ', icon: IconTag, manager: true },
  { to: 'hang-va-san-bay', label: 'Hãng và sân bay', icon: IconPlane, manager: true },
  { to: 'tai-khoan', label: 'Tài khoản nhân viên', icon: IconUsers, manager: true },
];

/** Bố cục khu quản trị: thanh trên, menu trái (thành dải ngang trên điện thoại), chặn khi chưa đăng nhập. */
export default function AdminLayout() {
  const user = useAdminUser();
  const pending = useAdminData(getPendingCount);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  if (!user) return <Navigate to="/admin/login" replace state={{ from: location.pathname + location.search }} />;

  const items = NAV.filter((n) => !n.manager || isManager(user));

  function onLogout() {
    logout();
    navigate('/admin/login', { replace: true });
  }

  return (
    <div className="admin">
      <a className="skip-link" href="#admin-main">
        Bỏ qua tới nội dung chính
      </a>
      <header className="admin-topbar">
        <Link to="/admin/don-dat-ve" className="logo admin-topbar__logo" aria-label={`${AGENCY_NAME} – Quản trị`}>
          <IconPlane size={22} />
          <span>{AGENCY_NAME}</span>
          <span className="admin-topbar__tag">Quản trị</span>
        </Link>
        <div className="admin-topbar__user">
          <p className="admin-topbar__name">
            <span>{user.name}</span>
            <span className="admin-topbar__role">{ROLE_LABELS[user.role]}</span>
          </p>
          <button type="button" className="btn btn-ghost admin-topbar__logout" onClick={onLogout}>
            <IconLogout size={18} />
            <span>Đăng xuất</span>
          </button>
        </div>
      </header>

      <div className="admin-body">
        <nav className="admin-nav" aria-label="Menu quản trị">
          <ul>
            {items.map(({ to, label, icon: Icon, badge }) => (
              <li key={to}>
                <NavLink to={to} className={({ isActive }) => `admin-nav__link${isActive ? ' active' : ''}`}>
                  <Icon size={20} />
                  <span className="admin-nav__label">{label}</span>
                  {badge && pending > 0 && (
                    <span className="badge" aria-label={`${pending} đơn cần xử lý`}>
                      {pending}
                    </span>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
          <div className="admin-nav__foot">
            <Link to="/" className="small">
              Mở trang khách hàng
            </Link>
            <p className="small muted mb-0">Bản demo cho đồ án – mọi dữ liệu là dữ liệu mẫu</p>
          </div>
        </nav>

        <main id="admin-main" className="admin-main" tabIndex={-1}>
          <Outlet context={{ user }} />
        </main>
      </div>
    </div>
  );
}

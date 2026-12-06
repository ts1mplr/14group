import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import AdminPageHead from '../../components/admin/AdminPageHead.jsx';
import ManagerOnly from '../../components/admin/ManagerOnly.jsx';
import Alert from '../../components/Alert.jsx';
import { IconLock, IconUnlock } from '../../components/icons/Icons.jsx';
import { useAdminData } from '../../context/useAdmin.js';
import { listStaff, ROLE_LABELS, setStaffLocked } from '../../services/adminService.js';

/** Danh sách tài khoản nhân viên, khóa/mở khóa (chỉ Quản lý). */
export default function StaffAccountsPage() {
  const { user } = useOutletContext();
  const staff = useAdminData(listStaff);
  const [message, setMessage] = useState(null);

  function toggle(u) {
    try {
      setStaffLocked(u.id, !u.locked);
      setMessage({
        tone: 'ok',
        text: u.locked ? `Đã mở khóa tài khoản ${u.name}.` : `Đã khóa tài khoản ${u.name}. Người này sẽ bị đăng xuất khỏi khu quản trị.`,
      });
    } catch (err) {
      setMessage({ tone: 'error', text: err.message });
    }
  }

  return (
    <ManagerOnly>
      <div className="stack">
        <AdminPageHead title="Tài khoản nhân viên" description="Khóa tài khoản để chặn đăng nhập; mở khóa để cho phép lại." />
        <section className="card admin-card" aria-labelledby="st-title">
          <h2 id="st-title" className="visually-hidden">
            Danh sách tài khoản
          </h2>
          <div className="table-scroll">
            <table className="table staff-table">
              <caption className="visually-hidden">Tài khoản nhân viên</caption>
              <thead>
                <tr>
                  <th scope="col">Họ tên</th>
                  <th scope="col">Email</th>
                  <th scope="col">Vai trò</th>
                  <th scope="col">Trạng thái</th>
                  <th scope="col">
                    <span className="visually-hidden">Thao tác</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {staff.map((u) => {
                  const isMe = u.id === user.id;
                  return (
                    <tr key={u.id}>
                      <th scope="row">
                        {u.name}
                        {isMe && <span className="muted small"> (bạn)</span>}
                      </th>
                      <td className="mono small">{u.email}</td>
                      <td>{ROLE_LABELS[u.role]}</td>
                      <td>
                        <span className={`account-chip${u.locked ? ' account-chip--locked' : ''}`}>
                          {u.locked ? 'Đã khóa' : 'Đang hoạt động'}
                        </span>
                      </td>
                      <td className="nowrap">
                        {isMe ? (
                          <span className="small muted">Không tự khóa được</span>
                        ) : (
                          <button
                            type="button"
                            className={`btn ${u.locked ? 'btn-secondary' : 'btn-danger'}`}
                            onClick={() => toggle(u)}
                            aria-label={`${u.locked ? 'Mở khóa' : 'Khóa'} tài khoản ${u.name}`}
                          >
                            {u.locked ? <IconUnlock size={18} /> : <IconLock size={18} />}
                            {u.locked ? 'Mở khóa' : 'Khóa'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div aria-live="polite" className="mt-16">
            {message && <Alert tone={message.tone}>{message.text}</Alert>}
          </div>
          <p className="small muted mt-16 mb-0">
            Bản demo không có chức năng thêm tài khoản hoặc đổi mật khẩu. Mật khẩu không hiển thị ở đây.
          </p>
        </section>
      </div>
    </ManagerOnly>
  );
}

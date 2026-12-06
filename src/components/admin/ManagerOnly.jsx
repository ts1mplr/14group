import { Link, useOutletContext } from 'react-router-dom';
import { isManager } from '../../services/adminService.js';
import Alert from '../Alert.jsx';

/** Chặn trang chỉ dành cho Quản lý khi Nhân viên mở thẳng đường dẫn. */
export default function ManagerOnly({ children }) {
  const { user } = useOutletContext();
  if (isManager(user)) return children;
  return (
    <Alert tone="warn" title="Chức năng chỉ dành cho Quản lý">
      <p>
        Tài khoản của bạn là Nhân viên. <Link to="/admin/don-dat-ve">Quay lại Đơn đặt vé</Link>
      </p>
    </Alert>
  );
}

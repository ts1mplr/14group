import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="container page placeholder-page">
      <h1>Không tìm thấy trang</h1>
      <p className="muted">Đường dẫn bạn mở không tồn tại hoặc đã thay đổi.</p>
      <Link to="/" className="btn btn-primary">
        Về Trang chủ
      </Link>
    </div>
  );
}

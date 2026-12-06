import { AGENCY_NAME } from '../../config.js';

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <p>Bản demo cho đồ án – mọi dữ liệu là dữ liệu mẫu</p>
        <p>
          © {new Date().getFullYear()} {AGENCY_NAME}
        </p>
      </div>
    </footer>
  );
}

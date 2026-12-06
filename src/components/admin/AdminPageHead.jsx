import { useEffect } from 'react';
import { AGENCY_NAME } from '../../config.js';

/** Tiêu đề trang quản trị + đặt document.title. */
export default function AdminPageHead({ title, description, aside }) {
  useEffect(() => {
    document.title = `${title} – Quản trị ${AGENCY_NAME}`;
  }, [title]);
  return (
    <div className="admin-head">
      <div>
        <h1 className="admin-head__title">{title}</h1>
        {description && <p className="muted mb-0">{description}</p>}
      </div>
      {aside && <div className="admin-head__aside">{aside}</div>}
    </div>
  );
}

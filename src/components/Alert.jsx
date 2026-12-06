import { IconAlert, IconCheck, IconInfo } from './icons/Icons.jsx';

const ICONS = { info: IconInfo, warn: IconAlert, error: IconAlert, ok: IconCheck };

/** Khối thông báo. tone: info | warn | error | ok. */
export default function Alert({ tone = 'info', title, children, role, className = '', ...rest }) {
  const Icon = ICONS[tone];
  return (
    <div className={`alert alert-${tone} ${className}`} role={role ?? (tone === 'error' ? 'alert' : undefined)} {...rest}>
      <Icon />
      <div>
        {title && <p className="alert__title">{title}</p>}
        {children}
      </div>
    </div>
  );
}

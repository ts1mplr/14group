import { IconInfo } from './icons/Icons.jsx';

export default function SampleDataNote({ children = 'Dữ liệu mẫu' }) {
  return (
    <span className="sample-note">
      <IconInfo size={14} />
      {children}
    </span>
  );
}

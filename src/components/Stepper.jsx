import { IconCheck } from './icons/Icons.jsx';

export const FLOW_STEPS = ['Tìm chuyến', 'Chọn chuyến', 'Hành khách', 'Chọn ghế', 'Thanh toán', 'Hoàn tất'];

/** Thanh tiến trình 6 bước. current: chỉ số bước hiện tại (0–5). */
export default function Stepper({ current }) {
  return (
    <nav className="stepper" aria-label="Tiến trình đặt vé">
      <ol>
        {FLOW_STEPS.map((label, i) => {
          const state = i < current ? 'done' : i === current ? 'current' : 'todo';
          return (
            <li key={label} className={`stepper__step is-${state}`} aria-current={state === 'current' ? 'step' : undefined}>
              <span className="stepper__dot" aria-hidden="true">
                {state === 'done' ? <IconCheck size={14} /> : i + 1}
              </span>
              <span className="stepper__label">
                {label}
                {state === 'done' && <span className="visually-hidden"> (đã xong)</span>}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="stepper__mobile" aria-hidden="true">
        Bước {current + 1}/{FLOW_STEPS.length}: <strong>{FLOW_STEPS[current]}</strong>
      </p>
    </nav>
  );
}

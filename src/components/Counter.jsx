import { IconMinus, IconPlus } from './icons/Icons.jsx';

/** Bộ đếm có nút −/+ (vùng bấm 44px), dùng cho số hành khách. */
export default function Counter({ id, label, hint, value, min, max, onChange, error }) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errId = error ? `${id}-err` : undefined;
  return (
    <div className="field" role="group" aria-labelledby={`${id}-label`} aria-describedby={[hintId, errId].filter(Boolean).join(' ') || undefined}>
      <span className="label" id={`${id}-label`}>
        {label}
      </span>
      <div className="counter">
        <button type="button" aria-label={`Giảm ${label.toLowerCase()}`} disabled={value <= min} onClick={() => onChange(value - 1)}>
          <IconMinus />
        </button>
        <output id={id} aria-live="polite">
          {value}
        </output>
        <button type="button" aria-label={`Tăng ${label.toLowerCase()}`} disabled={value >= max} onClick={() => onChange(value + 1)}>
          <IconPlus />
        </button>
      </div>
      {hint ? (
        <span className="hint" id={hintId}>
          {hint}
        </span>
      ) : null}
      {error ? (
        <span className="error-text" id={errId}>
          {error}
        </span>
      ) : null}
    </div>
  );
}

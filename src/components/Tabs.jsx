import { useId, useRef } from 'react';

/**
 * Tabs theo mẫu WAI-ARIA: role="tablist", roving tabindex,
 * phím ← → Home End để chuyển tab (kích hoạt tự động).
 *
 * props:
 *  - tabs: [{ id, label, disabled? }]
 *  - activeId, onChange(id)
 *  - renderPanel(id) → nội dung của tab đang mở
 *  - label: nhãn cho tablist (đọc bởi trình đọc màn hình)
 *  - variant: 'line' | 'pill'
 */
export default function Tabs({ tabs, activeId, onChange, renderPanel, label, variant = 'line', className = '' }) {
  const baseId = useId();
  const refs = useRef({});

  const enabled = tabs.filter((t) => !t.disabled);

  function focusTab(id) {
    onChange(id);
    refs.current[id]?.focus();
  }

  function onKeyDown(e) {
    const idx = enabled.findIndex((t) => t.id === activeId);
    let next = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = enabled[(idx + 1) % enabled.length];
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = enabled[(idx - 1 + enabled.length) % enabled.length];
    else if (e.key === 'Home') next = enabled[0];
    else if (e.key === 'End') next = enabled[enabled.length - 1];
    if (next) {
      e.preventDefault();
      focusTab(next.id);
    }
  }

  const tabId = (id) => `${baseId}-tab-${id}`;
  const panelId = (id) => `${baseId}-panel-${id}`;

  return (
    <div className={`tabs${variant === 'pill' ? ' tabs--pill' : ''} ${className}`}>
      <div className="tabs__list" role="tablist" aria-label={label} onKeyDown={onKeyDown}>
        {tabs.map((t) => {
          const selected = t.id === activeId;
          return (
            <button
              key={t.id}
              ref={(el) => {
                refs.current[t.id] = el;
              }}
              type="button"
              role="tab"
              id={tabId(t.id)}
              className="tabs__tab"
              aria-selected={selected}
              aria-controls={panelId(t.id)}
              tabIndex={selected ? 0 : -1}
              disabled={t.disabled}
              onClick={() => onChange(t.id)}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      <div
        className="tabs__panel"
        role="tabpanel"
        id={panelId(activeId)}
        aria-labelledby={tabId(activeId)}
        tabIndex={0}
      >
        {renderPanel(activeId)}
      </div>
    </div>
  );
}

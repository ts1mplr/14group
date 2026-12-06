import { useId, useState } from 'react';
import { IconChevronDown } from './icons/Icons.jsx';

/** Accordion: items [{ id, title, content }]. Có thể mở nhiều mục cùng lúc. */
export default function Accordion({ items, headingLevel = 3 }) {
  const baseId = useId();
  const [open, setOpen] = useState(() => new Set());
  const H = `h${headingLevel}`;

  function toggle(id) {
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="accordion">
      {items.map((item) => {
        const expanded = open.has(item.id);
        const btnId = `${baseId}-btn-${item.id}`;
        const panelId = `${baseId}-panel-${item.id}`;
        return (
          <div className="accordion__item" key={item.id}>
            <H className="accordion__heading">
              <button
                type="button"
                id={btnId}
                className="accordion__trigger"
                aria-expanded={expanded}
                aria-controls={panelId}
                onClick={() => toggle(item.id)}
              >
                <span>{item.title}</span>
                <IconChevronDown />
              </button>
            </H>
            <div id={panelId} role="region" aria-labelledby={btnId} className="accordion__panel" hidden={!expanded}>
              {item.content}
            </div>
          </div>
        );
      })}
    </div>
  );
}

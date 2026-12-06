import { useMemo, useRef, useState } from 'react';
import { COLUMNS, isExitRow, SEAT_LAYOUT, SEAT_STATUS } from '../services/seatService.js';
import { formatMoney } from '../utils/format.js';
import { IconCheck, IconClose } from './icons/Icons.jsx';

const TYPE_LABEL = Object.fromEntries(SEAT_LAYOUT.seatTypes.map((t) => [t.type, t.label]));

export function seatPriceText(seat, freeSeat) {
  return freeSeat ? 'Miễn phí' : formatMoney(seat.price);
}

/**
 * Sơ đồ ghế 18 hàng: A–C | lối đi | D–F. Số hàng nằm giữa lối đi.
 * Một điểm dừng Tab; phím mũi tên di chuyển giữa các ghế (roving tabindex).
 *
 * props:
 *  - seats: [{ id, row, col, type, status, price }]
 *  - assignments: { paxId: seatId } của chặng đang xem
 *  - paxNumbers: { paxId: số thứ tự hiển thị }
 *  - currentPaxId, freeSeat
 *  - onSelect(seat), onInspect(seat | null)
 */
export default function SeatMap({ seats, assignments, paxNumbers, currentPaxId, freeSeat, onSelect, onInspect }) {
  const byId = useMemo(() => Object.fromEntries(seats.map((s) => [s.id, s])), [seats]);
  const ownerOf = useMemo(() => Object.fromEntries(Object.entries(assignments || {}).map(([pid, sid]) => [sid, pid])), [assignments]);
  const [focusId, setFocusId] = useState(() => assignments?.[currentPaxId] || `${SEAT_LAYOUT.rows > 12 ? 13 : 1}A`);
  const refs = useRef({});

  function move(id, dRow, dCol) {
    const s = byId[id];
    if (!s) return;
    const row = Math.min(SEAT_LAYOUT.rows, Math.max(1, s.row + dRow));
    const colIdx = Math.min(COLUMNS.length - 1, Math.max(0, COLUMNS.indexOf(s.col) + dCol));
    const next = `${row}${COLUMNS[colIdx]}`;
    setFocusId(next);
    refs.current[next]?.focus();
  }

  function onKeyDown(e, id) {
    const map = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    if (map[e.key]) {
      e.preventDefault();
      move(id, ...map[e.key]);
    } else if (e.key === 'Home') {
      e.preventDefault();
      move(id, 0, -10);
    } else if (e.key === 'End') {
      e.preventDefault();
      move(id, 0, 10);
    }
  }

  function renderSeat(row, col) {
    const id = `${row}${col}`;
    const seat = byId[id];
    if (!seat) return <span key={id} className="seat seat--empty" />;
    const owner = ownerOf[id];
    const mine = owner && owner === currentPaxId;
    const other = owner && owner !== currentPaxId;
    const taken = seat.status === SEAT_STATUS.SOLD || seat.status === SEAT_STATUS.HELD;
    const statusText = mine
      ? 'đang chọn cho hành khách này'
      : other
        ? `đã chọn cho hành khách ${paxNumbers[owner]}`
        : seat.status === SEAT_STATUS.HELD
          ? 'đang có người giữ'
          : taken
            ? 'đã bán'
            : 'trống';
    const tip = `${id} · ${TYPE_LABEL[seat.type]} · ${seatPriceText(seat, freeSeat)}`;
    const cls = [
      'seat',
      `seat--${seat.type}`,
      taken && (seat.status === SEAT_STATUS.HELD ? 'is-held' : 'is-sold'),
      mine && 'is-mine',
      other && 'is-other',
    ]
      .filter(Boolean)
      .join(' ');
    return (
      <button
        key={id}
        ref={(el) => {
          refs.current[id] = el;
        }}
        type="button"
        className={cls}
        data-tip={taken ? undefined : tip}
        tabIndex={focusId === id ? 0 : -1}
        aria-disabled={taken || undefined}
        aria-pressed={mine || undefined}
        aria-label={`Ghế ${id}, ${TYPE_LABEL[seat.type]}, ${seatPriceText(seat, freeSeat)}, ${statusText}`}
        onClick={() => {
          setFocusId(id);
          if (!taken) onSelect(seat);
        }}
        onMouseEnter={() => !taken && onInspect?.(seat)}
        onMouseLeave={() => onInspect?.(null)}
        onFocus={() => {
          setFocusId(id);
          onInspect?.(taken ? null : seat);
        }}
        onTouchStart={() => !taken && onInspect?.(seat)}
        onKeyDown={(e) => onKeyDown(e, id)}
      >
        {mine ? <IconCheck size={18} /> : other ? <span className="seat__pax">{paxNumbers[owner]}</span> : taken ? <IconClose size={14} /> : null}
      </button>
    );
  }

  const rows = Array.from({ length: SEAT_LAYOUT.rows }, (_, i) => i + 1);

  return (
    <div className="seat-map" role="group" aria-label="Sơ đồ ghế. Dùng phím mũi tên để di chuyển, Enter để chọn.">
      <div className="seat-map__nose" aria-hidden="true">
        Đầu máy bay
      </div>
      <div className="seat-map__row seat-map__row--head" aria-hidden="true">
        {SEAT_LAYOUT.leftColumns.map((c) => (
          <span key={c} className="seat-map__col">
            {c}
          </span>
        ))}
        <span className="seat-map__aisle" />
        {SEAT_LAYOUT.rightColumns.map((c) => (
          <span key={c} className="seat-map__col">
            {c}
          </span>
        ))}
      </div>
      {rows.map((row) => (
        <div key={row}>
          {row === SEAT_LAYOUT.exitRows[0] && (
            <div className="seat-map__exit" aria-hidden="true">
              <span>Lối thoát hiểm</span>
              <span>Lối thoát hiểm</span>
            </div>
          )}
          <div className={`seat-map__row${isExitRow(row) ? ' is-exit' : ''}`}>
            {SEAT_LAYOUT.leftColumns.map((c) => renderSeat(row, c))}
            <span className="seat-map__aisle" aria-hidden="true">
              {row}
            </span>
            {SEAT_LAYOUT.rightColumns.map((c) => renderSeat(row, c))}
          </div>
        </div>
      ))}
    </div>
  );
}

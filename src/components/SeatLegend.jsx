import { formatMoney } from '../utils/format.js';
import { IconCheck, IconClose } from './icons/Icons.jsx';

/** Chú thích loại ghế kèm giá (QT05) và trạng thái ghế. legend: từ seatService.getSeatLegend */
export default function SeatLegend({ legend }) {
  return (
    <div className="seat-legend">
      <h3 className="seat-legend__title">Loại ghế và giá</h3>
      <ul className="seat-legend__list">
        {legend.map((t) => (
          <li key={t.type}>
            <span className={`seat seat--${t.type} seat--swatch`} aria-hidden="true" />
            <span className="seat-legend__text">
              <span>
                {t.label}
                {t.rows && (
                  <span className="muted small">
                    {' '}
                    · hàng {t.rows[0]}–{t.rows[1]}
                  </span>
                )}
              </span>
              <strong>{t.free ? 'Miễn phí' : formatMoney(t.price)}</strong>
            </span>
          </li>
        ))}
      </ul>
      <ul className="seat-legend__list seat-legend__list--status">
        <li>
          <span className="seat seat--STANDARD is-mine seat--swatch" aria-hidden="true">
            <IconCheck size={14} />
          </span>
          <span>Đang chọn</span>
        </li>
        <li>
          <span className="seat seat--STANDARD is-other seat--swatch" aria-hidden="true">
            <span className="seat__pax">2</span>
          </span>
          <span>Ghế của khách khác trong đơn</span>
        </li>
        <li>
          <span className="seat seat--STANDARD is-sold seat--swatch" aria-hidden="true">
            <IconClose size={12} />
          </span>
          <span>Đã có người</span>
        </li>
      </ul>
      {legend[0]?.free && <p className="small muted mb-0">Hạng Thương gia được chọn ghế miễn phí (QT05).</p>}
      <p className="small muted mb-0">Trẻ em và em bé không ngồi hàng cạnh lối thoát hiểm (QT02).</p>
    </div>
  );
}

import { formatMoney } from '../utils/format.js';
import { IconCheck } from './icons/Icons.jsx';

/** Một hạng giá của chuyến bay – là một nút bấm, aria-pressed khi đang chọn. */
export default function FareCard({ fare, selected, disabled, disabledReason, onSelect, flightNo }) {
  const unavailable = fare.soldOut || disabled;
  return (
    <button
      type="button"
      className={`fare-card${selected ? ' is-selected' : ''}${fare.fareClass === 'BUSINESS' ? ' fare-card--business' : ''}`}
      aria-pressed={selected}
      disabled={unavailable}
      onClick={onSelect}
      aria-label={`${flightNo}, ${fare.label}, ${formatMoney(fare.adultFare)} mỗi người lớn${fare.soldOut ? ', hết chỗ' : ''}${disabled && disabledReason ? `, ${disabledReason}` : ''}`}
    >
      <span className="fare-card__head">
        <span className="fare-card__label">{fare.label}</span>
        {selected && (
          <span className="fare-card__check" aria-hidden="true">
            <IconCheck size={16} />
          </span>
        )}
      </span>
      <span className="fare-card__price">{fare.soldOut ? 'Hết chỗ' : formatMoney(fare.adultFare)}</span>
      <span className="fare-card__info">
        {fare.cabinBag} kg xách tay · {fare.checkedBag} kg ký gửi
      </span>
      <span className="fare-card__info">
        {fare.refund} · {fare.change}
      </span>
      {fare.freeSeat && <span className="fare-card__info fare-card__perk">Chọn ghế miễn phí</span>}
      {!fare.soldOut && fare.seatsLeft <= 4 && <span className="fare-card__left">Còn {fare.seatsLeft} chỗ</span>}
      {disabled && disabledReason && <span className="fare-card__left">{disabledReason}</span>}
    </button>
  );
}

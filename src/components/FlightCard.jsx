import { dayOffsetLabel, getAirport } from '../services/searchService.js';
import { formatDuration, formatMoney } from '../utils/format.js';
import FareCard from './FareCard.jsx';

/**
 * Thẻ chuyến bay với 3 hạng giá.
 * props: flight, selectedFareClass, onSelectFare(fareClass), disabledReason (chuyến không chọn được)
 */
export default function FlightCard({ flight, selectedFareClass, onSelectFare, disabledReason }) {
  const from = getAirport(flight.origin);
  const to = getAirport(flight.destination);
  const titleId = `flight-${flight.id.replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <article className={`card flight-card${selectedFareClass ? ' is-selected' : ''}`} aria-labelledby={titleId}>
      <header className="flight-card__head">
        <h3 id={titleId} className="flight-card__airline">
          <span className="airline-badge" aria-hidden="true">
            {flight.airlineCode}
          </span>
          <span>{flight.airlineName}</span>
        </h3>
        <span className="flight-card__no">
          {flight.flightNo} · {flight.aircraft}
        </span>
      </header>

      <div className="flight-card__times">
        <div className="flight-card__point">
          <span className="flight-card__time">{flight.departTime}</span>
          <span className="flight-card__code">{flight.origin}</span>
          <span className="flight-card__city">{from?.city}</span>
        </div>
        <div className="flight-card__line" aria-hidden="true">
          <span>{formatDuration(flight.durationMin)}</span>
          <span className="flight-card__track" />
          <span>Bay thẳng</span>
        </div>
        <div className="flight-card__point flight-card__point--end">
          <span className="flight-card__time">
            {flight.arriveTime}
            {flight.arriveDayOffset ? <span className="day-offset"> {dayOffsetLabel(flight.arriveDayOffset)}</span> : null}
          </span>
          <span className="flight-card__code">{flight.destination}</span>
          <span className="flight-card__city">{to?.city}</span>
        </div>
        <p className="visually-hidden">
          Cất cánh {flight.departTime} tại {from?.city}, hạ cánh {flight.arriveTime}
          {flight.arriveDayOffset ? ' ngày hôm sau' : ''} giờ địa phương tại {to?.city}, bay {formatDuration(flight.durationMin)}.
        </p>
      </div>

      <div className="fare-grid" role="group" aria-label={`Hạng giá chuyến ${flight.flightNo}`}>
        {flight.fares.map((fare) => (
          <FareCard
            key={fare.fareClass}
            fare={fare}
            flightNo={flight.flightNo}
            selected={selectedFareClass === fare.fareClass}
            disabled={!!disabledReason}
            disabledReason={disabledReason}
            onSelect={() => onSelectFare(fare.fareClass)}
          />
        ))}
      </div>

      <p className="flight-card__note">
        Giá vé cho 1 người lớn, giờ theo giờ địa phương. Chưa gồm thuế phí {formatMoney(flight.taxPerAdult)} và phí dịch vụ{' '}
        {formatMoney(flight.serviceFee)} mỗi khách mỗi chặng.
      </p>
    </article>
  );
}

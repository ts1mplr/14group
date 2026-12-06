import { dayOffsetLabel, getAirport } from '../services/searchService.js';
import { formatDate, formatDuration } from '../utils/format.js';

/** Tóm tắt một chặng bay (dùng trong Tóm tắt đơn, trang thanh toán, hoàn tất). */
export default function SegmentSummary({ segment, compact = false }) {
  const from = getAirport(segment.origin);
  const to = getAirport(segment.destination);
  const label = segment.direction === 'INBOUND' ? 'Chiều về' : 'Chiều đi';
  return (
    <div className={`segment-summary${compact ? ' segment-summary--compact' : ''}`}>
      <p className="segment-summary__head">
        <span className="segment-summary__dir">{label}</span>
        <span>{formatDate(segment.date)}</span>
      </p>
      <p className="segment-summary__route">
        <strong>
          {segment.departTime} {segment.origin}
        </strong>
        <span aria-hidden="true"> → </span>
        <span className="visually-hidden"> đến </span>
        <strong>
          {segment.arriveTime} {segment.destination}
        </strong>
        {segment.arriveDayOffset ? <span className="day-offset"> {dayOffsetLabel(segment.arriveDayOffset)}</span> : null}
      </p>
      <p className="segment-summary__meta">
        {segment.airlineName} · {segment.flightNo} · {segment.fareLabel}
        {!compact && (
          <>
            <br />
            {from?.city} → {to?.city} · {formatDuration(segment.durationMin)} · {segment.aircraft}
          </>
        )}
      </p>
      {segment.pnr && (
        <p className="segment-summary__meta">
          Mã đặt chỗ: <strong className="mono">{segment.pnr}</strong>
        </p>
      )}
    </div>
  );
}

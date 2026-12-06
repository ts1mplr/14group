import { passengerLabel } from '../services/bookingService.js';

/** Bảng số vé của từng hành khách trên từng chặng (kèm ghế nếu có). */
export default function TicketTable({ booking }) {
  const ticketOf = (paxId, segIndex) => booking.tickets?.find((t) => t.paxId === paxId && t.segmentIndex === segIndex)?.ticketNo;
  return (
    <div className="table-scroll">
      <table className="table">
        <caption className="visually-hidden">Số vé của từng hành khách trên từng chặng</caption>
        <thead>
          <tr>
            <th scope="col">Hành khách</th>
            {booking.segments.map((s) => (
              <th scope="col" key={s.index}>
                {s.direction === 'INBOUND' ? 'Chiều về' : 'Chiều đi'} · {s.flightNo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {booking.passengers.map((p) => (
            <tr key={p.id}>
              <th scope="row">
                {p.lastName} {p.firstName}
                <span className="muted small"> · {passengerLabel(p)}</span>
              </th>
              {booking.segments.map((s) => (
                <td key={s.index}>
                  <span className="mono">{ticketOf(p.id, s.index) || 'Chưa xuất'}</span>
                  {booking.seats?.[s.index]?.[p.id] && <span className="muted small"> · ghế {booking.seats[s.index][p.id]}</span>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

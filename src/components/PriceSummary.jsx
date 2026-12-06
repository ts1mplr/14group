import { passengerLabel } from '../services/bookingService.js';
import { formatMoney } from '../utils/format.js';
import SampleDataNote from './SampleDataNote.jsx';
import SegmentSummary from './SegmentSummary.jsx';

/**
 * Tóm tắt đơn: chuyến bay, các dòng giá theo QT08, tổng tiền.
 * props: segments, passengers, price ({ lines, totals, total }), title, footer
 */
export default function PriceSummary({ segments, passengers, price, title = 'Tóm tắt đơn', footer, id = 'tom-tat-don' }) {
  if (!segments?.length || !price) return null;
  const counts = passengers.reduce((acc, p) => ({ ...acc, [p.type]: (acc[p.type] || 0) + 1 }), {});
  const paxText = [
    counts.ADT && `${counts.ADT} người lớn`,
    counts.CHD && `${counts.CHD} trẻ em`,
    counts.INF && `${counts.INF} em bé`,
  ]
    .filter(Boolean)
    .join(', ');
  const allFreeSeats = segments.every((s) => s.fareClass === 'BUSINESS');
  const paxById = Object.fromEntries(passengers.map((p) => [p.id, p]));

  return (
    <section className="card price-summary" aria-labelledby={`${id}-title`} id={id}>
      <div className="row-between">
        <h2 id={`${id}-title`} className="price-summary__title">
          {title}
        </h2>
        <SampleDataNote />
      </div>

      <div className="price-summary__segments">
        {segments.map((s) => (
          <SegmentSummary key={s.index} segment={s} compact />
        ))}
      </div>

      <p className="small muted mb-0">
        {paxText} · {segments.length} chặng
      </p>

      <dl className="price-lines">
        <div>
          <dt>Giá vé</dt>
          <dd>{formatMoney(price.totals.fare)}</dd>
        </div>
        <div>
          <dt>Thuế phí</dt>
          <dd>{formatMoney(price.totals.tax)}</dd>
        </div>
        <div>
          <dt>Giá ghế</dt>
          <dd>{allFreeSeats ? 'Miễn phí' : formatMoney(price.totals.seat)}</dd>
        </div>
        <div>
          <dt>Phí dịch vụ</dt>
          <dd>{formatMoney(price.totals.serviceFee)}</dd>
        </div>
        <div className="price-lines__total">
          <dt>Tổng tiền</dt>
          <dd>{formatMoney(price.total)}</dd>
        </div>
      </dl>

      <details className="price-details">
        <summary>Chi tiết theo hành khách</summary>
        <div className="table-scroll">
          <table className="table table--compact">
            <caption className="visually-hidden">Giá theo từng hành khách, từng chặng</caption>
            <thead>
              <tr>
                <th scope="col">Khách · chặng</th>
                <th scope="col" className="num">
                  Vé
                </th>
                <th scope="col" className="num">
                  Thuế phí
                </th>
                <th scope="col" className="num">
                  Ghế
                </th>
                <th scope="col" className="num">
                  Phí DV
                </th>
              </tr>
            </thead>
            <tbody>
              {price.lines.map((l) => (
                <tr key={`${l.segmentIndex}-${l.paxId}`}>
                  <th scope="row">
                    {passengerLabel(paxById[l.paxId] || { id: l.paxId, type: l.paxType })}
                    <span className="muted"> · {segments[l.segmentIndex]?.direction === 'INBOUND' ? 'về' : 'đi'}</span>
                    {l.seatId && <span className="muted"> · {l.seatId}</span>}
                  </th>
                  <td className="num">{l.fare.toLocaleString('vi-VN')}</td>
                  <td className="num">{l.tax.toLocaleString('vi-VN')}</td>
                  <td className="num">
                    {l.seatId && segments[l.segmentIndex]?.fareClass === 'BUSINESS' ? 'Miễn phí' : l.seat.toLocaleString('vi-VN')}
                  </td>
                  <td className="num">{l.serviceFee.toLocaleString('vi-VN')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="small muted mb-0">Tổng = giá vé + thuế phí + giá ghế + phí dịch vụ, tính cho mỗi khách, mỗi chặng. Đơn vị: ₫.</p>
      </details>

      {footer}
    </section>
  );
}

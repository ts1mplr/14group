import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import Alert from '../components/Alert.jsx';
import PriceSummary from '../components/PriceSummary.jsx';
import SeatLegend from '../components/SeatLegend.jsx';
import SeatMap, { seatPriceText } from '../components/SeatMap.jsx';
import Spinner from '../components/Spinner.jsx';
import Tabs from '../components/Tabs.jsx';
import BookingLayout from '../components/layout/BookingLayout.jsx';
import { useBookingFlow } from '../context/BookingFlowContext.jsx';
import {
  BOOKING_STATUS,
  ERROR_CODES,
  getBooking,
  isAppError,
  passengerLabel,
  placeHold,
  saveDraft,
  validatePassengers,
} from '../services/bookingService.js';
import { chooseSeat, getSeatLegend, getSeatMap, nextPassengerWithoutSeat, removeSeat, SEAT_LAYOUT } from '../services/seatService.js';
import { criteriaToQuery } from '../services/searchService.js';

const TYPE_LABEL = Object.fromEntries(SEAT_LAYOUT.seatTypes.map((t) => [t.type, t.label]));

export default function SeatPage() {
  const navigate = useNavigate();
  const { flow, segments, price, isRoundTrip, flightsComplete, setSegmentSeats, clearSeats, setBookingId } = useBookingFlow();
  const seated = useMemo(() => flow.passengers.filter((p) => p.type !== 'INF'), [flow.passengers]);
  const infants = flow.passengers.filter((p) => p.type === 'INF');
  const paxNumbers = useMemo(() => Object.fromEntries(seated.map((p, i) => [p.id, i + 1])), [seated]);

  const [segIdx, setSegIdx] = useState(0);
  const [currentPaxId, setCurrentPaxId] = useState(() => {
    const first = seated.find((p) => !flow.seats?.[0]?.[p.id]);
    return (first || seated[0])?.id;
  });
  const [maps, setMaps] = useState({}); // segIdx → { status, seats, error }
  const [reload, setReload] = useState(0);
  const [message, setMessage] = useState(null); // { tone, text }
  const [inspect, setInspect] = useState(null);
  const [busy, setBusy] = useState(false);

  const segment = segments[segIdx];

  useEffect(() => {
    if (!segment) return undefined;
    let alive = true;
    setMaps((m) => ({ ...m, [segIdx]: { status: 'loading', seats: m[segIdx]?.seats || [] } }));
    getSeatMap(segment)
      .then((res) => alive && setMaps((m) => ({ ...m, [segIdx]: { status: 'done', seats: res.seats } })))
      .catch((error) => alive && setMaps((m) => ({ ...m, [segIdx]: { status: 'error', seats: [], error } })));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [segIdx, segment?.flightNo, segment?.date, reload]);

  // Bảo vệ luồng: phải chọn chuyến và nhập hành khách hợp lệ trước.
  if (!flow.criteria) return <Navigate to="/" replace />;
  if (!flightsComplete) return <Navigate to={`/ket-qua?${criteriaToQuery(flow.criteria)}`} replace />;
  const trip = { departDate: flow.criteria.departDate, returnDate: isRoundTrip ? flow.criteria.returnDate : '' };
  if (!validatePassengers(flow.passengers, flow.contact, trip).valid) return <Navigate to="/hanh-khach" replace />;

  const existing = flow.bookingId ? getBooking(flow.bookingId) : null;
  if (existing?.status === BOOKING_STATUS.ON_HOLD) {
    return (
      <BookingLayout step={3} title="Chọn ghế">
        <Alert tone="info" title="Đơn đã được giữ chỗ">
          <p>Đơn {existing.id} đang giữ chỗ. Hãy hoàn tất thanh toán trước khi hết thời gian giữ chỗ.</p>
          <Link className="btn btn-primary" to={`/thanh-toan?don=${existing.id}`}>
            Tới trang thanh toán
          </Link>
        </Alert>
      </BookingLayout>
    );
  }

  const assignments = flow.seats?.[segIdx] || {};
  const mapState = maps[segIdx] || { status: 'loading', seats: [] };
  const freeSeat = segment.fareClass === 'BUSINESS';
  const legend = getSeatLegend(segment.fareClass);
  const currentPax = seated.find((p) => p.id === currentPaxId) || seated[0];

  function switchSegment(id) {
    const idx = Number(id);
    setSegIdx(idx);
    setInspect(null);
    setMessage(null);
    const first = seated.find((p) => !flow.seats?.[idx]?.[p.id]);
    setCurrentPaxId((first || seated[0]).id);
  }

  function onSelect(seat) {
    // Bấm lại ghế của chính hành khách đang chọn: bỏ chọn.
    if (assignments[currentPax.id] === seat.id) {
      setSegmentSeats(segIdx, removeSeat(assignments, currentPax.id));
      setMessage({ tone: 'info', text: `Đã bỏ ghế ${seat.id} của ${passengerLabel(currentPax)}.` });
      return;
    }
    const r = chooseSeat({ pax: currentPax, seatId: seat.id, assignments, seats: mapState.seats });
    if (!r.ok) {
      setMessage({ tone: 'error', text: r.message });
      return;
    }
    setSegmentSeats(segIdx, r.assignments);
    const next = nextPassengerWithoutSeat(seated, r.assignments, currentPax.id);
    const priceText = seatPriceText(seat, freeSeat);
    if (next) {
      setCurrentPaxId(next.id);
      setMessage({ tone: 'ok', text: `Đã chọn ghế ${seat.id} (${priceText}) cho ${passengerLabel(currentPax)}. Tiếp theo: ${passengerLabel(next)}.` });
    } else {
      const otherIdx = segments.findIndex((s) => s.index !== segIdx && seated.some((p) => !flow.seats?.[s.index]?.[p.id]));
      setMessage({
        tone: 'ok',
        text: `Đã chọn ghế ${seat.id} (${priceText}) cho ${passengerLabel(currentPax)}. Đã đủ ghế cho chặng này${otherIdx >= 0 ? '. Hãy chuyển sang chiều về để chọn tiếp.' : '.'}`,
      });
    }
  }

  async function hold(skip) {
    setBusy(true);
    setMessage(null);
    const seats = skip ? {} : flow.seats;
    if (skip) clearSeats();
    try {
      const draft = saveDraft({ bookingId: flow.bookingId, criteria: flow.criteria, segments, passengers: flow.passengers, contact: flow.contact, seats });
      setBookingId(draft.id);
      await placeHold(draft.id);
      navigate(`/thanh-toan?don=${draft.id}`);
    } catch (err) {
      setBusy(false);
      if (isAppError(err, ERROR_CODES.SEAT_TAKEN)) {
        // TC07: ghế vừa bị người khác giữ → bỏ ghế đó, tải lại sơ đồ, yêu cầu chọn lại.
        const { segmentIndex, seatId, paxId } = err.details;
        if (paxId) setSegmentSeats(segmentIndex, removeSeat(flow.seats?.[segmentIndex] || {}, paxId));
        setSegIdx(segmentIndex);
        if (paxId) setCurrentPaxId(paxId);
        setReload((n) => n + 1);
        const pax = flow.passengers.find((p) => p.id === paxId);
        setMessage({
          tone: 'error',
          text: `Ghế ${seatId} vừa có người khác giữ. Sơ đồ ghế đã được tải lại, vui lòng chọn lại ghế${pax ? ` cho ${passengerLabel(pax)}` : ''}.`,
        });
      } else {
        setMessage({ tone: 'error', text: err.message || 'Không giữ được chỗ. Vui lòng thử lại.' });
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  const missingCount = segments.reduce((n, s) => n + seated.filter((p) => !flow.seats?.[s.index]?.[p.id]).length, 0);

  const paxTabs = seated.map((p) => ({
    id: p.id,
    label: `${passengerLabel(p)} · ${assignments[p.id] || 'chưa chọn'}`,
  }));

  const seatPanel = () => (
    <div className="seat-layout">
      <div className="seat-layout__map card">
        <p className="seat-inspect" aria-live="polite">
          {inspect ? (
            <>
              Ghế&nbsp;<strong>{inspect.id}</strong>&nbsp;·&nbsp;{TYPE_LABEL[inspect.type]}&nbsp;·&nbsp;<strong>{seatPriceText(inspect, freeSeat)}</strong>
            </>
          ) : (
            <span className="muted">Rê chuột hoặc chạm vào ghế để xem giá.</span>
          )}
        </p>
        {mapState.status === 'error' ? (
          <Alert tone="error" title="Không tải được sơ đồ ghế">
            <button type="button" className="btn btn-secondary" onClick={() => setReload((n) => n + 1)}>
              Tải lại
            </button>
          </Alert>
        ) : mapState.status === 'loading' && !mapState.seats.length ? (
          <Spinner label="Đang tải sơ đồ ghế…" />
        ) : (
          <div className={mapState.status === 'loading' ? 'is-reloading' : undefined}>
            {mapState.status === 'loading' && <Spinner inline label="Đang tải lại sơ đồ ghế…" />}
            <SeatMap
              key={`${segIdx}-${reload}`}
              seats={mapState.seats}
              assignments={assignments}
              paxNumbers={paxNumbers}
              currentPaxId={currentPax.id}
              freeSeat={freeSeat}
              onSelect={onSelect}
              onInspect={setInspect}
            />
          </div>
        )}
      </div>
      <div className="seat-layout__side">
        <SeatLegend legend={legend} />
      </div>
    </div>
  );

  const segmentPanel = () => (
    <div className="stack">
      <Tabs tabs={paxTabs} activeId={currentPax.id} onChange={setCurrentPaxId} renderPanel={seatPanel} label="Chọn hành khách" variant="pill" />
    </div>
  );

  const segTabs = segments.map((s) => ({
    id: String(s.index),
    label: `${s.direction === 'INBOUND' ? 'Chiều về' : 'Chiều đi'}: ${s.origin} → ${s.destination} · ${s.flightNo}`,
  }));

  return (
    <BookingLayout
      step={3}
      title="Chọn ghế"
      total={price?.total}
      aside={<PriceSummary segments={segments} passengers={flow.passengers} price={price} />}
    >
      <div className="stack">
        <p className="muted mb-0">
          Đang chọn ghế cho <strong>{passengerLabel(currentPax)}</strong>
          {freeSeat ? ' – hạng Thương gia được chọn ghế miễn phí.' : '.'} Chọn xong một người, hệ thống tự chuyển sang người kế tiếp.
        </p>
        {infants.length > 0 && (
          <Alert tone="info">
            {infants.map((i) => `${passengerLabel(i)} ngồi cùng ${passengerLabel(flow.passengers.find((p) => p.id === i.infantOf))}`).join('; ')}, không chọn ghế
            riêng (QT03).
          </Alert>
        )}
        <div aria-live="assertive" className="live-slot">
          {message && <Alert tone={message.tone} role={message.tone === 'error' ? 'alert' : 'status'}>{message.text}</Alert>}
        </div>

        {isRoundTrip ? (
          <Tabs tabs={segTabs} activeId={String(segIdx)} onChange={switchSegment} renderPanel={segmentPanel} label="Chọn chặng" />
        ) : (
          segmentPanel()
        )}

        <div className="form-actions">
          <Link to="/hanh-khach" className="btn btn-ghost">
            Quay lại
          </Link>
          <div className="row">
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => hold(true)}>
              Bỏ qua chọn ghế
            </button>
            <button type="button" className="btn btn-primary btn-lg" disabled={busy} onClick={() => hold(false)}>
              {busy ? 'Đang giữ chỗ…' : 'Giữ chỗ và thanh toán'}
            </button>
          </div>
        </div>
        {missingCount > 0 && !busy && (
          <p className="small muted mb-0 text-right">Còn {missingCount} lượt khách chưa có ghế. Bạn vẫn có thể giữ chỗ, hãng sẽ xếp ghế khi làm thủ tục.</p>
        )}
      </div>
    </BookingLayout>
  );
}

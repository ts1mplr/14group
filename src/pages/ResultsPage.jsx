import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Alert from '../components/Alert.jsx';
import FlightCard from '../components/FlightCard.jsx';
import SampleDataNote from '../components/SampleDataNote.jsx';
import Spinner from '../components/Spinner.jsx';
import Stepper from '../components/Stepper.jsx';
import Tabs from '../components/Tabs.jsx';
import SearchForm from '../components/home/SearchForm.jsx';
import { useBookingFlow } from '../context/BookingFlowContext.jsx';
import {
  filterFlights,
  getAirlines,
  getAirport,
  queryToCriteria,
  search,
  sortFlights,
  validateCriteria,
} from '../services/searchService.js';
import { formatDate, formatMoney } from '../utils/format.js';

function paxText(c) {
  return [c.adults && `${c.adults} người lớn`, c.children && `${c.children} trẻ em`, c.infants && `${c.infants} em bé`]
    .filter(Boolean)
    .join(', ');
}

const toMin = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

export default function ResultsPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const criteria = useMemo(() => queryToCriteria(location.search), [location.search]);
  const criteriaKey = JSON.stringify(criteria);
  const errors = useMemo(() => validateCriteria(criteria), [criteria]);
  const valid = Object.keys(errors).length === 0;
  const { flow, startSearch, selectFare, flightsComplete } = useBookingFlow();
  const isRound = criteria.tripType === 'ROUND_TRIP';

  const [result, setResult] = useState({ status: 'idle', data: null, error: null });
  const [reload, setReload] = useState(0);
  const [leg, setLeg] = useState('OUTBOUND');
  const [sort, setSort] = useState('price');
  const [airlineFilter, setAirlineFilter] = useState([]);
  const [editing, setEditing] = useState(false);
  const listTop = useRef(null);

  // Ghi tiêu chí vào luồng đặt vé (giữ lựa chọn cũ nếu tiêu chí không đổi).
  useEffect(() => {
    if (valid) startSearch(criteria);
    setEditing(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [criteriaKey, valid]);

  useEffect(() => {
    if (!valid) return undefined;
    let alive = true;
    setResult({ status: 'loading', data: null, error: null });
    search(criteria)
      .then((data) => alive && setResult({ status: 'done', data, error: null }))
      .catch((error) => alive && setResult({ status: 'error', data: null, error }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [criteriaKey, valid, reload]);

  // Chỉ dùng lựa chọn trong luồng nếu nó thuộc đúng tiêu chí đang xem.
  const selection = flow.criteria && JSON.stringify(flow.criteria) === criteriaKey ? flow : { outbound: null, inbound: null };

  const from = getAirport(criteria.origin);
  const to = getAirport(criteria.destination);

  if (!valid) {
    return (
      <div className="container page">
        <Stepper current={1} />
        <Alert tone="error" title="Tiêu chí tìm kiếm chưa hợp lệ">
          <ul className="mb-0">
            {Object.values(errors).map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </Alert>
        <p className="mt-16">
          <Link to="/" className="btn btn-primary">
            Về Trang chủ để tìm lại
          </Link>
        </p>
      </div>
    );
  }

  function choose(direction, flight, fareClass) {
    selectFare(direction, flight, fareClass);
    if (direction === 'OUTBOUND' && isRound) {
      setLeg('INBOUND');
      requestAnimationFrame(() => listTop.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
  }

  function legData(direction) {
    return direction === 'INBOUND' ? result.data?.inbound : result.data?.outbound;
  }

  /** Chuyến về cùng ngày phải cất cánh sau giờ đến của chuyến đi ít nhất 60 phút. */
  function inboundBlockReason(flight) {
    const out = selection.outbound?.flight;
    if (!out || criteria.returnDate !== criteria.departDate) return null;
    if (out.arriveDayOffset > 0 || toMin(flight.departTime) < toMin(out.arriveTime) + 60) {
      return 'Cất cánh trước khi chuyến đi hạ cánh';
    }
    return null;
  }

  function renderLeg(direction) {
    const data = legData(direction);
    if (result.status === 'loading') return <Spinner label="Đang tìm chuyến của 4 hãng…" />;
    if (result.status === 'error') {
      return (
        <Alert tone="error" title="Không tìm được chuyến bay">
          <p>{result.error?.message || 'Có lỗi khi tìm chuyến.'}</p>
          <button type="button" className="btn btn-secondary" onClick={() => setReload((n) => n + 1)}>
            Thử lại
          </button>
        </Alert>
      );
    }
    if (!data) return null;
    const flights = sortFlights(filterFlights(data.flights, airlineFilter), sort);
    const counts = data.flights.reduce((acc, f) => ({ ...acc, [f.airlineCode]: (acc[f.airlineCode] || 0) + 1 }), {});
    const failed = Object.fromEntries(data.failures.map((f) => [f.airlineCode, f]));
    const chosen = direction === 'INBOUND' ? selection.inbound : selection.outbound;

    return (
      <div className="results">
        {data.failures.length > 0 && (
          <Alert tone="warn" title="Một số hãng chưa phản hồi">
            <ul className="mb-0">
              {data.failures.map((f) => (
                <li key={f.airlineCode}>{f.message} Kết quả dưới đây chưa gồm chuyến của hãng này.</li>
              ))}
            </ul>
            <button type="button" className="btn btn-ghost mt-8" onClick={() => setReload((n) => n + 1)}>
              Tìm lại
            </button>
          </Alert>
        )}

        <div className="results__toolbar">
          <div className="filter-chips" role="group" aria-label="Lọc theo hãng">
            <button type="button" className="chip-btn" aria-pressed={airlineFilter.length === 0} onClick={() => setAirlineFilter([])}>
              Tất cả hãng
            </button>
            {getAirlines().map((a) => {
              const on = airlineFilter.includes(a.code);
              const count = counts[a.code] || 0;
              return (
                <button
                  key={a.code}
                  type="button"
                  className="chip-btn"
                  aria-pressed={on}
                  disabled={!count && !on}
                  onClick={() => setAirlineFilter((prev) => (on ? prev.filter((c) => c !== a.code) : [...prev, a.code]))}
                >
                  {a.name}
                  <span className="chip-btn__count">{failed[a.code] ? 'không phản hồi' : count}</span>
                </button>
              );
            })}
          </div>
          <div className="field field--inline">
            <label className="label" htmlFor={`sort-${direction}`}>
              Sắp xếp
            </label>
            <select id={`sort-${direction}`} className="select" value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="price">Giá thấp nhất</option>
              <option value="time">Giờ bay sớm nhất</option>
            </select>
          </div>
        </div>

        <p className="results__count" role="status">
          {flights.length} chuyến · {formatDate(direction === 'INBOUND' ? criteria.returnDate : criteria.departDate)}
        </p>

        {flights.length === 0 ? (
          <div className="card empty-state">
            <h3>Không có chuyến phù hợp</h3>
            {airlineFilter.length ? (
              <>
                <p className="muted">Không có chuyến nào của hãng đã chọn. Hãy bỏ bộ lọc để xem các hãng khác.</p>
                <button type="button" className="btn btn-secondary" onClick={() => setAirlineFilter([])}>
                  Bỏ lọc hãng
                </button>
              </>
            ) : (
              <>
                <p className="muted">Chưa có hãng nào khai thác chuyến phù hợp trong ngày này. Hãy thử ngày khác.</p>
                <button type="button" className="btn btn-secondary" onClick={() => setEditing(true)}>
                  Đổi ngày bay
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="flight-list">
            {flights.map((f) => (
              <FlightCard
                key={f.id}
                flight={f}
                selectedFareClass={chosen?.flight.id === f.id ? chosen.fareClass : null}
                disabledReason={direction === 'INBOUND' ? inboundBlockReason(f) : null}
                onSelectFare={(fc) => choose(direction, f, fc)}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  const legTabs = [
    {
      id: 'OUTBOUND',
      label: `1. Chuyến đi · ${criteria.origin} → ${criteria.destination}${selection.outbound ? ' · đã chọn' : ''}`,
    },
    {
      id: 'INBOUND',
      label: `2. Chuyến về · ${criteria.destination} → ${criteria.origin}${selection.inbound ? ' · đã chọn' : ''}`,
    },
  ];

  const complete = selection === flow && flightsComplete;
  const chosenList = [selection.outbound && { dir: 'Chiều đi', ...selection.outbound }, selection.inbound && { dir: 'Chiều về', ...selection.inbound }].filter(Boolean);

  return (
    <div className="container page results-page">
      <Stepper current={1} />

      <header className="results-head">
        <div>
          <h1 className="results-head__title">
            {from?.city} ({criteria.origin}) → {to?.city} ({criteria.destination})
          </h1>
          <p className="muted mb-0">
            {isRound ? 'Khứ hồi' : 'Một chiều'} · {formatDate(criteria.departDate)}
            {isRound && ` – ${formatDate(criteria.returnDate)}`} · {paxText(criteria)}
          </p>
        </div>
        <div className="row">
          <SampleDataNote />
          <button type="button" className="btn btn-ghost" aria-expanded={editing} aria-controls="edit-search" onClick={() => setEditing((v) => !v)}>
            {editing ? 'Đóng' : 'Sửa tìm kiếm'}
          </button>
        </div>
      </header>

      {editing && (
        <div id="edit-search" className="card mb-24">
          <SearchForm initial={criteria} />
        </div>
      )}

      <div ref={listTop} className="scroll-anchor" />
      {isRound ? (
        <Tabs tabs={legTabs} activeId={leg} onChange={setLeg} renderPanel={renderLeg} label="Chọn chặng" variant="pill" />
      ) : (
        renderLeg('OUTBOUND')
      )}

      {chosenList.length > 0 && (
        <div className="selection-bar" role="region" aria-label="Chuyến đã chọn">
          <div className="container selection-bar__inner">
            <ul className="selection-bar__list">
              {chosenList.map((c) => (
                <li key={c.dir}>
                  <span className="muted">{c.dir}:</span> <strong>{c.flight.flightNo}</strong> {c.flight.departTime}–{c.flight.arriveTime} ·{' '}
                  {c.flight.fares.find((f) => f.fareClass === c.fareClass)?.label} ·{' '}
                  {formatMoney(c.flight.fares.find((f) => f.fareClass === c.fareClass)?.adultFare)}
                </li>
              ))}
            </ul>
            {complete ? (
              <button type="button" className="btn btn-primary btn-lg" onClick={() => navigate('/hanh-khach')}>
                Tiếp tục: Hành khách
              </button>
            ) : (
              <button type="button" className="btn btn-secondary" onClick={() => setLeg('INBOUND')}>
                Chọn chuyến về để tiếp tục
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

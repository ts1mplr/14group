import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Counter from '../Counter.jsx';
import { IconSearch } from '../icons/Icons.jsx';
import {
  PAX_LIMITS,
  TRIP_TYPES,
  criteriaToQuery,
  getDestinations,
  getOrigins,
  validateCriteria,
} from '../../services/searchService.js';
import { addDaysISO, todayISO } from '../../utils/date.js';
import { formatDate } from '../../utils/format.js';

function defaultCriteria() {
  const depart = addDaysISO(todayISO(), 14);
  return {
    tripType: TRIP_TYPES.ONE_WAY,
    origin: 'HAN',
    destination: 'NRT',
    departDate: depart,
    returnDate: addDaysISO(depart, 7),
    adults: 1,
    children: 0,
    infants: 0,
  };
}

export default function SearchForm({ initial }) {
  const navigate = useNavigate();
  const [c, setC] = useState(() => ({ ...defaultCriteria(), ...initial }));
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const origins = useMemo(getOrigins, []);
  const destinations = useMemo(getDestinations, []);
  const today = todayISO();
  const isRound = c.tripType === TRIP_TYPES.ROUND_TRIP;

  function update(patch) {
    setC((prev) => {
      const next = { ...prev, ...patch };
      // QT03: em bé không vượt quá số người lớn.
      if (next.infants > next.adults) next.infants = next.adults;
      if (next.returnDate && next.departDate && next.returnDate < next.departDate) next.returnDate = next.departDate;
      if (submitted) setErrors(validateCriteria(next));
      return next;
    });
  }

  function onSubmit(e) {
    e.preventDefault();
    setSubmitted(true);
    const errs = validateCriteria(c);
    setErrors(errs);
    if (Object.keys(errs).length) {
      const first = Object.keys(errs)[0];
      document.getElementById(`sf-${first}`)?.focus();
      return;
    }
    navigate(`/ket-qua?${criteriaToQuery(c)}`);
  }

  const err = (k) => errors[k];
  const describe = (k) => (errors[k] ? `sf-${k}-err` : undefined);

  return (
    <form className="search-form" onSubmit={onSubmit} noValidate aria-label="Tìm chuyến bay">
      <div className="search-form__top">
        <fieldset className="segmented" style={{ padding: 0, margin: 0 }}>
          <legend className="visually-hidden">Loại hành trình</legend>
          <label>
            <input
              type="radio"
              name="tripType"
              value={TRIP_TYPES.ONE_WAY}
              checked={!isRound}
              onChange={() => update({ tripType: TRIP_TYPES.ONE_WAY })}
            />
            Một chiều
          </label>
          <label>
            <input
              type="radio"
              name="tripType"
              value={TRIP_TYPES.ROUND_TRIP}
              checked={isRound}
              onChange={() => update({ tripType: TRIP_TYPES.ROUND_TRIP })}
            />
            Khứ hồi
          </label>
        </fieldset>
      </div>

      <div className="search-form__grid">
        <div className="field">
          <label className="label" htmlFor="sf-origin">
            Điểm đi
          </label>
          <select
            id="sf-origin"
            className="select"
            value={c.origin}
            aria-invalid={!!err('origin')}
            aria-describedby={describe('origin')}
            onChange={(e) => update({ origin: e.target.value })}
          >
            {origins.map((a) => (
              <option key={a.code} value={a.code}>
                {a.city} ({a.code})
              </option>
            ))}
          </select>
          {err('origin') && <span className="error-text" id="sf-origin-err">{err('origin')}</span>}
        </div>

        <div className="field">
          <label className="label" htmlFor="sf-destination">
            Điểm đến
          </label>
          <select
            id="sf-destination"
            className="select"
            value={c.destination}
            aria-invalid={!!err('destination')}
            aria-describedby={describe('destination')}
            onChange={(e) => update({ destination: e.target.value })}
          >
            {destinations.map((a) => (
              <option key={a.code} value={a.code}>
                {a.city} ({a.code})
              </option>
            ))}
          </select>
          {err('destination') && <span className="error-text" id="sf-destination-err">{err('destination')}</span>}
        </div>

        <div className="field">
          <label className="label" htmlFor="sf-departDate">
            Ngày đi
          </label>
          <input
            id="sf-departDate"
            type="date"
            className="input"
            min={today}
            value={c.departDate}
            aria-invalid={!!err('departDate')}
            aria-describedby={describe('departDate')}
            onChange={(e) => update({ departDate: e.target.value })}
          />
          {err('departDate') && <span className="error-text" id="sf-departDate-err">{err('departDate')}</span>}
          {c.departDate && !err('departDate') && <span className="hint">{formatDate(c.departDate)}</span>}
        </div>

        {isRound && (
          <div className="field">
            <label className="label" htmlFor="sf-returnDate">
              Ngày về
            </label>
            <input
              id="sf-returnDate"
              type="date"
              className="input"
              min={c.departDate || today}
              value={c.returnDate}
              aria-invalid={!!err('returnDate')}
              aria-describedby={describe('returnDate')}
              onChange={(e) => update({ returnDate: e.target.value })}
            />
            {err('returnDate') && <span className="error-text" id="sf-returnDate-err">{err('returnDate')}</span>}
            {c.returnDate && !err('returnDate') && <span className="hint">{formatDate(c.returnDate)}</span>}
          </div>
        )}
      </div>

      <div className="search-form__pax">
        <Counter
          id="sf-adults"
          label="Người lớn"
          hint="Từ 12 tuổi"
          value={c.adults}
          min={PAX_LIMITS.ADT.min}
          max={PAX_LIMITS.ADT.max}
          error={err('adults')}
          onChange={(v) => update({ adults: v })}
        />
        <Counter
          id="sf-children"
          label="Trẻ em"
          hint="Từ 2 đến 11 tuổi"
          value={c.children}
          min={PAX_LIMITS.CHD.min}
          max={PAX_LIMITS.CHD.max}
          error={err('children')}
          onChange={(v) => update({ children: v })}
        />
        <Counter
          id="sf-infants"
          label="Em bé"
          hint="Dưới 2 tuổi, ngồi cùng người lớn"
          value={c.infants}
          min={0}
          max={c.adults}
          error={err('infants')}
          onChange={(v) => update({ infants: v })}
        />
      </div>

      <div className="search-form__actions">
        <button type="submit" className="btn btn-primary btn-lg">
          <IconSearch />
          Tìm chuyến bay
        </button>
      </div>
    </form>
  );
}

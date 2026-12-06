import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import Alert from '../components/Alert.jsx';
import PriceSummary from '../components/PriceSummary.jsx';
import BookingLayout from '../components/layout/BookingLayout.jsx';
import { useBookingFlow } from '../context/BookingFlowContext.jsx';
import {
  getNationalities,
  normalizePassportNo,
  passengerLabel,
  passportMinExpiry,
  samplePassengerData,
  toPassportName,
  validatePassengers,
} from '../services/bookingService.js';
import { criteriaToQuery } from '../services/searchService.js';
import { formatDate } from '../utils/format.js';

const FIELD_LABELS = {
  lastName: 'Họ',
  firstName: 'Tên đệm và tên',
  gender: 'Giới tính',
  dob: 'Ngày sinh',
  nationality: 'Quốc tịch',
  passportNo: 'Số hộ chiếu',
  passportExpiry: 'Ngày hết hạn hộ chiếu',
  email: 'Email',
  phone: 'Số điện thoại',
};

const AGE_HINT = { ADT: 'Từ 12 tuổi trở lên', CHD: 'Từ 2 đến 11 tuổi vào ngày bay', INF: 'Dưới 2 tuổi vào ngày bay' };

export default function PassengersPage() {
  const navigate = useNavigate();
  const { flow, segments, price, isRoundTrip, flightsComplete, setPassengers } = useBookingFlow();
  const [list, setList] = useState(flow.passengers);
  const [contact, setContact] = useState(flow.contact);
  const [errors, setErrors] = useState(null);
  const summaryRef = useRef(null);
  const nationalities = useMemo(getNationalities, []);

  const trip = useMemo(
    () => ({ departDate: flow.criteria?.departDate, returnDate: isRoundTrip ? flow.criteria?.returnDate : '' }),
    [flow.criteria, isRoundTrip],
  );

  useEffect(() => {
    if (errors) setErrors(validatePassengers(list, contact, trip));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, contact]);

  if (!flow.criteria) return <Navigate to="/" replace />;
  if (!flightsComplete) return <Navigate to={`/ket-qua?${criteriaToQuery(flow.criteria)}`} replace />;

  const minExpiry = passportMinExpiry(trip);

  function updatePax(id, patch) {
    setList((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  }

  function fillSample() {
    const sample = samplePassengerData(list, trip.departDate);
    setList(sample.passengers);
    setContact(sample.contact);
  }

  function onSubmit(e) {
    e.preventDefault();
    const result = validatePassengers(list, contact, trip);
    setErrors(result);
    if (!result.valid) {
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    setPassengers(list, contact);
    navigate('/chon-ghe');
  }

  const errorItems = errors
    ? [
        ...Object.entries(errors.passengers).flatMap(([paxId, errs]) => {
          const p = list.find((x) => x.id === paxId);
          return Object.entries(errs).map(([field, msg]) => ({ id: `${paxId}-${field}`, text: `${passengerLabel(p)} – ${FIELD_LABELS[field]}: ${msg}` }));
        }),
        ...Object.entries(errors.contact).map(([field, msg]) => ({ id: `contact-${field}`, text: `Liên hệ – ${FIELD_LABELS[field] || ''}: ${msg}` })),
      ]
    : [];

  const fieldErr = (paxId, field) => errors?.passengers?.[paxId]?.[field];

  function input(p, field, props = {}) {
    const id = `${p.id}-${field}`;
    const err = fieldErr(p.id, field);
    return {
      id,
      'aria-invalid': !!err,
      'aria-describedby': [props.hintId, err && `${id}-err`].filter(Boolean).join(' ') || undefined,
    };
  }

  return (
    <BookingLayout
      step={2}
      title="Thông tin hành khách"
      total={price?.total}
      aside={<PriceSummary segments={segments} passengers={list} price={price} />}
    >
      <form onSubmit={onSubmit} noValidate className="stack">
        <div className="row-between">
          <p className="muted mb-0">Nhập đúng như trên hộ chiếu. Họ, tên đệm và tên viết in hoa, không dấu.</p>
          <button type="button" className="btn btn-secondary" onClick={fillSample}>
            Điền dữ liệu mẫu
          </button>
        </div>

        {errorItems.length > 0 && (
          <div ref={summaryRef} tabIndex={-1} className="error-summary">
            <Alert tone="error" title={`Còn ${errorItems.length} thông tin cần sửa`}>
              <ul className="mb-0">
                {errorItems.slice(0, 8).map((it) => (
                  <li key={it.id}>
                    <a href={`#${it.id}`} onClick={(e) => { e.preventDefault(); document.getElementById(it.id)?.focus(); }}>
                      {it.text}
                    </a>
                  </li>
                ))}
                {errorItems.length > 8 && <li>…và {errorItems.length - 8} lỗi khác.</li>}
              </ul>
            </Alert>
          </div>
        )}

        {list.map((p) => (
          <fieldset key={p.id} className="card pax-card">
            <legend className="pax-card__legend">
              <span className="pax-card__title">{passengerLabel(p)}</span>
              <span className="muted small">
                {AGE_HINT[p.type]}
                {p.infantOf && ` · ngồi cùng ${passengerLabel(list.find((x) => x.id === p.infantOf))}`}
              </span>
            </legend>
            <div className="form-grid form-grid-3">
              <div className="field">
                <label className="label" htmlFor={`${p.id}-lastName`}>
                  Họ
                </label>
                <input
                  {...input(p, 'lastName')}
                  className="input input-upper"
                  autoComplete="off"
                  placeholder="NGUYEN"
                  value={p.lastName}
                  onChange={(e) => updatePax(p.id, { lastName: toPassportName(e.target.value) })}
                />
                {fieldErr(p.id, 'lastName') && <span className="error-text" id={`${p.id}-lastName-err`}>{fieldErr(p.id, 'lastName')}</span>}
              </div>
              <div className="field">
                <label className="label" htmlFor={`${p.id}-firstName`}>
                  Tên đệm và tên
                </label>
                <input
                  {...input(p, 'firstName')}
                  className="input input-upper"
                  autoComplete="off"
                  placeholder="VAN AN"
                  value={p.firstName}
                  onChange={(e) => updatePax(p.id, { firstName: toPassportName(e.target.value) })}
                />
                {fieldErr(p.id, 'firstName') && <span className="error-text" id={`${p.id}-firstName-err`}>{fieldErr(p.id, 'firstName')}</span>}
              </div>
              <fieldset className="field field--fieldset">
                <legend className="label">Giới tính</legend>
                <div className="segmented" id={`${p.id}-gender`} tabIndex={-1} aria-invalid={!!fieldErr(p.id, 'gender')}>
                  {[
                    ['M', 'Nam'],
                    ['F', 'Nữ'],
                  ].map(([v, l]) => (
                    <label key={v}>
                      <input type="radio" name={`${p.id}-gender`} value={v} checked={p.gender === v} onChange={() => updatePax(p.id, { gender: v })} />
                      {l}
                    </label>
                  ))}
                </div>
                {fieldErr(p.id, 'gender') && <span className="error-text">{fieldErr(p.id, 'gender')}</span>}
              </fieldset>
              <div className="field">
                <label className="label" htmlFor={`${p.id}-dob`}>
                  Ngày sinh
                </label>
                <input {...input(p, 'dob')} type="date" className="input" max={trip.departDate} value={p.dob} onChange={(e) => updatePax(p.id, { dob: e.target.value })} />
                {p.dob && !fieldErr(p.id, 'dob') && <span className="hint">{formatDate(p.dob)}</span>}
                {fieldErr(p.id, 'dob') && <span className="error-text" id={`${p.id}-dob-err`}>{fieldErr(p.id, 'dob')}</span>}
              </div>
              <div className="field">
                <label className="label" htmlFor={`${p.id}-nationality`}>
                  Quốc tịch
                </label>
                <select {...input(p, 'nationality')} className="select" value={p.nationality} onChange={(e) => updatePax(p.id, { nationality: e.target.value })}>
                  <option value="">Chọn quốc tịch</option>
                  {nationalities.map((n) => (
                    <option key={n.code} value={n.code}>
                      {n.name}
                    </option>
                  ))}
                </select>
                {fieldErr(p.id, 'nationality') && <span className="error-text" id={`${p.id}-nationality-err`}>{fieldErr(p.id, 'nationality')}</span>}
              </div>
              <div className="field">
                <label className="label" htmlFor={`${p.id}-passportNo`}>
                  Số hộ chiếu
                </label>
                <input
                  {...input(p, 'passportNo')}
                  className="input input-upper"
                  autoComplete="off"
                  placeholder="C1234567"
                  value={p.passportNo}
                  onChange={(e) => updatePax(p.id, { passportNo: normalizePassportNo(e.target.value) })}
                />
                {fieldErr(p.id, 'passportNo') && <span className="error-text" id={`${p.id}-passportNo-err`}>{fieldErr(p.id, 'passportNo')}</span>}
              </div>
              <div className="field">
                <label className="label" htmlFor={`${p.id}-passportExpiry`}>
                  Ngày hết hạn hộ chiếu
                </label>
                <input
                  {...input(p, 'passportExpiry', { hintId: `${p.id}-passportExpiry-hint` })}
                  type="date"
                  className="input"
                  value={p.passportExpiry}
                  onChange={(e) => updatePax(p.id, { passportExpiry: e.target.value })}
                />
                <span className="hint" id={`${p.id}-passportExpiry-hint`}>
                  {p.passportExpiry ? `${formatDate(p.passportExpiry)} · ` : ''}Phải từ {formatDate(minExpiry)} trở đi
                </span>
                {fieldErr(p.id, 'passportExpiry') && (
                  <span className="error-text" id={`${p.id}-passportExpiry-err`}>
                    {fieldErr(p.id, 'passportExpiry')}
                  </span>
                )}
              </div>
            </div>
          </fieldset>
        ))}

        <fieldset className="card pax-card">
          <legend className="pax-card__legend">
            <span className="pax-card__title">Thông tin liên hệ</span>
            <span className="muted small">Dùng để nhận vé điện tử và tra cứu đơn</span>
          </legend>
          <div className="form-grid">
            <div className="field">
              <label className="label" htmlFor="contact-email">
                Email
              </label>
              <input
                id="contact-email"
                type="email"
                className="input"
                autoComplete="email"
                value={contact.email}
                aria-invalid={!!errors?.contact?.email}
                aria-describedby={errors?.contact?.email ? 'contact-email-err' : undefined}
                onChange={(e) => setContact((c) => ({ ...c, email: e.target.value }))}
              />
              {errors?.contact?.email && <span className="error-text" id="contact-email-err">{errors.contact.email}</span>}
            </div>
            <div className="field">
              <label className="label" htmlFor="contact-phone">
                Số điện thoại
              </label>
              <input
                id="contact-phone"
                type="tel"
                className="input"
                autoComplete="tel"
                inputMode="tel"
                value={contact.phone}
                aria-invalid={!!errors?.contact?.phone}
                aria-describedby={errors?.contact?.phone ? 'contact-phone-err' : undefined}
                onChange={(e) => setContact((c) => ({ ...c, phone: e.target.value }))}
              />
              {errors?.contact?.phone && <span className="error-text" id="contact-phone-err">{errors.contact.phone}</span>}
            </div>
          </div>
        </fieldset>

        <div className="form-actions">
          <Link to={`/ket-qua?${criteriaToQuery(flow.criteria)}`} className="btn btn-ghost">
            Quay lại chọn chuyến
          </Link>
          <button type="submit" className="btn btn-primary btn-lg">
            Tiếp tục: Chọn ghế
          </button>
        </div>
      </form>
    </BookingLayout>
  );
}

import { useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import AdminPageHead from '../../components/admin/AdminPageHead.jsx';
import BookingDrawer from '../../components/admin/BookingDrawer.jsx';
import { IconSearch } from '../../components/icons/Icons.jsx';
import SampleDataNote from '../../components/SampleDataNote.jsx';
import StatusChip from '../../components/StatusChip.jsx';
import Tabs from '../../components/Tabs.jsx';
import { useAdminData } from '../../context/useAdmin.js';
import {
  BOOKING_STATUS,
  BOOKING_STATUS_LABELS,
  getBookingDetail,
  getBookings,
  getStats,
  paxFullName,
} from '../../services/adminService.js';
import { formatDate, formatDateTime, formatMoney } from '../../utils/format.js';

const S = BOOKING_STATUS;
const FILTERS = ['ALL', S.NEEDS_ACTION, S.CANCEL_REQUESTED, S.ON_HOLD, S.PAID, S.TICKETED, S.EXPIRED, S.CANCELLED, S.DRAFT];
const FILTER_LABEL = (id) => (id === 'ALL' ? 'Tất cả' : BOOKING_STATUS_LABELS[id]);

const STAT_CARDS = [
  { id: 'ALL', label: 'Tổng số đơn' },
  { id: S.NEEDS_ACTION, label: 'Cần xử lý', urgent: true },
  { id: S.CANCEL_REQUESTED, label: 'Yêu cầu hủy', urgent: true },
  { id: S.ON_HOLD, label: 'Đang giữ chỗ' },
  { id: S.TICKETED, label: 'Đã xuất vé' },
];

const URGENT = new Set([S.NEEDS_ACTION, S.CANCEL_REQUESTED]);

function routeOf(b) {
  const out = b.segments[0];
  const isRound = b.segments.some((s) => s.direction === 'INBOUND');
  return { text: `${out.origin} → ${out.destination}`, isRound };
}

/** Đơn đặt vé: thống kê, lọc theo trạng thái, tìm kiếm, bảng đơn và khung chi tiết. */
export default function BookingsPage() {
  const [params, setParams] = useSearchParams();
  const filter = FILTERS.includes(params.get('loc')) ? params.get('loc') : 'ALL';
  const query = params.get('q') || '';
  const selectedId = params.get('don');
  const lastTrigger = useRef(null);

  const stats = useAdminData(getStats);
  const rows = useAdminData(() => getBookings({ status: filter, query }));
  const selected = useAdminData(() => getBookingDetail(selectedId));

  function setParam(key, value) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );
  }

  function openBooking(id, el) {
    lastTrigger.current = el;
    setParam('don', id);
  }

  function closeBooking() {
    setParam('don', '');
    // Trả focus về nút đã mở khung; nếu hàng đó không còn trong bảng (đơn đổi trạng thái) thì về bảng.
    requestAnimationFrame(() => {
      const el = lastTrigger.current;
      if (el?.isConnected) el.focus();
      else document.querySelector('.admin-filter [role=tabpanel]')?.focus();
    });
  }

  const table = () => (
    <>
      <p className="visually-hidden" aria-live="polite">
        {rows.length} đơn
      </p>
      {rows.length === 0 ? (
        <div className="empty-state">
          <p className="mb-0">
            Không có đơn {filter === 'ALL' ? '' : `“${FILTER_LABEL(filter)}” `}
            {query ? `khớp với “${query}”` : 'nào'}.
          </p>
        </div>
      ) : (
        <div className="table-scroll admin-table-wrap">
          <table className="table admin-table">
            <caption className="visually-hidden">Danh sách đơn đặt vé – {FILTER_LABEL(filter)}</caption>
            <thead>
              <tr>
                <th scope="col">Mã đơn</th>
                <th scope="col">Đặt lúc</th>
                <th scope="col">Hành trình</th>
                <th scope="col">Hành khách</th>
                <th scope="col" className="num">
                  Tổng tiền
                </th>
                <th scope="col" className="wide-only">
                  Trạng thái
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((b) => (
                <tr
                  key={b.id}
                  className={`${URGENT.has(b.status) ? 'is-urgent' : ''}${b.id === selectedId ? ' is-selected' : ''}`}
                  onClick={(e) => openBooking(b.id, e.currentTarget.querySelector('button'))}
                >
                  <th scope="row">
                    <button
                      type="button"
                      className="link-btn mono"
                      onClick={(e) => {
                        e.stopPropagation();
                        openBooking(b.id, e.currentTarget);
                      }}
                    >
                      {b.id}
                    </button>
                    <span className="only-narrow">
                      <StatusChip status={b.status} />
                    </span>
                  </th>
                  <td className="nowrap">
                    {formatDate(b.createdAt)}
                    <span className="cell-sub">{formatDateTime(b.createdAt).split(' ')[1]}</span>
                  </td>
                  <td className="nowrap">
                    <strong>{routeOf(b).text}</strong>
                    <span className="cell-sub">
                      {b.segments[0].flightNo} · {formatDate(b.segments[0].date)}
                      {routeOf(b).isRound && ' · Khứ hồi'}
                    </span>
                  </td>
                  <td>
                    {paxFullName(b.passengers[0])}
                    <span className="cell-sub">
                      {b.passengers.length > 1 ? `${b.passengers.length} hành khách` : '1 hành khách'}
                    </span>
                  </td>
                  <td className="num nowrap">{formatMoney(b.price?.total)}</td>
                  <td className="wide-only">
                    <StatusChip status={b.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );

  return (
    <div className="stack">
      <AdminPageHead
        title="Đơn đặt vé"
        description="Theo dõi đơn của khách và xử lý các đơn cần nhân viên can thiệp."
        aside={<SampleDataNote />}
      />

      <ul className="stat-grid" aria-label="Thống kê đơn">
        {STAT_CARDS.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              className={`stat-card${c.urgent && stats[c.id] > 0 ? ' stat-card--urgent' : ''}`}
              aria-pressed={filter === c.id}
              onClick={() => setParam('loc', c.id === 'ALL' ? '' : c.id)}
            >
              <span className="stat-card__value">{stats[c.id]}</span>
              <span className="stat-card__label">{c.label}</span>
            </button>
          </li>
        ))}
      </ul>

      <div className="card admin-card">
        <form className="admin-search" role="search" onSubmit={(e) => e.preventDefault()}>
          <label className="visually-hidden" htmlFor="bk-q">
            Tìm theo mã đơn hoặc tên hành khách
          </label>
          <IconSearch size={18} />
          <input
            id="bk-q"
            type="search"
            className="input"
            placeholder="Tìm theo mã đơn hoặc tên hành khách"
            value={query}
            onChange={(e) => setParam('q', e.target.value)}
          />
        </form>

        <Tabs
          variant="pill"
          className="admin-filter"
          label="Lọc theo trạng thái"
          tabs={FILTERS.map((id) => ({ id, label: `${FILTER_LABEL(id)} (${stats[id]})` }))}
          activeId={filter}
          onChange={(id) => setParam('loc', id === 'ALL' ? '' : id)}
          renderPanel={table}
        />
      </div>

      {selected && <BookingDrawer booking={selected} onClose={closeBooking} />}
    </div>
  );
}

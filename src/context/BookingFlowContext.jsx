import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { buildSegment, createPassengers, quote } from '../services/bookingService.js';
import { readJSON, writeJSON, removeKey } from '../utils/storage.js';

// Trạng thái của một lượt đặt vé (từ lúc chọn chuyến tới khi hoàn tất).
// Lưu sessionStorage để F5 không mất dữ liệu.
const KEY = 'fba:flow';

const EMPTY = {
  criteria: null,
  outbound: null, // { flight, fareClass }
  inbound: null,
  passengers: [],
  contact: { email: '', phone: '' },
  seats: {}, // { [segmentIndex]: { [paxId]: seatId } }
  bookingId: null,
};

const BookingFlowContext = createContext(null);

const sameCriteria = (a, b) => !!a && !!b && JSON.stringify(a) === JSON.stringify(b);

export function BookingFlowProvider({ children }) {
  const [flow, setFlow] = useState(() => ({ ...EMPTY, ...readJSON(KEY, {}, 'session') }));

  useEffect(() => {
    writeJSON(KEY, flow, 'session');
  }, [flow]);

  /** Bắt đầu với tiêu chí tìm kiếm; giữ lựa chọn cũ nếu tiêu chí không đổi. */
  const startSearch = useCallback((criteria) => {
    setFlow((f) => {
      if (sameCriteria(f.criteria, criteria)) return f;
      return { ...EMPTY, criteria, passengers: createPassengers(criteria) };
    });
  }, []);

  /** Chọn hạng giá cho chặng đi/về. Đổi chuyến thì xóa ghế của chặng đó. */
  const selectFare = useCallback((direction, flight, fareClass) => {
    setFlow((f) => {
      const key = direction === 'INBOUND' ? 'inbound' : 'outbound';
      const idx = direction === 'INBOUND' ? 1 : 0;
      const changedFlight = f[key]?.flight?.id !== flight?.id;
      const seats = { ...f.seats };
      if (changedFlight) delete seats[idx];
      const next = { ...f, [key]: flight ? { flight, fareClass } : null, seats, bookingId: null };
      // Đổi chuyến đi thì phải chọn lại chuyến về (giờ bay có thể không còn hợp lệ).
      if (key === 'outbound' && changedFlight) {
        next.inbound = null;
        delete next.seats[1];
      }
      return next;
    });
  }, []);

  const setPassengers = useCallback((passengers, contact) => {
    setFlow((f) => ({ ...f, passengers, contact: contact ?? f.contact }));
  }, []);

  const setSegmentSeats = useCallback((segmentIndex, assignments) => {
    setFlow((f) => ({ ...f, seats: { ...f.seats, [segmentIndex]: assignments } }));
  }, []);

  const clearSeats = useCallback(() => setFlow((f) => ({ ...f, seats: {} })), []);

  const setBookingId = useCallback((bookingId) => setFlow((f) => ({ ...f, bookingId })), []);

  const reset = useCallback(() => {
    removeKey(KEY, 'session');
    setFlow(EMPTY);
  }, []);

  // Dữ liệu suy ra: chặng của đơn và báo giá theo QT08.
  const segments = useMemo(() => {
    const list = [];
    if (flow.outbound) list.push(buildSegment(flow.outbound.flight, flow.outbound.fareClass, 0, 'OUTBOUND'));
    if (flow.inbound) list.push(buildSegment(flow.inbound.flight, flow.inbound.fareClass, 1, 'INBOUND'));
    return list;
  }, [flow.outbound, flow.inbound]);

  const isRoundTrip = flow.criteria?.tripType === 'ROUND_TRIP';
  const flightsComplete = !!flow.outbound && (!isRoundTrip || !!flow.inbound);

  const price = useMemo(
    () => (flightsComplete ? quote({ segments, passengers: flow.passengers, seats: flow.seats }) : null),
    [flightsComplete, segments, flow.passengers, flow.seats],
  );

  const value = useMemo(
    () => ({
      flow,
      segments,
      price,
      isRoundTrip,
      flightsComplete,
      startSearch,
      selectFare,
      setPassengers,
      setSegmentSeats,
      clearSeats,
      setBookingId,
      reset,
    }),
    [flow, segments, price, isRoundTrip, flightsComplete, startSearch, selectFare, setPassengers, setSegmentSeats, clearSeats, setBookingId, reset],
  );

  return <BookingFlowContext.Provider value={value}>{children}</BookingFlowContext.Provider>;
}

export function useBookingFlow() {
  const ctx = useContext(BookingFlowContext);
  if (!ctx) throw new Error('useBookingFlow phải dùng bên trong BookingFlowProvider');
  return ctx;
}

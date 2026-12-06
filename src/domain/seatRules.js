// Quy tắc ghế: QT01 (không trùng ghế), QT02 (hàng thoát hiểm), QT03 (em bé không có ghế), QT05 (giá theo loại ghế).
import layout from '../data/seatLayouts.json';
import { AppError, ERROR_CODES } from './errors.js';
import { PAX_TYPES } from './models.js';

export const SEAT_LAYOUT = layout;
export const COLUMNS = [...layout.leftColumns, ...layout.rightColumns];

/** Trạng thái ghế: Trống → Đang chọn → Đang giữ → Đã bán */
export const SEAT_STATUS = Object.freeze({
  AVAILABLE: 'AVAILABLE',
  SELECTING: 'SELECTING',
  HELD: 'HELD',
  SOLD: 'SOLD',
});

export const SEAT_STATUS_LABELS = Object.freeze({
  AVAILABLE: 'Trống',
  SELECTING: 'Đang chọn',
  HELD: 'Đang giữ',
  SOLD: 'Đã bán',
});

/** "11A" → { row: 11, col: 'A', colIndex: 0 } ; trả null nếu sai định dạng */
export function parseSeatId(seatId) {
  const m = /^(\d{1,2})([A-F])$/.exec(String(seatId || '').toUpperCase());
  if (!m) return null;
  const row = Number(m[1]);
  if (row < 1 || row > layout.rows) return null;
  return { row, col: m[2], colIndex: COLUMNS.indexOf(m[2]) };
}

export const isExitRow = (row) => layout.exitRows.includes(row);

/** Loại ghế theo hàng. */
export function getSeatType(seatIdOrRow) {
  const row = typeof seatIdOrRow === 'number' ? seatIdOrRow : parseSeatId(seatIdOrRow)?.row;
  return (
    layout.seatTypes.find((t) => t.rows && row >= t.rows[0] && row <= t.rows[1]) ||
    layout.seatTypes.find((t) => !t.rows)
  );
}

/** Ghế đã có người sẵn (cố định để lần nào chạy cũng giống nhau). */
export function isPreOccupied(row, colIndex) {
  return (row * 7 + colIndex * 3) % 5 === 0;
}

/** Danh sách mọi ghế của sơ đồ. */
export function allSeats() {
  const seats = [];
  for (let row = 1; row <= layout.rows; row += 1) {
    COLUMNS.forEach((col, colIndex) => {
      seats.push({ id: `${row}${col}`, row, col, colIndex, type: getSeatType(row).type });
    });
  }
  return seats;
}

/**
 * Kiểm tra một loại khách có được ngồi ghế này không.
 * @returns {{ ok: true } | { ok: false, code: string, message: string }}
 */
export function checkSeatForPassenger(paxType, seatId) {
  const seat = parseSeatId(seatId);
  if (!seat) return { ok: false, code: ERROR_CODES.VALIDATION_ERROR, message: 'Mã ghế không hợp lệ.' };
  if (paxType === PAX_TYPES.INF) {
    return { ok: false, code: ERROR_CODES.SEAT_RULE_VIOLATION, message: 'Em bé ngồi cùng người lớn, không có ghế riêng (QT03).' };
  }
  if (paxType === PAX_TYPES.CHD && isExitRow(seat.row)) {
    return {
      ok: false,
      code: ERROR_CODES.SEAT_RULE_VIOLATION,
      message: `Ghế ${seatId} cạnh lối thoát hiểm không bán cho trẻ em và em bé (QT02).`,
    };
  }
  return { ok: true };
}

/**
 * Kiểm tra đầy đủ việc gán một ghế cho một hành khách trên một chặng.
 * @param {object} p
 * @param {string} p.paxId
 * @param {string} p.paxType
 * @param {string} p.seatId
 * @param {Record<string,string>} p.assignments  ghế đã gán trên chặng: { paxId: seatId }
 * @param {(seatId:string)=>boolean} [p.isUnavailable] ghế đã có người/đang bị giữ
 * @returns {{ ok: true } | { ok: false, code, message }}
 */
export function validateSeatChoice({ paxId, paxType, seatId, assignments = {}, isUnavailable = () => false }) {
  const rule = checkSeatForPassenger(paxType, seatId);
  if (!rule.ok) return rule;
  if (isUnavailable(seatId)) {
    return { ok: false, code: ERROR_CODES.SEAT_TAKEN, message: `Ghế ${seatId} đã có người.` };
  }
  const owner = Object.entries(assignments).find(([pid, sid]) => sid === seatId && pid !== paxId);
  if (owner) {
    return { ok: false, code: ERROR_CODES.SEAT_TAKEN, message: `Ghế ${seatId} đã được chọn cho hành khách khác (QT01).` };
  }
  return { ok: true };
}

/** Gán ghế; ném AppError nếu vi phạm quy tắc. Trả về bản gán mới (không sửa bản cũ). */
export function assignSeat(params) {
  const result = validateSeatChoice(params);
  if (!result.ok) throw new AppError(result.code, result.message, { seatId: params.seatId });
  return { ...params.assignments, [params.paxId]: params.seatId };
}

/**
 * Kiểm tra toàn bộ ghế của một chặng (dùng trước khi giữ chỗ).
 * @returns {string[]} danh sách thông báo lỗi, rỗng nếu hợp lệ
 */
export function validateSegmentSeats(assignments, passengers) {
  const errors = [];
  const seen = new Map();
  for (const [paxId, seatId] of Object.entries(assignments || {})) {
    if (!seatId) continue;
    const pax = passengers.find((p) => p.id === paxId);
    if (!pax) continue;
    const rule = checkSeatForPassenger(pax.type, seatId);
    if (!rule.ok) errors.push(rule.message);
    if (seen.has(seatId)) errors.push(`Ghế ${seatId} bị chọn trùng (QT01).`);
    seen.set(seatId, paxId);
  }
  return errors;
}

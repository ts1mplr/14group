// Quy tắc hành khách: QT04 (hộ chiếu còn hạn ≥ 6 tháng), độ tuổi khớp loại khách, họ tên in hoa không dấu.
import { ERROR_CODES } from './errors.js';
import { PAX_LABELS, PAX_TYPES } from './models.js';

export const PASSPORT_MIN_MONTHS = 6;

const ISO = /^\d{4}-\d{2}-\d{2}$/;

function parseISO(iso) {
  if (!ISO.test(iso || '')) return null;
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d ? { y, m, d } : null;
}

const toISO = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

/** Cộng tháng, kẹp ngày cuối tháng (31/08 + 6 tháng → 28/02 hoặc 29/02). */
export function addMonthsISO(iso, months) {
  const p = parseISO(iso);
  if (!p) return null;
  const total = p.y * 12 + (p.m - 1) + months;
  const y = Math.floor(total / 12);
  const m = (total % 12) + 1;
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return toISO(y, m, Math.min(p.d, lastDay));
}

/** Tuổi tròn tại một ngày. */
export function ageOn(dobISO, dateISO) {
  const b = parseISO(dobISO);
  const d = parseISO(dateISO);
  if (!b || !d) return null;
  let age = d.y - b.y;
  if (d.m < b.m || (d.m === b.m && d.d < b.d)) age -= 1;
  return age;
}

/** Loại khách theo tuổi: < 2 em bé, 2–11 trẻ em, ≥ 12 người lớn. */
export function paxTypeForAge(age) {
  if (age < 2) return PAX_TYPES.INF;
  if (age < 12) return PAX_TYPES.CHD;
  return PAX_TYPES.ADT;
}

/** Ngày làm mốc kiểm tra hộ chiếu: ngày bay; vé khứ hồi tính từ ngày về (QT04). */
export function passportReferenceDate({ departDate, returnDate }) {
  return returnDate || departDate;
}

/**
 * QT04: hộ chiếu phải còn hạn ít nhất 6 tháng tính từ ngày mốc.
 * @returns {{ ok: true } | { ok: false, code, message, minExpiry }}
 */
export function checkPassportValidity(expiryISO, referenceDateISO) {
  if (!parseISO(expiryISO)) {
    return { ok: false, code: ERROR_CODES.VALIDATION_ERROR, message: 'Vui lòng nhập ngày hết hạn hộ chiếu.' };
  }
  const minExpiry = addMonthsISO(referenceDateISO, PASSPORT_MIN_MONTHS);
  if (expiryISO < minExpiry) {
    const [y, m, d] = minExpiry.split('-');
    return {
      ok: false,
      code: ERROR_CODES.PASSPORT_EXPIRING,
      message: `Hộ chiếu phải còn hạn ít nhất 6 tháng tính từ ngày bay (vé khứ hồi tính từ ngày về), tức hết hạn từ ${d}/${m}/${y} trở đi (QT04).`,
      minExpiry,
    };
  }
  return { ok: true };
}

/** Chữ in hoa không dấu, cho phép khoảng trắng giữa các từ. */
export const NAME_PATTERN = /^[A-Z]+( [A-Z]+)*$/;

/** Bỏ dấu tiếng Việt và viết hoa – dùng để gợi ý khi người dùng gõ có dấu. */
export function toPassportName(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toUpperCase()
    .replace(/[^A-Z ]/g, '')
    .replace(/\s+/g, ' ')
    .trimStart();
}

export const PASSPORT_NO_PATTERN = /^[A-Z0-9]{6,9}$/;

/**
 * Kiểm tra thông tin một hành khách.
 * @param {object} pax { type, lastName, firstName, gender, dob, nationality, passportNo, passportExpiry }
 * @param {object} trip { departDate, returnDate }
 * @returns {Record<string,string>} lỗi theo tên trường; rỗng nếu hợp lệ
 */
export function validatePassenger(pax, trip) {
  const e = {};
  if (!NAME_PATTERN.test(pax.lastName || '')) e.lastName = 'Họ viết in hoa, không dấu (ví dụ NGUYEN).';
  if (!NAME_PATTERN.test(pax.firstName || '')) e.firstName = 'Tên đệm và tên viết in hoa, không dấu (ví dụ VAN AN).';
  if (!['M', 'F'].includes(pax.gender)) e.gender = 'Vui lòng chọn giới tính.';
  if (!pax.nationality) e.nationality = 'Vui lòng chọn quốc tịch.';

  if (!parseISO(pax.dob)) e.dob = 'Vui lòng nhập ngày sinh.';
  else if (pax.dob > trip.departDate) e.dob = 'Ngày sinh không hợp lệ.';
  else {
    // Tuổi tính tại ngày bay chặng đi.
    const age = ageOn(pax.dob, trip.departDate);
    const actual = paxTypeForAge(age);
    if (actual !== pax.type) {
      const ranges = { ADT: 'từ 12 tuổi trở lên', CHD: 'từ 2 đến 11 tuổi', INF: 'dưới 2 tuổi' };
      e.dob = `${PAX_LABELS[pax.type]} phải ${ranges[pax.type]} vào ngày bay (hiện ${age} tuổi).`;
    }
  }

  if (!PASSPORT_NO_PATTERN.test(pax.passportNo || '')) e.passportNo = 'Số hộ chiếu gồm 6–9 chữ cái in hoa hoặc chữ số.';

  const validity = checkPassportValidity(pax.passportExpiry, passportReferenceDate(trip));
  if (!validity.ok) e.passportExpiry = validity.message;

  return e;
}

/** Kiểm tra liên hệ. */
export function validateContact({ email, phone }) {
  const e = {};
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email || '')) e.email = 'Email chưa đúng định dạng.';
  if (!/^(\+?\d{1,3})?0?\d{9,10}$/.test(String(phone || '').replace(/[\s.-]/g, ''))) e.phone = 'Số điện thoại chưa đúng (9–11 chữ số).';
  return e;
}

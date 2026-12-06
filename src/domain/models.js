// Mô hình dữ liệu và kiểm tra tiêu chí tìm kiếm.

export const TRIP_TYPES = Object.freeze({ ONE_WAY: 'ONE_WAY', ROUND_TRIP: 'ROUND_TRIP' });

export const PAX_TYPES = Object.freeze({ ADT: 'ADT', CHD: 'CHD', INF: 'INF' });

export const PAX_LABELS = Object.freeze({
  ADT: 'Người lớn',
  CHD: 'Trẻ em',
  INF: 'Em bé',
});

export const PAX_LIMITS = Object.freeze({
  ADT: { min: 1, max: 6 },
  CHD: { min: 0, max: 4 },
  INF: { min: 0 }, // tối đa = số người lớn (QT03)
});

/**
 * Kiểm tra tiêu chí tìm kiếm.
 * criteria: { tripType, origin, destination, departDate, returnDate, adults, children, infants }
 * today: chuỗi yyyy-mm-dd (truyền vào để hàm thuần, dễ test)
 * @returns {Record<string,string>} lỗi theo tên trường; rỗng nếu hợp lệ
 */
export function validateSearchCriteria(criteria, today, { origins = [], destinations = [] } = {}) {
  const e = {};
  const c = criteria;
  if (!origins.includes(c.origin)) e.origin = 'Vui lòng chọn điểm đi.';
  if (!destinations.includes(c.destination)) e.destination = 'Vui lòng chọn điểm đến.';
  if (!c.departDate) e.departDate = 'Vui lòng chọn ngày đi.';
  else if (c.departDate < today) e.departDate = 'Ngày đi không được ở quá khứ.';
  if (c.tripType === TRIP_TYPES.ROUND_TRIP) {
    if (!c.returnDate) e.returnDate = 'Vui lòng chọn ngày về.';
    else if (c.departDate && c.returnDate < c.departDate) e.returnDate = 'Ngày về phải từ ngày đi trở đi.';
  }
  const { ADT, CHD } = PAX_LIMITS;
  if (!Number.isInteger(c.adults) || c.adults < ADT.min || c.adults > ADT.max)
    e.adults = `Số người lớn từ ${ADT.min} đến ${ADT.max}.`;
  if (!Number.isInteger(c.children) || c.children < CHD.min || c.children > CHD.max)
    e.children = `Số trẻ em từ ${CHD.min} đến ${CHD.max}.`;
  if (!Number.isInteger(c.infants) || c.infants < 0 || c.infants > c.adults)
    e.infants = 'Số em bé không được nhiều hơn số người lớn (QT03).';
  return e;
}

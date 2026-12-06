import { describe, expect, it } from 'vitest';
import {
  addMonthsISO,
  ageOn,
  checkPassportValidity,
  paxTypeForAge,
  passportReferenceDate,
  toPassportName,
  validateContact,
  validatePassenger,
} from '../passportRules.js';

const adult = {
  type: 'ADT',
  lastName: 'NGUYEN',
  firstName: 'VAN AN',
  gender: 'M',
  dob: '1990-05-12',
  nationality: 'VN',
  passportNo: 'C1234567',
  passportExpiry: '2030-01-01',
};

describe('passportRules', () => {
  it('cộng tháng, kẹp cuối tháng', () => {
    expect(addMonthsISO('2026-12-20', 6)).toBe('2027-06-20');
    expect(addMonthsISO('2026-08-31', 6)).toBe('2027-02-28');
  });

  it('QT04 / TC04: hộ chiếu còn 4 tháng bị chặn', () => {
    const r = checkPassportValidity('2027-04-20', '2026-12-20');
    expect(r.ok).toBe(false);
    expect(r.code).toBe('PASSPORT_EXPIRING');
    expect(r.minExpiry).toBe('2027-06-20');
  });

  it('QT04: còn đúng 6 tháng thì hợp lệ', () => {
    expect(checkPassportValidity('2027-06-20', '2026-12-20').ok).toBe(true);
    expect(checkPassportValidity('2027-06-19', '2026-12-20').ok).toBe(false);
  });

  it('QT04: vé khứ hồi tính từ ngày về', () => {
    expect(passportReferenceDate({ departDate: '2026-12-20', returnDate: '2027-01-10' })).toBe('2027-01-10');
    expect(passportReferenceDate({ departDate: '2026-12-20', returnDate: '' })).toBe('2026-12-20');
    const errs = validatePassenger({ ...adult, passportExpiry: '2027-06-25' }, { departDate: '2026-12-20', returnDate: '2027-01-10' });
    expect(errs.passportExpiry).toMatch(/6 tháng/);
  });

  it('tuổi và loại khách', () => {
    expect(ageOn('2014-12-21', '2026-12-20')).toBe(11);
    expect(ageOn('2014-12-20', '2026-12-20')).toBe(12);
    expect(paxTypeForAge(1)).toBe('INF');
    expect(paxTypeForAge(2)).toBe('CHD');
    expect(paxTypeForAge(11)).toBe('CHD');
    expect(paxTypeForAge(12)).toBe('ADT');
  });

  it('độ tuổi phải khớp loại khách', () => {
    const trip = { departDate: '2026-12-20' };
    expect(validatePassenger(adult, trip)).toEqual({});
    expect(validatePassenger({ ...adult, type: 'CHD' }, trip).dob).toMatch(/Trẻ em/);
    expect(validatePassenger({ ...adult, type: 'INF', dob: '2025-06-01' }, trip)).toEqual({});
    expect(validatePassenger({ ...adult, type: 'INF', dob: '2023-06-01' }, trip).dob).toMatch(/Em bé/);
  });

  it('họ tên in hoa không dấu, số hộ chiếu 6–9 ký tự', () => {
    const trip = { departDate: '2026-12-20' };
    const e = validatePassenger({ ...adult, lastName: 'Nguyễn', firstName: 'van an', passportNo: 'AB1' }, trip);
    expect(Object.keys(e).sort()).toEqual(['firstName', 'lastName', 'passportNo']);
    expect(toPassportName('Nguyễn Thị  Đào')).toBe('NGUYEN THI DAO');
  });

  it('kiểm tra liên hệ', () => {
    expect(validateContact({ email: 'khach@example.com', phone: '0912 345 678' })).toEqual({});
    expect(Object.keys(validateContact({ email: 'sai', phone: '12' })).sort()).toEqual(['email', 'phone']);
  });
});

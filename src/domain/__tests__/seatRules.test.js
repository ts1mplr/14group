import { describe, expect, it } from 'vitest';
import {
  allSeats,
  assignSeat,
  checkSeatForPassenger,
  getSeatType,
  isPreOccupied,
  parseSeatId,
  validateSeatChoice,
  validateSegmentSeats,
} from '../seatRules.js';

describe('seatRules', () => {
  it('sơ đồ 18 hàng × 6 cột A–F', () => {
    const seats = allSeats();
    expect(seats).toHaveLength(108);
    expect(parseSeatId('18F')).toMatchObject({ row: 18, col: 'F', colIndex: 5 });
    expect(parseSeatId('19A')).toBeNull();
    expect(parseSeatId('3G')).toBeNull();
  });

  it('loại ghế theo hàng', () => {
    expect(getSeatType('1A').type).toBe('FRONT');
    expect(getSeatType('3F').type).toBe('FRONT');
    expect(getSeatType('4A').type).toBe('FORWARD');
    expect(getSeatType('8C').type).toBe('FORWARD');
    expect(getSeatType('11A').type).toBe('EXIT');
    expect(getSeatType('12F').type).toBe('EXIT');
    expect(getSeatType('9A').type).toBe('STANDARD');
    expect(getSeatType('18A').type).toBe('STANDARD');
  });

  it('ghế có người sẵn sinh cố định theo công thức', () => {
    expect(isPreOccupied(11, 1)).toBe(true); // 11B
    expect(isPreOccupied(11, 0)).toBe(false); // 11A còn trống
    expect(isPreOccupied(5, 0)).toBe(true); // 5A
  });

  it('QT02 / TC05: trẻ em chọn 11A bị từ chối, người lớn thì được', () => {
    const chd = checkSeatForPassenger('CHD', '11A');
    expect(chd.ok).toBe(false);
    expect(chd.code).toBe('SEAT_RULE_VIOLATION');
    expect(checkSeatForPassenger('CHD', '12D').ok).toBe(false);
    expect(checkSeatForPassenger('CHD', '13A').ok).toBe(true);
    expect(checkSeatForPassenger('ADT', '11A').ok).toBe(true);
  });

  it('QT03: em bé không có ghế riêng', () => {
    expect(checkSeatForPassenger('INF', '15A')).toMatchObject({ ok: false, code: 'SEAT_RULE_VIOLATION' });
  });

  it('QT01 / TC06: hai hành khách không chọn trùng ghế', () => {
    const r = validateSeatChoice({ paxId: 'ADT2', paxType: 'ADT', seatId: '15A', assignments: { ADT1: '15A' } });
    expect(r).toMatchObject({ ok: false, code: 'SEAT_TAKEN' });
    // cùng một khách chọn lại ghế của mình thì được
    expect(validateSeatChoice({ paxId: 'ADT1', paxType: 'ADT', seatId: '15A', assignments: { ADT1: '15A' } }).ok).toBe(true);
  });

  it('ghế đã có người không chọn được', () => {
    const r = validateSeatChoice({ paxId: 'ADT1', paxType: 'ADT', seatId: '11B', isUnavailable: (s) => s === '11B' });
    expect(r.code).toBe('SEAT_TAKEN');
  });

  it('assignSeat trả bản gán mới hoặc ném AppError', () => {
    const before = { ADT1: '15A' };
    const after = assignSeat({ paxId: 'ADT2', paxType: 'ADT', seatId: '15C', assignments: before });
    expect(after).toEqual({ ADT1: '15A', ADT2: '15C' });
    expect(before).toEqual({ ADT1: '15A' });
    expect(() => assignSeat({ paxId: 'CHD1', paxType: 'CHD', seatId: '11A', assignments: before })).toThrowError(/QT02/);
  });

  it('validateSegmentSeats phát hiện ghế trùng và vi phạm quy tắc', () => {
    const pax = [
      { id: 'ADT1', type: 'ADT' },
      { id: 'ADT2', type: 'ADT' },
      { id: 'CHD1', type: 'CHD' },
    ];
    expect(validateSegmentSeats({ ADT1: '15A', ADT2: '15B', CHD1: '15C' }, pax)).toEqual([]);
    expect(validateSegmentSeats({ ADT1: '15A', ADT2: '15A' }, pax)).toHaveLength(1);
    expect(validateSegmentSeats({ CHD1: '11A' }, pax)).toHaveLength(1);
  });
});

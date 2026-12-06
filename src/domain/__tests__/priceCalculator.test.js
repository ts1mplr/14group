import { describe, expect, it } from 'vitest';
import {
  adultFare,
  calculateBookingPrice,
  calculateRefund,
  paxFare,
  roundThousand,
  seatPrice,
  TAX_PER_SEGMENT,
} from '../priceCalculator.js';

describe('priceCalculator', () => {
  it('VJ 938 HAN → NRT, Phổ thông tiết kiệm = 4.464.000 ₫ (số kiểm tra của báo cáo)', () => {
    expect(adultFare(6200000, 0.72, 'ECO_SAVER')).toBe(4464000);
  });

  it('Phổ thông linh hoạt ×1,35 và Thương gia ×2,9, làm tròn nghìn', () => {
    expect(adultFare(6200000, 0.72, 'ECO_FLEX')).toBe(6026000); // 6.026.400
    expect(adultFare(6200000, 0.72, 'BUSINESS')).toBe(12946000); // 12.945.600
  });

  it('làm tròn đến nghìn đồng', () => {
    expect(roundThousand(1234499)).toBe(1234000);
    expect(roundThousand(1234500)).toBe(1235000);
  });

  it('trẻ em 75%, em bé 10% giá vé người lớn', () => {
    expect(paxFare(4464000, 'ADT')).toBe(4464000);
    expect(paxFare(4464000, 'CHD')).toBe(3348000);
    expect(paxFare(4464000, 'INF')).toBe(446000);
  });

  it('thuế phí 1.250.000 ₫/khách/chặng, em bé 300.000 ₫', () => {
    expect(TAX_PER_SEGMENT.ADT).toBe(1250000);
    expect(TAX_PER_SEGMENT.CHD).toBe(1250000);
    expect(TAX_PER_SEGMENT.INF).toBe(300000);
  });

  it('QT05: giá ghế theo loại ghế, Thương gia miễn phí, em bé không có ghế', () => {
    expect(seatPrice('2C', 'ECO_SAVER')).toBe(450000);
    expect(seatPrice('11A', 'ECO_FLEX')).toBe(400000);
    expect(seatPrice('5D', 'ECO_SAVER')).toBe(250000);
    expect(seatPrice('15F', 'ECO_SAVER')).toBe(150000);
    expect(seatPrice('2C', 'BUSINESS')).toBe(0);
    expect(seatPrice('15F', 'ECO_SAVER', 'INF')).toBe(0);
    expect(seatPrice(null, 'ECO_SAVER')).toBe(0);
  });

  it('QT08 / TC03: khứ hồi, 2 người lớn, 4 ghế – tổng = vé + thuế + ghế + phí dịch vụ cho mỗi khách mỗi chặng', () => {
    const segments = [
      { airlineCode: 'VJ', fareClass: 'ECO_SAVER', adultFare: 4464000 },
      { airlineCode: 'VN', fareClass: 'ECO_FLEX', adultFare: 9626000 },
    ];
    const passengers = [
      { id: 'ADT1', type: 'ADT' },
      { id: 'ADT2', type: 'ADT' },
    ];
    const seats = { 0: { ADT1: '2C', ADT2: '15F' }, 1: { ADT1: '5D', ADT2: '11A' } };
    const p = calculateBookingPrice({ segments, passengers, seats, serviceFees: { VJ: 100000, VN: 120000 } });
    expect(p.lines).toHaveLength(4);
    expect(p.totals.fare).toBe(4464000 * 2 + 9626000 * 2);
    expect(p.totals.tax).toBe(1250000 * 4);
    expect(p.totals.seat).toBe(450000 + 150000 + 250000 + 400000);
    expect(p.totals.serviceFee).toBe(100000 * 2 + 120000 * 2);
    expect(p.total).toBe(p.totals.fare + p.totals.tax + p.totals.seat + p.totals.serviceFee);
    expect(p.total).toBe(p.lines.reduce((s, l) => s + l.subtotal, 0));
  });

  it('em bé: 10% giá vé, thuế 300.000 ₫, không tính ghế, vẫn tính phí dịch vụ', () => {
    const p = calculateBookingPrice({
      segments: [{ airlineCode: 'VJ', fareClass: 'ECO_SAVER', adultFare: 4464000 }],
      passengers: [
        { id: 'ADT1', type: 'ADT' },
        { id: 'INF1', type: 'INF' },
      ],
      seats: { 0: { ADT1: '15A', INF1: '15B' } },
    });
    const inf = p.lines.find((l) => l.paxId === 'INF1');
    expect(inf).toMatchObject({ fare: 446000, tax: 300000, seat: 0, serviceFee: 100000, seatId: null });
  });

  it('dùng giá hãng báo lại (fareOverrides) khi reprice', () => {
    const base = { segments: [{ airlineCode: 'VJ', fareClass: 'ECO_SAVER', adultFare: 4464000 }], passengers: [{ id: 'ADT1', type: 'ADT' }] };
    const before = calculateBookingPrice(base);
    const after = calculateBookingPrice({ ...base, fareOverrides: { '0:ADT1': 4764000 } });
    expect(after.total - before.total).toBe(300000);
  });
});

describe('calculateRefund', () => {
  const passengers = [{ id: 'ADT1', type: 'ADT' }];
  it('Phổ thông tiết kiệm chỉ hoàn thuế phí', () => {
    const segments = [{ airlineCode: 'VJ', fareClass: 'ECO_SAVER', adultFare: 4464000 }];
    const price = calculateBookingPrice({ segments, passengers, seats: { 0: { ADT1: '15A' } } });
    expect(calculateRefund(price, segments).refundable).toBe(1250000);
  });
  it('Phổ thông linh hoạt trừ phí hủy 500.000 ₫ và phí dịch vụ', () => {
    const segments = [{ airlineCode: 'VJ', fareClass: 'ECO_FLEX', adultFare: 6026000 }];
    const price = calculateBookingPrice({ segments, passengers });
    expect(calculateRefund(price, segments).refundable).toBe(price.total - 500000 - 100000);
  });
  it('hoàn toàn bộ khi lỗi phía đại lý', () => {
    const segments = [{ airlineCode: 'VJ', fareClass: 'ECO_SAVER', adultFare: 4464000 }];
    const price = calculateBookingPrice({ segments, passengers });
    expect(calculateRefund(price, segments, { full: true }).refundable).toBe(price.total);
  });
});

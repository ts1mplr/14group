import { describe, expect, it } from 'vitest';
import flights from '../../data/flights.sample.json';
import { computeArrival, dayOffsetLabel, getRouteInfo, scheduleFlight } from '../flightSchedule.js';

const vj938 = flights.find((f) => f.flightNo === 'VJ 938');
const vu210 = flights.find((f) => f.flightNo === 'VU 210');

describe('flightSchedule', () => {
  it('VJ 938 HAN → NRT: 13:50 → 21:20 giờ địa phương', () => {
    const s = scheduleFlight(vj938, 'HAN', 'NRT');
    expect(s).toMatchObject({ departTime: '13:50', arriveTime: '21:20', arriveDayOffset: 0, durationMin: 330 });
  });

  it('chênh lệch thời gian bay theo điểm đi', () => {
    expect(getRouteInfo('SGN', 'SIN').durationMin).toBe(120);
    expect(getRouteInfo('SGN', 'NRT').durationMin).toBe(345);
    expect(getRouteInfo('DAD', 'TPE').durationMin).toBe(140);
    expect(getRouteInfo('DAD', 'BKK').durationMin).toBe(105);
  });

  it('sang ngày hôm sau thì ghi (+1)', () => {
    const s = scheduleFlight(vu210, 'SGN', 'NRT'); // 16:20 + 345 phút + 2 giờ = 00:05 hôm sau
    expect(s.arriveTime).toBe('00:05');
    expect(s.arriveDayOffset).toBe(1);
    expect(dayOffsetLabel(1)).toBe('(+1)');
    expect(dayOffsetLabel(0)).toBe('');
  });

  it('chặng về dùng cùng số liệu, trừ lệch múi giờ và đổi số hiệu chuyến', () => {
    const s = scheduleFlight(vj938, 'NRT', 'HAN'); // 13:50 + 330 phút − 2 giờ = 17:20
    expect(s).toMatchObject({ flightNo: 'VJ 939', arriveTime: '17:20', basePrice: 6200000, durationMin: 330 });
  });

  it('computeArrival cộng lệch múi giờ', () => {
    expect(computeArrival('23:00', 115, 0)).toEqual({ time: '00:55', dayOffset: 1 });
  });

  it('chặng không hỗ trợ trả về null', () => {
    expect(getRouteInfo('HAN', 'SGN')).toBeNull();
  });
});

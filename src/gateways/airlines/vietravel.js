// Adapter giả lập của Vietravel Airlines – cài đặt giao diện AirlineGateway.
import { defineAirlineGateway } from '../AirlineGateway.js';
import { createMockAirline } from './mockAirlineCore.js';

export default defineAirlineGateway(
  createMockAirline({ code: 'VU', name: 'Vietravel Airlines', ticketPrefix: '268', latency: [500, 1200] }),
);

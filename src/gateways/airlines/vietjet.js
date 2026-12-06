// Adapter giả lập của Vietjet Air – cài đặt giao diện AirlineGateway.
import { defineAirlineGateway } from '../AirlineGateway.js';
import { createMockAirline } from './mockAirlineCore.js';

export default defineAirlineGateway(
  createMockAirline({ code: 'VJ', name: 'Vietjet Air', ticketPrefix: '978', latency: [300, 1000] }),
);

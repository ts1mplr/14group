// Adapter giả lập của Vietnam Airlines – cài đặt giao diện AirlineGateway.
import { defineAirlineGateway } from '../AirlineGateway.js';
import { createMockAirline } from './mockAirlineCore.js';

export default defineAirlineGateway(
  createMockAirline({ code: 'VN', name: 'Vietnam Airlines', ticketPrefix: '738', latency: [300, 900] }),
);

// Adapter giả lập của Bamboo Airways – cài đặt giao diện AirlineGateway.
import { defineAirlineGateway } from '../AirlineGateway.js';
import { createMockAirline } from './mockAirlineCore.js';

export default defineAirlineGateway(
  createMockAirline({ code: 'QH', name: 'Bamboo Airways', ticketPrefix: '926', latency: [400, 1100] }),
);

// Danh bạ cổng kết nối: hãng bay, thanh toán, thông báo.
import vietnamAirlines from './airlines/vietnamAirlines.js';
import vietjet from './airlines/vietjet.js';
import bamboo from './airlines/bamboo.js';
import vietravel from './airlines/vietravel.js';

const AIRLINE_GATEWAYS = { VN: vietnamAirlines, VJ: vietjet, QH: bamboo, VU: vietravel };

export function getAirlineGateway(code) {
  const gw = AIRLINE_GATEWAYS[code];
  if (!gw) throw new Error(`Chưa có adapter cho hãng ${code}`);
  return gw;
}

export const airlineGatewayCodes = () => Object.keys(AIRLINE_GATEWAYS);

export { default as paymentGateway } from './paymentGatewayMock.js';
export { default as notificationGateway } from './notificationMock.js';

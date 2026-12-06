// Gửi thông báo giả lập: lưu vào hộp thư đi trong localStorage, không gửi email/SMS thật.
import { readJSON, writeJSON } from '../utils/storage.js';
import { fakeDelay } from './simulation.js';

const KEY = 'fba:outbox';

export default {
  async send({ channel = 'EMAIL', to, subject, body }) {
    await fakeDelay(200, 500);
    const msg = { id: `MSG${Date.now().toString(36).toUpperCase()}`, channel, to, subject, body, sentAt: new Date().toISOString() };
    writeJSON(KEY, [msg, ...readJSON(KEY, [])].slice(0, 50));
    return msg;
  },
  list() {
    return readJSON(KEY, []);
  },
};

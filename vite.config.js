import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' để cùng một bản build chạy được trên GitHub Pages (thư mục con) lẫn Vercel.
// Ứng dụng dùng HashRouter nên không cần cấu hình rewrite phía máy chủ.
export default defineConfig({
  base: './',
  plugins: [react()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.js'],
  },
});

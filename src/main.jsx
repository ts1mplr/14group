import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles/global.css';
import './styles/flow.css';
import './styles/admin.css';
import { init } from './services/bookingService.js';

// Nạp đơn mẫu lần đầu chạy và quét các đơn giữ chỗ quá hạn (QT06).
init();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

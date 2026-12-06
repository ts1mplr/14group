import { HashRouter } from 'react-router-dom';
import AppRoutes from './routes.jsx';
import { BookingFlowProvider } from './context/BookingFlowContext.jsx';
import DebugPanel from './components/DebugPanel.jsx';

export default function App() {
  return (
    <HashRouter>
      <BookingFlowProvider>
        <AppRoutes />
        <DebugPanel />
      </BookingFlowProvider>
    </HashRouter>
  );
}

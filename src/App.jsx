import { HashRouter } from 'react-router-dom';
import AppRoutes from './routes.jsx';
import { BookingFlowProvider } from './context/BookingFlowContext.jsx';

export default function App() {
  return (
    <HashRouter>
      <BookingFlowProvider>
        <AppRoutes />
      </BookingFlowProvider>
    </HashRouter>
  );
}

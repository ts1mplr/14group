import { Navigate, Route, Routes } from 'react-router-dom';
import SiteLayout from './components/layout/SiteLayout.jsx';
import HomePage from './pages/HomePage.jsx';
import ResultsPage from './pages/ResultsPage.jsx';
import PassengersPage from './pages/PassengersPage.jsx';
import SeatPage from './pages/SeatPage.jsx';
import PaymentPage from './pages/PaymentPage.jsx';
import DonePage from './pages/DonePage.jsx';
import SupportPage from './pages/SupportPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import AdminLoginPage from './pages/admin/AdminLoginPage.jsx';
import AdminLayout from './pages/admin/AdminLayout.jsx';
import BookingsPage from './pages/admin/BookingsPage.jsx';
import ServiceFeePage from './pages/admin/ServiceFeePage.jsx';
import AirlinesAirportsPage from './pages/admin/AirlinesAirportsPage.jsx';
import StaffAccountsPage from './pages/admin/StaffAccountsPage.jsx';

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<SiteLayout />}>
        <Route index element={<HomePage />} />
        <Route path="ket-qua" element={<ResultsPage />} />
        <Route path="hanh-khach" element={<PassengersPage />} />
        <Route path="chon-ghe" element={<SeatPage />} />
        <Route path="thanh-toan" element={<PaymentPage />} />
        <Route path="hoan-tat" element={<DonePage />} />
        <Route path="ho-tro" element={<SupportPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      <Route path="admin/login" element={<AdminLoginPage />} />
      <Route path="admin" element={<AdminLayout />}>
        <Route index element={<Navigate to="don-dat-ve" replace />} />
        <Route path="don-dat-ve" element={<BookingsPage />} />
        <Route path="phi-dich-vu" element={<ServiceFeePage />} />
        <Route path="hang-va-san-bay" element={<AirlinesAirportsPage />} />
        <Route path="tai-khoan" element={<StaffAccountsPage />} />
      </Route>
    </Routes>
  );
}

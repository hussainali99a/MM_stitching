import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { lazy, Suspense } from 'react'
import { AppProvider } from './context/AppProvider'
import { AuthProvider } from './context/AuthProvider'
import { useAuth } from './context/authContext'
import AppLayout from './components/layout/AppLayout'
const Login = lazy(() => import('./pages/Login'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Booking = lazy(() => import('./pages/Booking'))
const Customers = lazy(() => import('./pages/Customers'))
const CustomerProfile = lazy(() => import('./pages/CustomerProfile'))
const Orders = lazy(() => import('./pages/Orders'))
const OrderBill = lazy(() => import('./pages/OrderBill'))
const Bills = lazy(() => import('./pages/Bills'))
const PaidCustomers = lazy(() => import('./pages/PaidCustomers'))
const CuttingSchedule = lazy(() => import('./pages/CuttingSchedule'))
const Measurements = lazy(() => import('./pages/Measurements'))
const Reports = lazy(() => import('./pages/Reports'))
const Settings = lazy(() => import('./pages/Settings'))
const CompleteAdminInvite = lazy(() => import('./pages/CompleteAdminInvite'))
const ResetPassword = lazy(() => import('./pages/ResetPassword'))
import './App.css'
import './print.css'

function ProtectedRoute() {
  const { user, loading } = useAuth()
  if (loading) return <div className="loading-screen" role="status">Checking your session…</div>
  return user ? <Outlet /> : <Navigate to="/login" replace />
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Suspense fallback={<div className="loading-screen" role="status">Loading page…</div>}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/complete-invite" element={<CompleteAdminInvite />} />
            <Route element={<AppProvider><AppLayout /></AppProvider>}>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/booking" element={<Booking />} />
            <Route path="/customers" element={<Customers />} />
            <Route path="/old-register" element={<Navigate to="/booking?mode=historical" replace />} />
            <Route path="/customers/:customerId" element={<CustomerProfile />} />
            <Route path="/orders" element={<Orders />} />
            <Route path="/orders/:orderId/bill" element={<OrderBill />} />
            <Route path="/bills" element={<Bills />} />
            <Route path="/paid-customers" element={<PaidCustomers />} />
            <Route path="/cutting" element={<CuttingSchedule />} />
            <Route path="/measurements" element={<Measurements />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/settings" element={<Settings />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  )
}

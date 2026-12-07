import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppProvider } from './context/AppContext'
import { AuthProvider } from './context/AuthContext'
import { useAuth } from './context/authState'
import AppLayout from './components/layout/AppLayout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Booking from './pages/Booking'
import Customers from './pages/Customers'
import CustomerProfile from './pages/CustomerProfile'
import Orders from './pages/Orders'
import CuttingSchedule from './pages/CuttingSchedule'
import Measurements from './pages/Measurements'
import Settings from './pages/Settings'
import './App.css'

function ProtectedLayout() {
  const { admin, loading } = useAuth()
  if (loading) return <div className="login-page"><p role="status">Checking admin session…</p></div>
  if (!admin) return <Navigate to="/login" replace />
  return <AppLayout />
}

export default function App() {
  return (
    <AuthProvider>
      <AppProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route element={<ProtectedLayout />}>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/booking" element={<Booking />} />
              <Route path="/customers" element={<Customers />} />
              <Route path="/customers/:customerId" element={<CustomerProfile />} />
              <Route path="/orders" element={<Orders />} />
              <Route path="/cutting" element={<CuttingSchedule />} />
              <Route path="/measurements" element={<Measurements />} />
              <Route path="/settings" element={<Settings />} />
            </Route>
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </BrowserRouter>
      </AppProvider>
    </AuthProvider>
  )
}

import { useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { LayoutDashboard, UserPlus, Users, ClipboardList, Ruler, Settings, LogOut, Menu, X, Scissors, ChevronLeft, CalendarDays } from 'lucide-react'
import { useAuth } from '../../context/authState'

const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/booking', label: 'New Booking', icon: UserPlus },
  { to: '/customers', label: 'Customers', icon: Users },
  { to: '/orders', label: 'Orders', icon: ClipboardList },
  { to: '/cutting', label: 'Cutting Schedule', icon: CalendarDays },
  { to: '/measurements', label: 'Measurements', icon: Ruler },
  { to: '/settings', label: 'Settings', icon: Settings },
]

const titles: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/booking': 'New Booking',
  '/customers': 'Customers',
  '/orders': 'Orders',
  '/cutting': 'Daily Cutting Schedule',
  '/measurements': 'Measurements',
  '/settings': 'Settings',
}

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const { admin, logout } = useAuth()
  const [logoutError, setLogoutError] = useState('')
  const title = location.pathname.startsWith('/customers/') ? 'Customer Profile' : titles[location.pathname] || 'M.M Stitching'

  async function handleLogout() {
    setLogoutError('')
    try {
      await logout()
      navigate('/login', { replace: true })
    } catch (reason) {
      setLogoutError(reason instanceof Error ? reason.message : 'Could not end the admin session.')
    }
  }

  return (
    <div className={`app-shell ${collapsed ? 'is-collapsed' : ''}`}>
      <aside className={`sidebar ${mobileOpen ? 'mobile-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark"><Scissors size={22} /></div>
          <div className="brand-text"><strong>M.M Stitching</strong><span>Tailoring Studio</span></div>
          <button className="mobile-close" onClick={() => setMobileOpen(false)} aria-label="Close navigation"><X size={20} /></button>
        </div>
        <nav className="side-nav" aria-label="Primary navigation">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} onClick={() => setMobileOpen(false)}>
              <Icon size={20} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <button className="nav-item logout" onClick={handleLogout}>
          <LogOut size={20} /><span>Logout</span>
        </button>
        <button className="collapse-button" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
          <ChevronLeft size={18} />
        </button>
      </aside>
      {mobileOpen && <button className="drawer-overlay" onClick={() => setMobileOpen(false)} aria-label="Close navigation overlay" />}
      <div className="main-shell">
        <header className="topbar">
          <button className="menu-button" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><Menu size={22} /></button>
          <h1>{title}</h1>
          <span className="data-mode">Orders, measurements & payments temporary</span>
          <div className="profile"><div className="avatar">{(admin?.displayName || admin?.username || 'A').slice(0, 2).toUpperCase()}</div><div><strong>{admin?.displayName || admin?.username || 'Admin'}</strong><span>Shop Admin</span></div></div>
        </header>
        {logoutError && <div className="alert error" role="alert">{logoutError}</div>}
        <main className="content"><Outlet /></main>
      </div>
    </div>
  )
}

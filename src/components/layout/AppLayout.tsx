import { useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { LayoutDashboard, UserPlus, Users, ClipboardList, CalendarDays, Ruler, Settings, LogOut, Menu, X, Scissors, ChevronLeft, ChartNoAxesCombined } from 'lucide-react'
import { useAuth } from '../../context/authContext'
import { useApp } from '../../context/appContext'

const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/booking', label: 'New Booking', icon: UserPlus },
  { to: '/customers', label: 'Customers', icon: Users },
  { to: '/orders', label: 'Orders', icon: ClipboardList },
  { to: '/cutting', label: 'Daily Cutting', icon: CalendarDays },
  { to: '/measurements', label: 'Measurements', icon: Ruler },
  { to: '/reports', label: 'Reports', icon: ChartNoAxesCombined },
  { to: '/settings', label: 'Settings', icon: Settings },
]

const titles: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/booking': 'New Booking',
  '/customers': 'Customers',
  '/orders': 'Orders',
  '/cutting': 'Daily Cutting Schedule',
  '/measurements': 'Measurements',
  '/reports': 'Reports',
  '/settings': 'Settings',
}

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const location = useLocation()
  const navigate = useNavigate()
  const { user, signOut } = useAuth()
  const { shopId, shopRole, loading, error, reload, settings } = useApp()
  const title = location.pathname.startsWith('/customers/') ? 'Customer Profile' : titles[location.pathname] || 'M.M Stitching'

  async function logout() {
    try {
      await signOut()
      navigate('/login', { replace: true })
    } catch (signOutError) {
      setLogoutError(signOutError instanceof Error ? signOutError.message : 'Unable to sign out.')
    }
  }

  if (loading) return <div className="loading-screen" role="status">Loading shop data…</div>
  if (error) {
    return <div className="page"><div className="alert error" role="alert">Unable to load shop data: {error}</div><button className="secondary" onClick={() => void reload()}>Retry</button><button className="text-button" onClick={() => void logout()}>Sign out</button></div>
  }
  if (!shopId) {
    return <div className="page"><section className="panel"><span className="eyebrow">Shop access</span><h2>This account has no active shop membership</h2><p>Ask an owner to send an invitation to this email address.</p>{logoutError && <div className="alert error" role="alert">{logoutError}</div>}<button className="secondary" onClick={() => void logout()}>Sign out</button></section></div>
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
          {navItems.filter(({ to }) => shopRole === 'owner' || !['/settings', '/reports'].includes(to)).map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} onClick={() => setMobileOpen(false)}>
              <Icon size={20} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <button className="nav-item logout" onClick={() => void logout()}>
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
          <div className="profile"><div className="avatar">{(user?.email || 'U').charAt(0).toUpperCase()}</div><div><strong>{settings.shopName || 'M.M Stitching'}</strong><span>{shopRole === 'owner' ? 'Owner' : 'Staff'} · {user?.email}</span></div></div>
        </header>
        {logoutError && <div className="alert error" role="alert">{logoutError}</div>}
        <main className="content"><Outlet /></main>
      </div>
    </div>
  )
}

// import { useLayoutEffect, useState } from 'react'
// import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
// import { LayoutDashboard, UserPlus, Users, ClipboardList, CalendarDays, Ruler, Settings, LogOut, Menu, X, ChevronLeft, ChartNoAxesCombined, RefreshCw, Moon, Sun } from 'lucide-react'
// import { useAuth } from '../../context/authContext'
// import { useApp } from '../../context/appContext'

// const navItems = [
//   { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
//   { to: '/booking', label: 'New Booking', icon: UserPlus },
//   { to: '/customers', label: 'Customers', icon: Users },
//   { to: '/orders', label: 'Orders', icon: ClipboardList },
//   { to: '/cutting', label: 'Daily Cutting', icon: CalendarDays },
//   { to: '/measurements', label: 'Measurements', icon: Ruler },
//   { to: '/reports', label: 'Reports', icon: ChartNoAxesCombined },
//   { to: '/settings', label: 'Settings', icon: Settings },
// ]

// const titles: Record<string, string> = {
//   '/dashboard': 'Dashboard',
//   '/booking': 'New Booking',
//   '/customers': 'Customers',
//   '/orders': 'Orders',
//   '/cutting': 'Daily Cutting Schedule',
//   '/measurements': 'Measurements',
//   '/reports': 'Reports',
//   '/settings': 'Settings',
// }

// export default function AppLayout() {
//   const [theme, setTheme] = useState<'light' | 'dark'>(() => (
//     window.localStorage.getItem('mm-stitching-theme') === 'dark' ? 'dark' : 'light'
//   ))
//   const [collapsed, setCollapsed] = useState(false)
//   const [mobileOpen, setMobileOpen] = useState(false)
//   const [logoutError, setLogoutError] = useState('')
//   const [refreshing, setRefreshing] = useState(false)
//   const location = useLocation()
//   const navigate = useNavigate()
//   const { user, signOut } = useAuth()
//   const { shopId, shopRole, loading, error, reload, settings } = useApp()
//   const title = location.pathname.startsWith('/customers/') ? 'Customer Profile' : titles[location.pathname] || 'M.M Stitching'

//   useLayoutEffect(() => {
//     document.documentElement.dataset.theme = theme
//     window.localStorage.setItem('mm-stitching-theme', theme)
//   }, [theme])

//   async function logout() {
//     try {
//       await signOut()
//       navigate('/login', { replace: true })
//     } catch (signOutError) {
//       setLogoutError(signOutError instanceof Error ? signOutError.message : 'Unable to sign out.')
//     }
//   }

//   async function refreshRecords() {
//     if (refreshing) return
//     setRefreshing(true)
//     try {
//       await reload()
//     } finally {
//       setRefreshing(false)
//     }
//   }

//   if (loading) return <div className="loading-screen" role="status">Loading shop data…</div>
//   if (error) {
//     return <div className="page"><div className="alert error" role="alert">Unable to load shop data: {error}</div><button className="secondary" onClick={() => void reload()}>Retry</button><button className="text-button" onClick={() => void logout()}>Sign out</button></div>
//   }
//   if (!shopId) {
//     return <div className="page"><section className="panel"><span className="eyebrow">Shop access</span><h2>This account has no active shop membership</h2><p>Ask an owner to send an invitation to this email address.</p>{logoutError && <div className="alert error" role="alert">{logoutError}</div>}<button className="secondary" onClick={() => void logout()}>Sign out</button></section></div>
//   }

//   return (
//     <div className={`app-shell ${collapsed ? 'is-collapsed' : ''}`}>
//       <aside className={`sidebar ${mobileOpen ? 'mobile-open' : ''}`}>
//         <div className="brand">
//           <img className="mm-brand-icon" src="/branding/brand-icon.png" alt="MM Stitching Art" />
//           <img className="mm-brand-horizontal" src="/branding/brand-logo.png" alt="MM Stitching Art Tailor" />
//           <button className="mobile-close" onClick={() => setMobileOpen(false)} aria-label="Close navigation"><X size={20} /></button>
//         </div>
//         <nav className="side-nav" aria-label="Primary navigation">
//           {navItems.filter(({ to }) => shopRole === 'owner' || !['/settings', '/reports'].includes(to)).map(({ to, label, icon: Icon }) => (
//             <NavLink key={to} to={to} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} onClick={() => setMobileOpen(false)}>
//               <Icon size={20} /><span>{label}</span>
//             </NavLink>
//           ))}
//         </nav>
//         <button className="nav-item logout" onClick={() => void logout()}>
//           <LogOut size={20} /><span>Logout</span>
//         </button>
//         <button className="collapse-button" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
//           <ChevronLeft size={18} />
//         </button>
//       </aside>
//       {mobileOpen && <button className="drawer-overlay" onClick={() => setMobileOpen(false)} aria-label="Close navigation overlay" />}
//       <div className="main-shell">
//         <header className="topbar">
//           <button className="menu-button" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><Menu size={22} /></button>
//           <h1>{title}</h1>
//           <div className="profile"><div className="avatar">{(user?.email || 'U').charAt(0).toUpperCase()}</div><div><strong>{settings.shopName || 'M.M Stitching'}</strong><span>{shopRole === 'owner' ? 'Owner' : 'Staff'} · {user?.email}</span></div></div>
//           <button type="button" className="secondary refresh-button" onClick={() => void refreshRecords()} disabled={refreshing} aria-label="Refresh records" title="Refresh records">
//             <RefreshCw size={16} className={refreshing ? 'refresh-icon spinning' : 'refresh-icon'} />
//             <span>{refreshing ? 'Refreshing…' : 'Refresh'}</span>
//           </button>
//           <button type="button" className="secondary theme-toggle" onClick={() => setTheme(current => current === 'light' ? 'dark' : 'light')} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`} title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}>
//             {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
//             <span>{theme === 'light' ? 'Dark mode' : 'Light mode'}</span>
//           </button>
//         </header>
//         {logoutError && <div className="alert error" role="alert">{logoutError}</div>}
//         <main className="content"><Outlet /></main>
//       </div>
//     </div>
//   )
// }




import { useEffect, useLayoutEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  UserPlus,
  Users,
  ClipboardList,
  Receipt,
  BadgeCheck,
  CalendarDays,
  Ruler,
  Settings,
  LogOut,
  Menu,
  X,
  ChevronLeft,
  ChartNoAxesCombined,
  RefreshCw,
  Moon,
  Sun,
  Scissors,
} from 'lucide-react'

import { useAuth } from '../../context/authContext'
import { useApp } from '../../context/appContext'
import { kolkataToday } from '../../utils/dates'

const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/booking', label: 'New Booking', icon: UserPlus },
  { to: '/customers', label: 'Customers', icon: Users },
  { to: '/orders', label: 'Orders', icon: ClipboardList },
  { to: '/bills', label: 'Bills', icon: Receipt },
  { to: '/paid-customers', label: 'Paid Customers', icon: BadgeCheck },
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
  '/bills': 'Bills',
  '/paid-customers': 'Paid Customers',
  '/cutting': 'Daily Cutting Schedule',
  '/measurements': 'Measurements',
  '/reports': 'Reports',
  '/settings': 'Settings',
}

export default function AppLayout() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => (
    window.localStorage.getItem('mm-stitching-theme') === 'dark'
      ? 'dark'
      : 'light'
  ))

  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null)

  const location = useLocation()
  const navigate = useNavigate()

  const { user, signOut } = useAuth()
  const { shopId, shopRole, loading, error, reload, settings, customers, orders } = useApp()
  const [today, setToday] = useState(kolkataToday)
  const todayCutting = orders.flatMap((order) => order.garments
    .filter((garment) => (garment.cuttingScheduled !== false || order.cuttingDate <= today)
      && garment.cuttingStatus === 'Pending'
      && order.cuttingDate === today
      && !['Cancelled', 'Delivered'].includes(order.status))
    .map((garment) => ({ order, garment })))
  const customerNames = new Map(customers.map((customer) => [customer.id, `${customer.firstName} ${customer.surname}`]))

  useEffect(() => {
    const timer = window.setInterval(() => setToday(kolkataToday()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  const title = location.pathname.startsWith('/customers/')
    ? 'Customer Profile'
    : location.pathname.startsWith('/orders/') && location.pathname.endsWith('/bill')
      ? 'Order Bill'
      : titles[location.pathname] || 'M.M Stitching'

  // Keep the selected theme applied.
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    window.localStorage.setItem('mm-stitching-theme', theme)
  }, [theme])

  // Close the mobile drawer when the route changes.
  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  useEffect(() => {
    function handleToast(event: Event) {
      const detail = (event as CustomEvent<{ message: string; type?: 'success' | 'error' }>).detail
      if (!detail?.message) return
      setToast({
        message: detail.message,
        type: detail.type === 'error' ? 'error' : 'success',
      })
    }

    window.addEventListener('mm-stitching-toast', handleToast)
    return () => window.removeEventListener('mm-stitching-toast', handleToast)
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 5000)
    return () => window.clearTimeout(timer)
  }, [toast])

  // Prevent background scrolling while the mobile drawer is open.
  useEffect(() => {
    if (!mobileOpen) return

    const previousOverflow = document.body.style.overflow

    document.body.style.overflow = 'hidden'

    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMobileOpen(false)
      }
    }

    function handleResize() {
      if (window.innerWidth > 820) {
        setMobileOpen(false)
      }
    }

    window.addEventListener('keydown', handleEscape)
    window.addEventListener('resize', handleResize)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleEscape)
      window.removeEventListener('resize', handleResize)
    }
  }, [mobileOpen])

  async function logout() {
    try {
      await signOut()
      navigate('/login', { replace: true })
    } catch (signOutError) {
      setLogoutError(
        signOutError instanceof Error
          ? signOutError.message
          : 'Unable to sign out.'
      )
    }
  }

  async function refreshRecords() {
    if (refreshing) return

    setRefreshing(true)
    window.location.reload()
  }

  if (loading) {
    return (
      <div className="loading-screen" role="status">
        Loading shop data…
      </div>
    )
  }

  if (error) {
    return (
      <div className="page">
        <div className="alert error" role="alert">
          Unable to load shop data: {error}
        </div>

        <button className="secondary" onClick={() => void reload()}>
          Retry
        </button>

        <button className="text-button" onClick={() => void logout()}>
          Sign out
        </button>
      </div>
    )
  }

  if (!shopId) {
    return (
      <div className="page">
        <section className="panel">
          <span className="eyebrow">Shop access</span>

          <h2>This account has no active shop membership</h2>

          <p>
            Ask an owner to send an invitation to this email address.
          </p>

          {logoutError && (
            <div className="alert error" role="alert">
              {logoutError}
            </div>
          )}

          <button className="secondary" onClick={() => void logout()}>
            Sign out
          </button>
        </section>
      </div>
    )
  }

  return (
    <div className={`app-shell ${collapsed ? 'is-collapsed' : ''} ${mobileOpen ? 'mobile-menu-open' : ''}`}>
      <aside
        id="app-sidebar"
        className={`sidebar ${mobileOpen ? 'mobile-open' : ''}`}
        aria-label="Application navigation"
        // aria-hidden={window.innerWidth <= 820 && !mobileOpen}
      >
        <div className="brand">
          <img
            className="mm-brand-icon"
            src="/branding/brand-icon.png"
            alt="MM Stitching Art"
          />

          <img
            className="mm-brand-horizontal"
            src="/branding/brand-logo.png"
            alt="MM Stitching Art Tailor"
          />

          <button
            className="mobile-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
            type="button"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="side-nav" aria-label="Primary navigation">
          {navItems
            .filter(({ to }) => (
              shopRole === 'owner' ||
              !['/settings', '/reports'].includes(to)
            ))
            .map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) => (
                  `nav-item ${isActive ? 'active' : ''}`
                )}
                onClick={() => setMobileOpen(false)}
              >
                <Icon size={20} />
                <span>{label}</span>
              </NavLink>
            ))}
        </nav>

        <button
          className="nav-item logout"
          onClick={() => void logout()}
          type="button"
        >
          <LogOut size={20} />
          <span>Logout</span>
        </button>

        <button
          className="collapse-button"
          onClick={() => setCollapsed(!collapsed)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          type="button"
        >
          <ChevronLeft size={18} />
        </button>
      </aside>

      {mobileOpen && (
        <button
          className="drawer-overlay"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation overlay"
          type="button"
        />
      )}

      <div className="main-shell">
        <header className="topbar">
          <button
            className="menu-button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
            aria-controls="app-sidebar"
            aria-expanded={mobileOpen}
            type="button"
          >
            <Menu size={22} />
          </button>

          {location.key !== 'default' && (
            <button
              type="button"
              className="topbar-back"
              onClick={() => navigate(-1)}
              aria-label="Go to previous page"
              title="Previous page"
            >
              <ChevronLeft size={20} />
            </button>
          )}

          <h1>{title}</h1>

          <div className="profile">
            <div className="avatar">
              {(user?.email || 'U').charAt(0).toUpperCase()}
            </div>

            <div>
              <strong>{settings.shopName || 'M.M Stitching'}</strong>
              <span>
                {shopRole === 'owner' ? 'Owner' : 'Staff'} · {user?.email}
              </span>
            </div>
          </div>

          <button
            type="button"
            className="secondary refresh-button"
            onClick={() => void refreshRecords()}
            disabled={refreshing}
            aria-label="Refresh the whole site"
            title="Refresh the whole site"
          >
            <RefreshCw
              size={16}
              className={refreshing ? 'refresh-icon spinning' : 'refresh-icon'}
            />
            <span>{refreshing ? 'Refreshing…' : 'Refresh'}</span>
          </button>

          <button
            type="button"
            className="secondary theme-toggle"
            onClick={() => setTheme(current => (
              current === 'light' ? 'dark' : 'light'
            ))}
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
            title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          >
            {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
            <span>{theme === 'light' ? 'Dark mode' : 'Light mode'}</span>
          </button>
        </header>

        {logoutError && (
          <div className="alert error" role="alert">
            {logoutError}
          </div>
        )}

        {toast && (
          <div
            className={`app-toast app-toast-${toast.type}`}
            role={toast.type === 'error' ? 'alert' : 'status'}
            aria-live={toast.type === 'error' ? 'assertive' : 'polite'}
          >
            <span>{toast.message}</span>
            <button type="button" onClick={() => setToast(null)} aria-label="Close notification">×</button>
          </div>
        )}

        <main className="content">
          {todayCutting.length > 0 && (
            <section className="cutting-reminder" role="status" aria-live="polite">
              <div className="cutting-reminder-heading">
                <div className="cutting-reminder-icon"><Scissors size={20} /></div>
                <div><span className="eyebrow">Today's reminder</span><h3>Cutting is due today</h3><p>{todayCutting.length} {todayCutting.length === 1 ? 'garment needs' : 'garments need'} cutting before delivery.</p></div>
              </div>
              <div className="cutting-reminder-list">
                {todayCutting.slice(0, 3).map(({ order, garment }) => (
                  <div key={garment.id}><strong>{customerNames.get(order.customerId) ?? 'Customer'}</strong><span>{order.slipNumber} · {garment.name}</span></div>
                ))}
                {todayCutting.length > 3 && <span className="cutting-reminder-more">+{todayCutting.length - 3} more garments</span>}
              </div>
              <button type="button" className="primary" onClick={() => navigate('/cutting')}>Open today's cutting</button>
            </section>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  )
}

import '../css/variables.css'
import '../css/base.css'
import '../css/layout.css'
import '../css/components.css'
import '../css/responsive.css'
import { sidebar, icon } from './components/sidebar.js'
import { notify } from './components/notifications.js'
import { Router } from './router.js'
import { demoCustomers, demoOrders, demoMeasurementVersions, demoSettings } from './data/demo-data.js'
import { garmentCatalogue } from './data/garment-catalogue.js'
import { formatDate, kolkataToday, addDays, cuttingDate } from './utils/dates.js'
import { apiClient } from './api/api-client.js'

export const appState = {
  authenticated: false,
  loading: false,
  customers: structuredClone(demoCustomers),
  orders: structuredClone(demoOrders),
  measurements: structuredClone(demoMeasurementVersions),
  settings: structuredClone(demoSettings),
  catalogue: structuredClone(garmentCatalogue),
  draft: null,
}

function loginPage() {
  document.querySelector('#app').innerHTML = `
    <main class="login-page">
      <form class="login-card" id="login-form" novalidate>
        <div class="login-brand"><div class="brand-mark">MM</div><div><strong>M.M Stitching</strong><span>Tailoring Studio</span></div></div>
        <h1>Admin sign in</h1>
        <p>Access the shop management workspace.</p>
        <div class="alert error" id="login-error" hidden></div>
        <label>Username or email<input name="username" autocomplete="username" placeholder="Enter username or email"></label>
        <label>Password<div class="password-input"><input name="password" type="password" autocomplete="current-password" placeholder="Enter password"><button type="button" data-action="toggle-password" aria-label="Show password">${icon('search', 17)}</button></div></label>
        <label class="remember"><input type="checkbox" name="remember"> Keep me signed in for this session</label>
        <button class="primary full" type="submit">Sign in</button>
        <small class="demo-note">Demonstration login — enter a username and password.</small>
      </form>
    </main>`
  document.querySelector('#login-form')?.addEventListener('submit', (event) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const username = String(data.get('username')).trim()
    const password = String(data.get('password'))
    const error = document.querySelector('#login-error')
    if (!username || !password) {
      error.hidden = false
      error.textContent = 'Enter both username/email and password.'
      return
    }
    appState.authenticated = true
    router.navigate('/dashboard')
  })
}

function shell(path, content) {
  document.querySelector('#app').innerHTML = `
    <div class="app-shell">
      ${sidebar(path)}
      <div class="main-shell">
        <header class="topbar"><button class="menu-button" data-action="menu" aria-label="Open menu">☰</button><h1>${pageTitle(path)}</h1><span class="demo-badge">Demonstration data</span><div class="profile"><div class="avatar">AD</div><div><strong>Shop Admin</strong><span>Authorized staff</span></div></div></header>
        <main class="content">${content}</main>
      </div>
      <div class="mobile-overlay" data-action="close-menu"></div>
    </div>`
  document.querySelectorAll('[data-action="logout"]').forEach((button) => button.addEventListener('click', () => {
    appState.authenticated = false
    loginPage()
  }))
  document.querySelectorAll('[data-action="menu"]').forEach((button) => button.addEventListener('click', () => document.querySelector('.app-shell')?.classList.add('menu-open')))
  document.querySelectorAll('[data-action="close-menu"]').forEach((button) => button.addEventListener('click', () => document.querySelector('.app-shell')?.classList.remove('menu-open')))
}

function pageTitle(path) {
  return ({
    '/dashboard': 'Dashboard',
    '/booking': 'New Booking',
    '/customers': 'Customers',
    '/orders': 'Orders',
    '/measurements': 'Measurements',
    '/cutting': 'Cutting Schedule',
    '/payments': 'Payments',
    '/settings': 'Settings',
  })[path] || 'M.M Stitching'
}

function guarded(route) {
  if (!appState.authenticated) {
    loginPage()
    return
  }
  route()
}

function dashboard() {
  guarded(() => {
    const today = kolkataToday()
    const active = appState.orders.filter((order) => !['Delivered', 'Cancelled'].includes(order.status))
    const pending = appState.orders.filter((order) => order.status === 'Pending')
    const progress = appState.orders.filter((order) => order.status === 'In Progress')
    const ready = appState.orders.filter((order) => order.status === 'Ready')
    const todayDeliveries = appState.orders.filter((order) => order.deliveryDate === today)
    const overdue = appState.orders.filter((order) => order.deliveryDate < today && !['Delivered', 'Cancelled'].includes(order.status))
    const tasks = appState.orders.flatMap((order) => order.garments.map((garment) => ({ order, garment, date: cuttingDate(order.deliveryDate) }))).filter((task) => task.garment.cuttingStatus === 'Pending')
    const overdueTasks = tasks.filter((task) => task.date < today).sort((a, b) => a.date.localeCompare(b.date))
    const todayTasks = tasks.filter((task) => task.date === today)
    const customerName = (id) => {
      const customer = appState.customers.find((item) => item.id === id)
      return customer ? `${customer.firstName} ${customer.surname}` : 'Unknown Customer'
    }
    const cards = [
      ['customers', 'Total Customers', appState.customers.length],
      ['orders', 'Total Orders', appState.orders.length],
      ['clock', 'Pending', pending.length],
      ['cutting', 'In Progress', progress.length],
      ['ready', 'Ready', ready.length],
      ['calendar', "Today's Deliveries", todayDeliveries.length],
      ['alert', 'Overdue', overdue.length],
      ['cutting', 'Overdue Cutting', overdueTasks.length],
      ['calendar', 'Active Orders', active.length],
      ['payments', 'Outstanding', `₹${appState.orders.reduce((sum, order) => sum + order.payment.balance, 0).toLocaleString('en-IN')}`],
    ]
    const taskRows = [...overdueTasks, ...todayTasks].slice(0, 5).map(({ order, garment, date }) => `
      <div class="list-row"><div class="cut-icon">${icon('cutting', 17)}</div><div class="list-main"><strong>${customerName(order.customerId)} · ${garment.name}</strong><span>${order.slipNumber} · ${formatDate(order.deliveryDate)}</span></div><span class="status ${date < today ? 'red' : 'amber'}">${date < today ? 'Overdue' : 'Due today'}</span></div>`).join('')
    const deliveryRows = todayDeliveries.map((order) => `<div class="list-row"><div class="initial-avatar">${customerName(order.customerId).charAt(0)}</div><div class="list-main"><strong>${customerName(order.customerId)}</strong><span>${order.slipNumber} · ${order.garments.map((garment) => garment.name).join(', ')}</span></div><span class="status amber">${order.status}</span></div>`).join('')
    const recentRows = [...appState.orders].sort((a, b) => b.bookingDate.localeCompare(a.bookingDate)).slice(0, 6).map((order) => `<tr><td><strong>${order.slipNumber}</strong></td><td>${customerName(order.customerId)}</td><td>${order.garments.map((garment) => garment.name).join(', ')}</td><td>${formatDate(order.deliveryDate)}</td><td><span class="status ${order.status === 'Ready' ? 'green' : 'amber'}">${order.status}</span></td></tr>`).join('')
    shell('/dashboard', `
      <div class="page">
        <section class="welcome"><div><span class="eyebrow">Good day</span><h2>Manage today's tailoring work</h2><p>${formatDate(today)} · ${appState.settings.shopName}</p></div><div class="quick-actions"><button class="primary" data-route="/booking">+ New Customer / Booking</button><button class="secondary" data-route="/customers">${icon('users', 17)} Customers</button></div></section>
        <section class="summary-grid">${cards.map(([key, label, value]) => `<article class="summary-card"><div class="summary-icon ${key === 'alert' ? 'red' : key === 'payments' ? 'gold' : 'blue'}">${icon(key === 'orders' ? 'orders' : key === 'customers' ? 'users' : key === 'ready' ? 'ready' : key === 'clock' ? 'clock' : key === 'cutting' ? 'cutting' : key === 'calendar' ? 'calendar' : key === 'payments' ? 'payments' : 'dashboard', 18)}</div><div><span>${label}</span><strong>${value}</strong></div></article>`).join('')}</section>
        <div class="dashboard-grid">
          <section class="panel"><div class="panel-header"><div><span class="eyebrow">Workshop priority</span><h3>Cutting Tasks</h3></div><button class="text-button" data-route="/cutting">Open schedule</button></div>${taskRows || '<div class="empty-inline">No pending cutting tasks.</div>'}</section>
          <section class="panel"><div class="panel-header"><div><span class="eyebrow">Today</span><h3>Delivery List</h3></div><button class="text-button" data-route="/orders">View all</button></div>${deliveryRows || '<div class="empty-inline">No deliveries scheduled today.</div>'}</section>
          <section class="panel wide"><div class="panel-header"><div><span class="eyebrow">Latest activity</span><h3>Recent Bookings</h3></div></div><div class="table-wrap"><table><thead><tr><th>Slip</th><th>Customer</th><th>Garments</th><th>Delivery</th><th>Status</th></tr></thead><tbody>${recentRows}</tbody></table></div></section>
        </div>
      </div>`)
  })
}

const routes = [
  { path: '/dashboard', render: dashboard },
  { path: '/booking', render: () => import('./modules/bookings.js').then(({ renderBooking }) => guarded(() => renderBooking(shell))) },
  { path: '/customers', render: () => import('./modules/customers.js').then(({ renderCustomers }) => guarded(() => renderCustomers(shell))) },
  { path: '/orders', render: () => import('./modules/orders.js').then(({ renderOrders }) => guarded(() => renderOrders(shell))) },
  { path: '/measurements', render: () => import('./modules/measurements.js').then(({ renderMeasurements }) => guarded(() => renderMeasurements(shell))) },
  { path: '/cutting', render: () => import('./modules/cutting.js').then(({ renderCutting }) => guarded(() => renderCutting(shell))) },
  { path: '/payments', render: () => import('./modules/payments.js').then(({ renderPayments }) => guarded(() => renderPayments(shell))) },
  { path: '/settings', render: () => import('./modules/settings.js').then(({ renderSettings }) => guarded(() => renderSettings(shell))) },
]

const router = new Router(document.querySelector('#app'), routes)

document.addEventListener('click', (event) => {
  const passwordButton = event.target.closest('[data-action="toggle-password"]')
  if (passwordButton) {
    const input = passwordButton.parentElement.querySelector('input')
    input.type = input.type === 'password' ? 'text' : 'password'
    passwordButton.setAttribute('aria-label', input.type === 'password' ? 'Show password' : 'Hide password')
  }
})

if (location.pathname === '/' || location.pathname === '/login') {
  loginPage()
} else {
  router.render()
}

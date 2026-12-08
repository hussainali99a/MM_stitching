export function icon(name, size = 18) {
  const icons = {
    dashboard: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    booking: '<path d="M12 5v14M5 12h14"/><rect x="3" y="3" width="18" height="18" rx="3"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    orders: '<path d="M16 4h2a2 2 0 0 1 2 2v14H4V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M8 10h8M8 14h8M8 18h5"/>',
    ruler: '<path d="M4 14l10-10 6 6-10 10H4z"/><path d="M8 16l2-2M11 13l2-2M14 10l2-2"/>',
    cutting: '<circle cx="6" cy="7" r="3"/><circle cx="6" cy="17" r="3"/><path d="M8.5 8.5l9.5 9.5M8.5 15.5l9.5-9.5M14 12l4-4"/>',
    payments: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M16 15h2"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-1.42 1.42-.06-.06A1.7 1.7 0 0 0 16.44 18a1.7 1.7 0 0 0-1 .6V19H13v-.4a1.7 1.7 0 0 0-1-.6 1.7 1.7 0 0 0-1.88.34l-.06.06-1.42-1.42.06-.06A1.7 1.7 0 0 0 9 16.44a1.7 1.7 0 0 0-.6-1H8v-2.44h.4a1.7 1.7 0 0 0 .6-1 1.7 1.7 0 0 0-.34-1.88l-.06-.06 1.42-1.42.06.06A1.7 1.7 0 0 0 11.56 7a1.7 1.7 0 0 0 1-.6V6h2.44v.4a1.7 1.7 0 0 0 1 .6 1.7 1.7 0 0 0 1.88-.34l.06-.06 1.42 1.42-.06.06A1.7 1.7 0 0 0 21 9.56a1.7 1.7 0 0 0 .6 1H22v2.44h-.4a1.7 1.7 0 0 0-.6 1z"/>',
    logout: '<path d="M10 17l5-5-5-5M15 12H3"/><path d="M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.dashboard}</svg>`
}

export function sidebar(path) {
  const items = [
    ['dashboard', 'Dashboard', '/dashboard'],
    ['booking', 'New Booking', '/booking'],
    ['users', 'Customers', '/customers'],
    ['orders', 'Orders', '/orders'],
    ['ruler', 'Measurements', '/measurements'],
    ['cutting', 'Cutting Schedule', '/cutting'],
    ['payments', 'Payments', '/payments'],
    ['settings', 'Settings', '/settings'],
  ]
  return `
    <aside class="sidebar">
      <div class="brand"><div class="brand-mark">MM</div><div class="brand-copy"><strong>M.M Stitching</strong><span>Tailoring Studio</span></div></div>
      <nav class="side-nav" aria-label="Main navigation">
        ${items.map(([key, label, route]) => `<button class="nav-item ${path === route ? 'active' : ''}" data-route="${route}">${icon(key)}<span>${label}</span></button>`).join('')}
      </nav>
      <button class="nav-item sidebar-logout" data-action="logout">${icon('logout')}<span>Logout</span></button>
    </aside>`
}

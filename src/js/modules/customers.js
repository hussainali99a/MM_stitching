import { appState } from '../app.js'
import { formatDate } from '../utils/dates.js'
import { icon } from '../components/sidebar.js'
import { notify } from '../components/notifications.js'

export function renderCustomers(shell) {
  let search = ''
  let editingId = null

  function customerName(customer) {
    return `${customer.firstName} ${customer.surname}`
  }

  function render() {
    const term = search.trim().toLowerCase()
    const customers = appState.customers.filter((customer) =>
      !term || customerName(customer).toLowerCase().includes(term) || customer.mobile.includes(term))

    const rows = customers.map((customer) => {
      const orders = appState.orders.filter((order) => order.customerId === customer.id)
      const balance = orders.reduce((sum, order) => sum + order.payment.balance, 0)
      return `<tr>
        <td><div class="customer-cell"><div class="initial-avatar">${customer.firstName.charAt(0)}${customer.surname.charAt(0)}</div><div><strong>${customerName(customer)}</strong><span class="cell-sub">${customer.mobile}</span></div></div></td>
        <td>${customer.address || '—'}</td><td>${orders.length}</td><td>₹${balance.toLocaleString('en-IN')}</td>
        <td><div class="action-buttons"><button class="icon-button" data-action="profile" data-id="${customer.id}" aria-label="Open ${customerName(customer)}">${icon('search', 16)}</button><button class="icon-button" data-action="edit" data-id="${customer.id}" aria-label="Edit customer">${icon('booking', 16)}</button><button class="icon-button" data-action="book" data-id="${customer.id}" aria-label="Create booking">+</button></div></td>
      </tr>`
    }).join('')

    shell('/customers', `<div class="page">
      <div class="page-heading"><div><span class="eyebrow">Customer directory</span><h2>Customers</h2></div><button class="primary" data-action="add">+ New Customer</button></div>
      <section class="panel">
        <div class="filter-row"><div class="search-box">${icon('search', 17)}<input id="customer-search" value="${search}" placeholder="Search name or mobile number"></div><span class="result-count">${customers.length} customer${customers.length === 1 ? '' : 's'}</span></div>
        ${customers.length ? `<div class="table-wrap"><table><thead><tr><th>Customer</th><th>Address</th><th>Orders</th><th>Balance</th><th>Actions</th></tr></thead><tbody>${rows}</tbody></table></div>` : `<div class="empty-state"><h3>No customers found</h3><p>Try another name or mobile number.</p></div>`}
      </section>
      ${editingId ? customerModal(editingId) : ''}
    </div>`)

    document.querySelector('#customer-search')?.addEventListener('input', (event) => {
      search = event.target.value
      render()
      const input = document.querySelector('#customer-search')
      input?.focus()
      input?.setSelectionRange(search.length, search.length)
    })
  }

  function customerModal(id = null) {
    const customer = id ? appState.customers.find((item) => item.id === id) : null
    return `<div class="modal-backdrop" data-action="close-modal"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="customer-modal-title"><div class="modal-header"><h3 id="customer-modal-title">${customer ? 'Edit Customer' : 'New Customer'}</h3><button class="icon-button" data-action="close-modal" aria-label="Close">×</button></div>
      <form id="customer-form" class="form-grid three">
        <label>First name *<input name="firstName" value="${customer?.firstName || ''}" required></label>
        <label>Surname *<input name="surname" value="${customer?.surname || ''}" required></label>
        <label>Mobile number *<input name="mobile" value="${customer?.mobile || ''}" inputmode="tel" required></label>
        <label class="wide-field">Address<textarea name="address" rows="3">${customer?.address || ''}</textarea></label>
        <div class="modal-actions wide-field"><button type="button" class="secondary" data-action="close-modal">Cancel</button><button type="submit" class="primary">Save Customer</button></div>
      </form></div></div>`
  }

  render()

  document.addEventListener('click', function handler(event) {
    const action = event.target.closest('[data-action]')
    if (!action) return
    if (action.dataset.action === 'add') {
      editingId = ''
      render()
    } else if (action.dataset.action === 'edit') {
      editingId = action.dataset.id
      render()
    } else if (action.dataset.action === 'close-modal') {
      editingId = null
      render()
    } else if (action.dataset.action === 'profile') {
      showProfile(action.dataset.id)
    } else if (action.dataset.action === 'book') {
      history.pushState({}, '', `/booking?customer=${action.dataset.id}`)
      window.dispatchEvent(new PopStateEvent('popstate'))
    }
  })

  function showProfile(id) {
    const customer = appState.customers.find((item) => item.id === id)
    if (!customer) return
    const orders = appState.orders.filter((order) => order.customerId === id)
    const measurements = appState.measurements.filter((version) => version.customerId === id)
    shell('/customers', `<div class="page"><button class="back-button" data-route="/customers">← Back to Customers</button>
      <section class="profile-header"><div class="profile-avatar">${customer.firstName.charAt(0)}${customer.surname.charAt(0)}</div><div><h2>${customerName(customer)}</h2><p>${customer.mobile} · ${customer.address || 'Address not recorded'}</p></div><div class="heading-actions"><button class="primary" data-action="book-profile" data-id="${customer.id}">New Booking</button></div></section>
      <div class="profile-stats"><div><span>Orders</span><strong>${orders.length}</strong></div><div><span>Balance due</span><strong>₹${orders.reduce((sum, order) => sum + order.payment.balance, 0).toLocaleString('en-IN')}</strong></div><div><span>Measurement versions</span><strong>${measurements.length}</strong></div></div>
      <section class="panel"><div class="panel-header"><div><span class="eyebrow">History</span><h3>Previous Orders</h3></div></div>${orders.length ? orders.map((order) => `<div class="history-row"><div><strong>${order.slipNumber}</strong><span>${formatDate(order.bookingDate)} → ${formatDate(order.deliveryDate)}</span></div><span>${order.garments.map((garment) => garment.name).join(', ')}</span><span class="status amber">${order.status}</span></div>`).join('') : '<div class="empty-inline">No previous orders.</div>'}</section>
      <section class="panel profile-panel"><div class="panel-header"><div><span class="eyebrow">Versions</span><h3>Measurement History</h3></div></div>${measurements.length ? measurements.map((version) => `<div class="history-row"><div><strong>${version.garmentName}</strong><span>${formatDate(version.createdAt)} · ${version.unit}</span></div><span>${version.fields.map((field) => `${field.label}: ${field.value}`).join(' · ')}</span><button class="text-button" data-action="reuse" data-id="${version.id}">Reuse</button></div>`).join('') : '<div class="empty-inline">No saved measurement versions.</div>'}</section>
    </div>`)
  }

  document.addEventListener('submit', (event) => {
    if (event.target.id !== 'customer-form') return
    event.preventDefault()
    const data = new FormData(event.target)
    const firstName = String(data.get('firstName')).trim()
    const surname = String(data.get('surname')).trim()
    const mobile = String(data.get('mobile')).trim()
    if (!firstName || !surname || !/^\d{10}$/.test(mobile)) {
      notify('First name, surname and a 10-digit mobile number are required.', 'error')
      return
    }
    if (editingId) {
      const customer = appState.customers.find((item) => item.id === editingId)
      Object.assign(customer, { firstName, surname, mobile, address: String(data.get('address')).trim() })
      notify('Customer updated.')
    } else {
      appState.customers.unshift({ id: `c${Date.now()}`, firstName, surname, mobile, address: String(data.get('address')).trim() })
      notify('Customer created.')
    }
    editingId = null
    render()
  })

  document.addEventListener('click', (event) => {
    const action = event.target.closest('[data-action]')
    if (action?.dataset.action === 'book-profile' || action?.dataset.action === 'reuse') {
      const route = action.dataset.action === 'reuse'
        ? `/booking?customer=${action.dataset.id ? appState.measurements.find((item) => item.id === action.dataset.id)?.customerId : ''}&measurement=${action.dataset.id}`
        : `/booking?customer=${action.dataset.id}`
      history.pushState({}, '', route)
      window.dispatchEvent(new PopStateEvent('popstate'))
    }
  })
}

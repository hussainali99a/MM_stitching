import { appState } from '../app.js'
import { formatDate } from '../utils/dates.js'
import { notify } from '../components/notifications.js'

export function renderOrders(shell) {
  let status = ''
  let search = ''
  let selectedOrder = null

  function render() {
    const term = search.toLowerCase()
    const orders = appState.orders.filter((order) => {
      const customer = appState.customers.find((item) => item.id === order.customerId)
      const customerName = customer ? `${customer.firstName} ${customer.surname}` : ''
      return (!status || order.status === status) && (!term || order.slipNumber.toLowerCase().includes(term) || customerName.toLowerCase().includes(term))
    })
    const rows = orders.map((order) => {
      const customer = appState.customers.find((item) => item.id === order.customerId)
      return `<tr><td><strong>${order.slipNumber}</strong></td><td>${customer ? `${customer.firstName} ${customer.surname}` : 'Unknown'}</td><td>${order.garments.map((garment) => `${garment.name} × ${garment.quantity}`).join(', ')}</td><td>${formatDate(order.bookingDate)}</td><td>${formatDate(order.deliveryDate)}</td><td><select class="status-select" data-action="change-status" data-id="${order.id}">${['Pending','In Progress','Ready','Delivered','Cancelled'].map((item) => `<option ${order.status === item ? 'selected' : ''}>${item}</option>`).join('')}</select></td><td>₹${order.payment.total} <span class="cell-sub">Due ₹${order.payment.balance}</span></td><td><button class="icon-button" data-action="details" data-id="${order.id}" aria-label="View order">•••</button></td></tr>`
    }).join('')
    shell('/orders', `<div class="page">
      <div class="page-heading"><div><span class="eyebrow">Order management</span><h2>Orders</h2></div><button class="primary" data-route="/booking">+ New Booking</button></div>
      <section class="panel"><div class="filter-row"><div class="search-box"><span>⌕</span><input id="order-search" value="${search}" placeholder="Search slip or customer"></div><select id="order-status"><option value="">All statuses</option>${['Pending','In Progress','Ready','Delivered','Cancelled'].map((item) => `<option ${status === item ? 'selected' : ''}>${item}</option>`).join('')}</select></div>
      ${orders.length ? `<div class="table-wrap"><table><thead><tr><th>Slip</th><th>Customer</th><th>Garments</th><th>Booked</th><th>Delivery</th><th>Status</th><th>Amount</th><th>Details</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<div class="empty-state"><h3>No orders found</h3><p>Adjust the filters or create a new booking.</p></div>'}</section>
      ${selectedOrder ? orderModal(selectedOrder) : ''}
    </div>`)
  }

  function orderModal(order) {
    const customer = appState.customers.find((item) => item.id === order.customerId)
    return `<div class="modal-backdrop" data-action="close-modal"><div class="modal" role="dialog" aria-modal="true"><div class="modal-header"><h3>${order.slipNumber} — Order Details</h3><button class="icon-button" data-action="close-modal">×</button></div>
      <div class="form-grid three"><div><span class="eyebrow">Customer</span><strong>${customer ? `${customer.firstName} ${customer.surname}` : 'Unknown'}</strong></div><div><span class="eyebrow">Booking</span><strong>${formatDate(order.bookingDate)}</strong></div><label>Delivery date<input type="date" id="edit-delivery-date" value="${order.deliveryDate}"></label></div>
      <h4>Garments & measurements</h4>${order.garments.map((garment) => `<div class="order-garment"><strong>${garment.name} × ${garment.quantity}</strong><span>${garment.mode} · ${garment.unit} · ${garment.fitting}</span><p>${garment.fields.map((field) => `${field.label}: ${field.value || '—'}`).join(' · ')}</p><p><strong>Instructions:</strong> ${garment.instructions || 'None'}</p></div>`).join('')}
      <div class="payment-summary"><div><span>Order total</span><strong>₹${order.payment.total}</strong></div><label>Advance paid<div class="currency-input"><span>₹</span><input id="edit-advance" type="number" min="0" value="${order.payment.advance}"></div></label><div><span>Balance</span><strong id="edit-balance">₹${order.payment.balance}</strong></div></div>
      <div class="modal-actions"><button class="secondary" data-action="close-modal">Cancel</button><button class="primary" data-action="save-order" data-id="${order.id}">Save Changes</button></div>
    </div></div>`
  }

  render()
  document.querySelector('#order-search')?.addEventListener('input', (event) => { search = event.target.value; render() })
  document.querySelector('#order-status')?.addEventListener('change', (event) => { status = event.target.value; render() })
  document.addEventListener('change', (event) => {
    if (event.target.dataset.action === 'change-status') {
      const order = appState.orders.find((item) => item.id === event.target.dataset.id)
      if (order) { order.status = event.target.value; notify(`Order ${order.slipNumber} changed to ${order.status}.`) }
    }
  })
  document.addEventListener('click', (event) => {
    const action = event.target.closest('[data-action]')
    if (!action) return
    if (action.dataset.action === 'details') { selectedOrder = appState.orders.find((item) => item.id === action.dataset.id); render() }
    if (action.dataset.action === 'close-modal') { selectedOrder = null; render() }
    if (action.dataset.action === 'save-order') {
      const order = appState.orders.find((item) => item.id === action.dataset.id)
      const delivery = document.querySelector('#edit-delivery-date')?.value
      const advance = Number(document.querySelector('#edit-advance')?.value) || 0
      if (order) {
        order.deliveryDate = delivery || order.deliveryDate
        order.payment.advance = Math.min(advance, order.payment.total)
        order.payment.balance = Math.max(0, order.payment.total - order.payment.advance)
        order.payment.status = order.payment.balance === 0 ? 'Paid' : order.payment.advance > 0 ? 'Partial' : 'Pending'
        notify(`Order ${order.slipNumber} updated.`)
      }
      selectedOrder = null
      render()
    }
  })
  document.addEventListener('input', (event) => {
    if (event.target.id !== 'edit-advance') return
    const order = selectedOrder
    if (!order) return
    const advance = Math.min(Number(event.target.value) || 0, order.payment.total)
    document.querySelector('#edit-balance') && (document.querySelector('#edit-balance').textContent = `₹${Math.max(0, order.payment.total - advance)}`)
  })
}

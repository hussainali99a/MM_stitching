import { appState } from '../app.js'
import { formatDate } from '../utils/dates.js'
import { notify } from '../components/notifications.js'

export function renderPayments(shell) {
  let search = ''
  let status = ''

  function render() {
    const term = search.toLowerCase()
    const rows = appState.orders.filter((order) => {
      const customer = appState.customers.find((item) => item.id === order.customerId)
      const name = customer ? `${customer.firstName} ${customer.surname}` : ''
      return (!term || order.slipNumber.toLowerCase().includes(term) || name.toLowerCase().includes(term)) &&
        (!status || order.payment.status === status)
    }).map((order) => {
      const customer = appState.customers.find((item) => item.id === order.customerId)
      const label = order.payment.status === 'Paid' ? 'Paid' : order.payment.status === 'Partial' ? 'Partial' : 'Unpaid'
      const tone = label === 'Paid' ? 'green' : label === 'Partial' ? 'amber' : 'gray'
      return `<tr><td><strong>${order.slipNumber}</strong><span class="cell-sub">${formatDate(order.bookingDate)}</span></td><td>${customer ? `${customer.firstName} ${customer.surname}` : 'Unknown'}<span class="cell-sub">${customer?.mobile || '—'}</span></td><td>₹${order.payment.total}</td><td>₹${order.payment.advance}</td><td><strong>₹${order.payment.balance}</strong></td><td><span class="status ${tone}">${label}</span></td><td><button class="secondary small" data-action="record-payment" data-id="${order.id}">Record Payment</button></td></tr>`
    }).join('')

    const outstanding = appState.orders.reduce((sum, order) => sum + (order.status === 'Cancelled' ? 0 : order.payment.balance), 0)
    const received = appState.orders.reduce((sum, order) => sum + order.payment.advance, 0)
    shell('/payments', `<div class="page">
      <div class="page-heading"><div><span class="eyebrow">Accounts</span><h2>Payments</h2></div></div>
      <section class="summary-grid five"><article class="summary-card"><div class="summary-icon gold">₹</div><div><span>Advance Received</span><strong>₹${received}</strong></div></article><article class="summary-card"><div class="summary-icon red">₹</div><div><span>Outstanding Balance</span><strong>₹${outstanding}</strong></div></article><article class="summary-card"><div class="summary-icon green">✓</div><div><span>Paid Orders</span><strong>${appState.orders.filter((order) => order.payment.status === 'Paid').length}</strong></div></article><article class="summary-card"><div class="summary-icon amber">%</div><div><span>Partial Orders</span><strong>${appState.orders.filter((order) => order.payment.status === 'Partial').length}</strong></div></article><article class="summary-card"><div class="summary-icon blue">—</div><div><span>Unpaid Orders</span><strong>${appState.orders.filter((order) => order.payment.status === 'Pending').length}</strong></div></article></section>
      <section class="panel"><div class="filter-row"><div class="search-box"><span>⌕</span><input id="payment-search" value="${search}" placeholder="Search slip or customer"></div><select id="payment-status"><option value="">All payment statuses</option>${['Paid','Partial','Pending'].map((item) => `<option ${status === item ? 'selected' : ''} value="${item}">${item}</option>`).join('')}</select></div>${rows ? `<div class="table-wrap"><table><thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Advance</th><th>Balance</th><th>Status</th><th>Action</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<div class="empty-state"><h3>No payment records</h3><p>Adjust search or payment status filters.</p></div>'}</section>
    </div>`)
  }

  render()
  document.querySelector('#payment-search')?.addEventListener('input', (event) => { search = event.target.value; render() })
  document.querySelector('#payment-status')?.addEventListener('change', (event) => { status = event.target.value; render() })
  document.addEventListener('click', (event) => {
    const action = event.target.closest('[data-action="record-payment"]')
    if (!action) return
    const order = appState.orders.find((item) => item.id === action.dataset.id)
    if (!order) return
    const amount = window.prompt(`Record additional payment for ${order.slipNumber}. Balance: ₹${order.payment.balance}`, '0')
    const payment = Number(amount)
    if (!Number.isFinite(payment) || payment <= 0) return
    order.payment.advance = Math.min(order.payment.total, order.payment.advance + payment)
    order.payment.balance = Math.max(0, order.payment.total - order.payment.advance)
    order.payment.status = order.payment.balance === 0 ? 'Paid' : 'Partial'
    notify(`Payment recorded for ${order.slipNumber}.`)
    render()
  })
}

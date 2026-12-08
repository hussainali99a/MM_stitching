import { appState } from '../app.js'
import { cuttingDate, formatDate, kolkataToday } from '../utils/dates.js'
import { notify } from '../components/notifications.js'

export function renderCutting(shell) {
  const today = kolkataToday()
  function render() {
    const tasks = appState.orders.flatMap((order) => order.status === 'Cancelled' ? [] : order.garments.map((garment) => ({
      order, garment, date: cuttingDate(order.deliveryDate),
    }))).filter((task) => task.garment.cuttingStatus === 'Pending')
    const completed = appState.orders.flatMap((order) => order.status === 'Cancelled' ? [] : order.garments.filter((garment) => garment.cuttingStatus === 'Completed').map((garment) => ({ order, garment, date: cuttingDate(order.deliveryDate) })))
    const overdue = tasks.filter((task) => task.date < today).sort((a, b) => a.date.localeCompare(b.date))
    const todayTasks = tasks.filter((task) => task.date === today)
    const upcoming = tasks.filter((task) => task.date > today).sort((a, b) => a.date.localeCompare(b.date))

    function rows(items) {
      return items.length ? items.map(({ order, garment, date }) => {
        const customer = appState.customers.find((item) => item.id === order.customerId)
        return `<div class="cutting-row"><div><span class="cutting-name">${customer ? `${customer.firstName} ${customer.surname}` : 'Unknown'}</span><span class="cell-sub">${customer?.mobile || '—'}</span></div><div><strong>${garment.name}</strong><span class="cell-sub">${order.slipNumber}</span></div><div><span>${formatDate(order.deliveryDate)}</span><span class="cell-sub">Delivery</span></div><div><strong>${formatDate(date)}</strong><span class="cell-sub">Cutting date</span></div><div><button class="secondary" data-action="complete-cutting" data-order="${order.id}" data-garment="${garment.id}">Mark Completed</button></div></div>`
      }).join('') : '<div class="empty-inline">No tasks in this section.</div>'
    }

    shell('/cutting', `<div class="page">
      <div class="page-heading"><div><span class="eyebrow">Daily workshop</span><h2>Cutting Schedule</h2></div><span class="status amber">${tasks.length} pending</span></div>
      <section class="panel cutting-section"><div class="panel-header"><div><span class="eyebrow">Priority 1</span><h3>Overdue</h3></div><span class="status red">${overdue.length}</span></div>${rows(overdue)}</section>
      <section class="panel cutting-section"><div class="panel-header"><div><span class="eyebrow">Priority 2</span><h3>Today</h3></div><span class="status amber">${todayTasks.length}</span></div>${rows(todayTasks)}</section>
      <section class="panel cutting-section"><div class="panel-header"><div><span class="eyebrow">Priority 3</span><h3>Upcoming</h3></div><span class="status gray">${upcoming.length}</span></div>${rows(upcoming)}</section>
      <section class="panel cutting-section"><div class="panel-header"><div><span class="eyebrow">Archive</span><h3>Completed</h3></div><span class="status green">${completed.length}</span></div>${completed.length ? completed.map(({ order, garment, date }) => {
        const customer = appState.customers.find((item) => item.id === order.customerId)
        return `<div class="cutting-row completed"><div><strong>${customer ? `${customer.firstName} ${customer.surname}` : 'Unknown'}</strong></div><div><strong>${garment.name}</strong><span class="cell-sub">${order.slipNumber}</span></div><div>${formatDate(date)}</div><div><span class="status green">Completed</span></div></div>`
      }).join('') : '<div class="empty-inline">No completed tasks.</div>'}</section>
    </div>`)
  }

  render()
  document.addEventListener('click', (event) => {
    const action = event.target.closest('[data-action="complete-cutting"]')
    if (!action) return
    const order = appState.orders.find((item) => item.id === action.dataset.order)
    const garment = order?.garments.find((item) => item.id === action.dataset.garment)
    if (garment) {
      garment.cuttingStatus = 'Completed'
      notify(`${garment.name} marked cutting completed.`)
      render()
    }
  })
}

import { useNavigate } from 'react-router-dom'
import { Plus, Users, ClipboardList, Clock3, AlertTriangle, CheckCircle2, IndianRupee, CalendarDays, Scissors } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { addDays, cuttingDateForDelivery, formatDate, kolkataToday } from '../utils/dates'

export default function Dashboard() {
  const { customers, orders } = useApp()
  const navigate = useNavigate()
  const today = kolkataToday()
  const active = orders.filter((order) => !['Delivered', 'Cancelled'].includes(order.status))
  const pending = orders.filter((order) => order.status === 'Pending')
  const todayDeliveries = orders.filter((order) => order.deliveryDate === today && order.status !== 'Cancelled')
  const overdueDeliveries = orders.filter((order) => order.deliveryDate < today && !['Delivered', 'Cancelled'].includes(order.status))
  const ready = orders.filter((order) => order.status === 'Ready')
  const inProgress = orders.filter((order) => order.status === 'In Progress')
  const cuttingTasks = orders.flatMap((order) => order.status === 'Cancelled' ? [] : order.garments.map((garment) => ({ order, garment, date: cuttingDateForDelivery(order.deliveryDate) })))
  const pendingCutting = cuttingTasks.filter((task) => task.garment.cuttingStatus === 'Pending')
  const overdueCutting = pendingCutting.filter((task) => task.date < today).sort((a, b) => a.date.localeCompare(b.date))
  const todayCutting = pendingCutting.filter((task) => task.date === today)
  const outstanding = orders.reduce((sum, order) => sum + (order.status !== 'Cancelled' ? order.payment.balance : 0), 0)

  const cards = [
    { label: 'Total Customers', value: customers.length, icon: Users, tone: 'blue' },
    { label: 'Active Orders', value: active.length, icon: ClipboardList, tone: 'gold' },
    { label: 'Total Orders', value: orders.length, icon: ClipboardList, tone: 'blue' },
    { label: 'Pending Orders', value: pending.length, icon: Clock3, tone: 'amber' },
    { label: 'In Progress', value: inProgress.length, icon: Scissors, tone: 'blue' },
    { label: "Today's Deliveries", value: todayDeliveries.length, icon: CalendarDays, tone: 'blue' },
    { label: 'Overdue Deliveries', value: overdueDeliveries.length, icon: AlertTriangle, tone: 'red' },
    { label: 'Overdue Cutting', value: overdueCutting.length, icon: AlertTriangle, tone: 'red' },
    { label: 'Ready Orders', value: ready.length, icon: CheckCircle2, tone: 'green' },
    { label: 'Outstanding', value: `₹${outstanding.toLocaleString('en-IN')}`, icon: IndianRupee, tone: 'gold' },
  ]

  const customerName = (customerId: string) => {
    const customer = customers.find((item) => item.id === customerId)
    return customer ? `${customer.firstName} ${customer.surname}` : 'Unknown'
  }

  return (
    <div className="page">
      <section className="welcome">
        <div><span className="eyebrow">Good day</span><h2>Manage today’s tailoring work</h2><p>{formatDate(today)} · M.M Stitching Shop</p></div>
        <div className="quick-actions">
          <button className="primary" onClick={() => navigate('/booking')}><Plus size={18} />New Customer / Booking</button>
          <button className="secondary" onClick={() => navigate('/customers')}><Users size={18} />Old Customers</button>
        </div>
      </section>

      <section className="summary-grid" aria-label="Business summary">
        {cards.map(({ label, value, icon: Icon, tone }) => (
          <article className="summary-card" key={label}><div className={`summary-icon ${tone}`}><Icon size={19} /></div><div><span>{label}</span><strong>{value}</strong></div></article>
        ))}
      </section>

      <div className="dashboard-grid">
        <section className="panel cutting-priority-panel">
          <div className="panel-header"><div><span className="eyebrow">Workshop priority</span><h3>Cutting Tasks</h3></div><button className="text-button" onClick={() => navigate('/cutting')}>Open schedule</button></div>
          {[...overdueCutting.slice(0, 3), ...todayCutting.slice(0, Math.max(0, 3 - overdueCutting.length))].length ? [...overdueCutting.slice(0, 3), ...todayCutting.slice(0, Math.max(0, 3 - overdueCutting.length))].map(({ order, garment, date }) => (
            <div className="list-row" key={`${order.id}-${garment.id}`}><div className={`cut-icon ${date < today ? 'overdue' : 'due-today'}`}><Scissors size={17} /></div><div className="list-main"><strong>{customerName(order.customerId)} · {garment.name}</strong><span>{order.slipNumber} · delivery {formatDate(order.deliveryDate)}</span></div><span className={`status ${date < today ? 'red' : 'amber'}`}>{date < today ? `Overdue · ${formatDate(date)}` : 'Due today'}</span></div>
          )) : <div className="empty-inline">No pending cutting tasks today. <span>{pendingCutting.length} upcoming</span></div>}
        </section>
        <section className="panel">
          <div className="panel-header"><div><span className="eyebrow">Today</span><h3>Delivery List</h3></div><button className="text-button" onClick={() => navigate('/orders')}>View all</button></div>
          {todayDeliveries.length ? todayDeliveries.map((order) => (
            <div className="list-row" key={order.id}><div className="initial-avatar">{customerName(order.customerId).charAt(0)}</div><div className="list-main"><strong>{customerName(order.customerId)}</strong><span>{order.slipNumber} · {order.garments.map((g) => g.name).join(', ')}</span></div><span className="status amber">{order.status}</span></div>
          )) : <div className="empty-inline">No deliveries scheduled today.</div>}
        </section>

        <section className="panel wide">
          <div className="panel-header"><div><span className="eyebrow">Latest activity</span><h3>Recent Bookings</h3></div></div>
          <div className="table-wrap"><table><thead><tr><th>Slip No.</th><th>Customer</th><th>Garments</th><th>Delivery</th><th>Status</th></tr></thead><tbody>
            {[...orders].sort((a, b) => b.bookingDate.localeCompare(a.bookingDate)).slice(0, 5).map((order) => (
              <tr key={order.id}><td><strong>{order.slipNumber}</strong></td><td>{customerName(order.customerId)}</td><td>{order.garments.map((g) => g.name).join(', ')}</td><td>{formatDate(order.deliveryDate)}</td><td><span className={`status ${order.status === 'Ready' ? 'green' : order.status === 'Cancelled' ? 'gray' : 'amber'}`}>{order.status}</span></td></tr>
            ))}
          </tbody></table></div>
        </section>

        <section className="panel">
          <div className="panel-header"><div><span className="eyebrow">Next 7 days</span><h3>Upcoming Deliveries</h3></div></div>
          {orders.filter((order) => order.deliveryDate >= today && order.deliveryDate <= addDays(today, 7) && order.status !== 'Cancelled').slice(0, 4).map((order) => (
            <div className="list-row" key={order.id}><div className="date-box"><strong>{order.deliveryDate.slice(-2)}</strong><span>{formatDate(order.deliveryDate).split(' ')[1]}</span></div><div className="list-main"><strong>{customerName(order.customerId)}</strong><span>{order.slipNumber}</span></div></div>
          ))}
        </section>
      </div>
    </div>
  )
}

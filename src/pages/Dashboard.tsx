import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Users, ClipboardList, Clock3, AlertTriangle, Scissors, CheckCircle2, IndianRupee, CalendarDays } from 'lucide-react'
import { useApp } from '../context/appContext'
import { addDays, formatDate, formatDateTime, kolkataToday } from '../utils/dates'

export default function Dashboard() {
  const { customers, orders } = useApp()
  const navigate = useNavigate()
  const [clockNow, setClockNow] = useState(() => new Date())
  const [upcomingFrom, setUpcomingFrom] = useState(() => (
    window.localStorage.getItem('mm-upcoming-from') || kolkataToday()
  ))
  const [upcomingDays, setUpcomingDays] = useState(() => (
    Math.max(1, Number(window.localStorage.getItem('mm-upcoming-days') || '7'))
  ))
  const today = kolkataToday()
  const clockTime = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(clockNow)

  useEffect(() => {
    const timer = window.setInterval(() => setClockNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  useEffect(() => {
    window.localStorage.setItem('mm-upcoming-from', upcomingFrom)
  }, [upcomingFrom])
  useEffect(() => {
    window.localStorage.setItem('mm-upcoming-days', String(upcomingDays))
  }, [upcomingDays])
  const active = orders.filter((order) => !['Delivered', 'Cancelled'].includes(order.status))
  const pending = orders.filter((order) => order.status === 'Pending')
  const delivered = orders
    .filter((order) => order.status === 'Delivered')
    .sort((a, b) => b.bookingDate.localeCompare(a.bookingDate))
  const todayDeliveries = orders.filter((order) => order.deliveryDate === today && !['Cancelled', 'Delivered'].includes(order.status))
  const overdueDeliveries = orders.filter((order) => order.deliveryDate < today && !['Delivered', 'Cancelled'].includes(order.status))
  const allTasks = active.flatMap((order) => order.garments
    .filter((garment) => garment.cuttingScheduled !== false || order.cuttingDate <= today)
    .map((garment) => ({ order, garment })))
  const todayCutting = allTasks.filter(({ order, garment }) => order.cuttingDate === today && garment.cuttingStatus === 'Pending')
  const overdueCutting = allTasks.filter(({ order, garment }) => order.cuttingDate < today && garment.cuttingStatus === 'Pending' && order.status !== 'Cancelled')
  const ready = orders.filter((order) => order.status === 'Ready')
  const outstanding = orders.reduce((sum, order) => sum + (order.status !== 'Cancelled' ? order.payment.balance : 0), 0)
  const revenue = orders.reduce((sum, order) => sum + order.payment.advance, 0)

  const cards = [
    { label: 'Total Customers', value: customers.length, icon: Users, tone: 'blue', to: '/customers' },
    { label: 'Active Orders', value: active.length, icon: ClipboardList, tone: 'gold', to: '/orders' },
    { label: 'Pending Orders', value: pending.length, icon: Clock3, tone: 'amber', to: '/orders' },
    { label: "Today's Deliveries", value: todayDeliveries.length, icon: CalendarDays, tone: 'blue', to: '/orders' },
    { label: 'Overdue Deliveries', value: overdueDeliveries.length, icon: AlertTriangle, tone: 'red', to: '/orders' },
    { label: "Today's Cutting", value: todayCutting.length, icon: Scissors, tone: 'blue', to: '/cutting' },
    { label: 'Overdue Cutting', value: overdueCutting.length, icon: AlertTriangle, tone: 'red', to: '/cutting' },
    { label: 'Ready Orders', value: ready.length, icon: CheckCircle2, tone: 'green', to: '/orders' },
    { label: 'Completed Orders', value: delivered.length, icon: CheckCircle2, tone: 'green', to: '/orders' },
    { label: 'Outstanding', value: `₹${outstanding.toLocaleString('en-IN')}`, icon: IndianRupee, tone: 'gold', to: '/orders' },
    { label: 'Payments Collected', value: `₹${revenue.toLocaleString('en-IN')}`, icon: IndianRupee, tone: 'green', to: '/paid-customers' },
  ]

  const customersById = useMemo(
    () => new Map(customers.map(customer => [customer.id, customer])),
    [customers]
  )

  const customerName = (customerId: string) => {
    const customer = customersById.get(customerId)
    return customer ? `${customer.firstName} ${customer.surname}` : 'Unknown'
  }

  return (
    <div className="page">
      <section className="welcome">
        <div><span className="eyebrow">Good day</span><h2>Manage today’s tailoring work</h2><p>{formatDate(today)} · M.M Stitching Shop</p></div>
        <div className="dashboard-clock" aria-label="Current shop time">
          <span className="eyebrow"><Clock3 size={14} /> Shop time</span>
          <time dateTime={clockNow.toISOString()}>{clockTime}</time>
          <strong className="dashboard-clock-day">
            {new Intl.DateTimeFormat('en-IN', {
              weekday: 'long',
              timeZone: 'Asia/Kolkata',
            }).format(clockNow)}
          </strong>
          <span>{formatDate(today)} · IST</span>
        </div>
        <div className="quick-actions">
          <button className="primary" onClick={() => navigate('/booking')}><Plus size={18} />New Customer / Booking</button>
          <button className="secondary" onClick={() => navigate('/customers')}><Users size={18} />Old Customers</button>
        </div>
      </section>

      <section className="summary-grid" aria-label="Business summary">
        {cards.map(({ label, value, icon: Icon, tone, to }) => (
          <button type="button" className="summary-card summary-card-button" key={label} onClick={() => navigate(to)} aria-label={`Open ${label}`}><div className={`summary-icon ${tone}`}><Icon size={19} /></div><div><span>{label}</span><strong>{value}</strong></div></button>
        ))}
      </section>

      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-header"><div><span className="eyebrow">Today</span><h3><button className="heading-link" onClick={() => navigate('/orders')}>Delivery List</button></h3></div><button className="text-button" onClick={() => navigate('/orders')}>View all</button></div>
          {todayDeliveries.length ? todayDeliveries.map((order) => (
            <div className="list-row" key={order.id}><div className="initial-avatar">{customerName(order.customerId).charAt(0)}</div><div className="list-main"><button className="entity-link" onClick={() => navigate(`/customers/${order.customerId}`)}>{customerName(order.customerId)}</button><span>{order.slipNumber} · {order.garments.map((g) => g.name).join(', ')}</span></div><span className="status amber">{order.status}</span></div>
          )) : <div className="empty-inline">No deliveries scheduled today.</div>}
        </section>

        <section className="panel">
          <div className="panel-header"><div><span className="eyebrow">Priority</span><h3><button className="heading-link" onClick={() => navigate('/cutting')}>Overdue Cutting</button></h3></div><button className="text-button" onClick={() => navigate('/cutting')}>Open schedule</button></div>
          {overdueCutting.length ? overdueCutting.slice(0, 4).map(({ order, garment }) => (
            <div className="list-row" key={garment.id}><div className="cut-icon"><Scissors size={16} /></div><div className="list-main"><strong>{garment.name}</strong><span><button className="entity-link" onClick={() => navigate(`/customers/${order.customerId}`)}>{customerName(order.customerId)}</button> · {formatDate(order.cuttingDate)}</span></div><span className="status red">Overdue</span></div>
          )) : <div className="empty-inline">No overdue cutting tasks.</div>}
        </section>

        <section className="panel wide">
          <div className="panel-header"><div><span className="eyebrow">Latest activity</span><h3><button className="heading-link" onClick={() => navigate('/orders')}>Recent Bookings</button></h3></div></div>
          <div className="table-wrap"><table><thead><tr><th>Slip No.</th><th>Customer</th><th>Garments</th><th>Created</th><th>Delivery</th><th>Status</th></tr></thead><tbody>
            {[...orders].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, 5).map((order) => (
              <tr key={order.id}><td><button type="button" className="entity-link" onClick={() => navigate(`/orders?slip=${encodeURIComponent(order.slipNumber)}`)}>{order.slipNumber}</button></td><td><button type="button" className="entity-link" onClick={() => navigate(`/customers/${order.customerId}`)}>{customerName(order.customerId)}</button></td><td>{order.garments.map((g) => g.name).join(', ')}</td><td>{formatDateTime(order.createdAt)}</td><td>{formatDate(order.deliveryDate)}</td><td><span className={`status ${['Ready', 'Delivered'].includes(order.status) ? 'green' : order.status === 'Cancelled' ? 'gray' : 'amber'}`}>{order.status}</span></td></tr>
            ))}
          </tbody></table></div>
        </section>

        <section className="panel">
          <div className="panel-header upcoming-header">
            <div><span className="eyebrow">Custom date range</span><h3><button className="heading-link" onClick={() => navigate('/orders')}>Upcoming Deliveries</button></h3></div>
            <div className="upcoming-controls">
              <input type="date" aria-label="Upcoming delivery start date" value={upcomingFrom} onChange={(event) => setUpcomingFrom(event.target.value)} />
              <select aria-label="Upcoming delivery range" value={upcomingDays} onChange={(event) => setUpcomingDays(Number(event.target.value))}>
                <option value={7}>Next 7 days</option>
                <option value={14}>Next 14 days</option>
                <option value={30}>Next 30 days</option>
                <option value={60}>Next 60 days</option>
              </select>
            </div>
          </div>
          {orders.filter((order) => order.deliveryDate >= upcomingFrom && order.deliveryDate <= addDays(upcomingFrom, upcomingDays) && !['Cancelled', 'Delivered'].includes(order.status)).slice(0, 8).map((order) => (
            <div className="list-row" key={order.id}><div className="date-box"><strong>{order.deliveryDate.slice(-2)}</strong><span>{formatDate(order.deliveryDate).split(' ')[1]}</span></div><div className="list-main"><button className="entity-link" onClick={() => navigate(`/customers/${order.customerId}`)}>{customerName(order.customerId)}</button><span>{order.slipNumber}</span></div></div>
          ))}
          {!orders.some((order) => order.deliveryDate >= upcomingFrom && order.deliveryDate <= addDays(upcomingFrom, upcomingDays) && !['Cancelled', 'Delivered'].includes(order.status)) && (
            <div className="empty-inline">No upcoming deliveries in this date range.</div>
          )}
        </section>

        <section className="panel">
          <div className="panel-header"><div><span className="eyebrow">Completed</span><h3><button className="heading-link" onClick={() => navigate('/orders')}>Delivered Orders</button></h3></div><button className="text-button" onClick={() => navigate('/orders')}>View all</button></div>
          {delivered.length ? delivered.slice(0, 4).map((order) => (
            <div className="list-row" key={order.id}><div className="cut-icon"><CheckCircle2 size={16} /></div><div className="list-main"><button className="entity-link" onClick={() => navigate(`/customers/${order.customerId}`)}>{customerName(order.customerId)}</button><span>{order.slipNumber} · {order.garments.map((g) => g.name).join(', ')}</span></div><span className="status green">Delivered</span></div>
          )) : <div className="empty-inline">No delivered orders yet.</div>}
        </section>
      </div>
    </div>
  )
}

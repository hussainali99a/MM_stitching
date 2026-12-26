import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarDays, ClipboardList, Plus, Users } from 'lucide-react'
import { useApp } from '../context/appContext'
import { formatDate, formatDateTime, kolkataToday } from '../utils/dates'

export default function Dashboard() {
  const { customers, orders } = useApp()
  const navigate = useNavigate()
  const today = kolkataToday()
  const todaysBookings = orders.filter(order => order.bookingDate === today)
  const recentBookings = useMemo(
    () => [...orders].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, 8),
    [orders],
  )
  const customersById = useMemo(() => new Map(customers.map(customer => [customer.id, customer])), [customers])
  const customerName = (id: string) => {
    const customer = customersById.get(id)
    return customer ? `${customer.firstName} ${customer.surname}`.trim() : 'Customer'
  }

  const cards = [
    { label: 'Total Customers', value: customers.length, icon: Users, to: '/customers' },
    { label: 'Total Bookings', value: orders.length, icon: ClipboardList, to: '/customers' },
    { label: "Today's Bookings", value: todaysBookings.length, icon: CalendarDays, to: '/customers' },
  ]

  return <div className="page">
    <section className="welcome">
      <div><span className="eyebrow">Dashboard</span><h2>Welcome to your stitching shop</h2><p>{formatDate(today)} · Keep customer bookings simple and organized.</p></div>
      <div className="quick-actions">
        <button className="primary" onClick={() => navigate('/booking')}><Plus size={18} />New Booking</button>
        <button className="secondary" onClick={() => navigate('/customers')}><Users size={18} />View Customers</button>
      </div>
    </section>
    <section className="summary-grid dashboard-summary-simple" aria-label="Business summary">
      {cards.map(({ label, value, icon: Icon, to }) => <button type="button" className="summary-card summary-card-button" key={label} onClick={() => navigate(to)}><div className="summary-icon blue"><Icon size={19} /></div><div><span>{label}</span><strong>{value}</strong></div></button>)}
    </section>
    <section className="panel dashboard-recent-bookings">
      <div className="panel-header"><div><span className="eyebrow">Latest activity</span><h3>Recent Bookings</h3></div><button className="text-button" onClick={() => navigate('/customers')}>Open customers</button></div>
      {recentBookings.length ? <div className="table-wrap"><table><thead><tr><th>Slip No.</th><th>Customer</th><th>Garments</th><th>Booked</th></tr></thead><tbody>
        {recentBookings.map(order => <tr key={order.id}><td>{order.manualSlipNumber?.trim() || order.slipNumber}</td><td><button type="button" className="entity-link" onClick={() => navigate(`/customers/${order.customerId}`)}>{customerName(order.customerId)}</button></td><td>{order.garments.map(garment => garment.name).join(', ') || '—'}</td><td>{formatDateTime(order.createdAt)}</td></tr>)}
      </tbody></table></div> : <div className="empty-state"><ClipboardList size={28} /><h3>No bookings yet</h3><p>Create a booking to get started.</p><button className="primary" onClick={() => navigate('/booking')}><Plus size={17} />New Booking</button></div>}
    </section>
  </div>
}

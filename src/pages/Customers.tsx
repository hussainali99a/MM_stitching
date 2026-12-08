import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, Pencil, Plus, Search } from 'lucide-react'
import { useApp } from '../context/appContext'
import { formatDate } from '../utils/dates'

export default function Customers() {
  const { customers, orders } = useApp()
  const [query, setQuery] = useState('')
  const [field, setField] = useState('All')
  const navigate = useNavigate()
  const filtered = useMemo(() => customers.filter((customer) => {
    const term = query.trim().toLowerCase()
    if (!term) return true
    if (field === 'First Name') return customer.firstName.toLowerCase().includes(term)
    if (field === 'Surname') return customer.surname.toLowerCase().includes(term)
    if (field === 'Mobile') return customer.mobile.includes(term)
    if (field === 'Customer ID') return customer.id.toLowerCase().includes(term)
    if (field === 'Serial Number') return String(customer.serialNumber).includes(term)
    const customerOrders = orders.filter((order) => order.customerId === customer.id)
    const bookingNumbers = customerOrders.flatMap((order) => [order.slipNumber, order.billBookNumber]).join(' ')
    if (field === 'Slip / Bill Number') return bookingNumbers.toLowerCase().includes(term)
    return `${customer.firstName} ${customer.surname} ${customer.mobile} ${customer.id} ${customer.serialNumber} ${bookingNumbers}`.toLowerCase().includes(term)
  }), [customers, orders, query, field])

  return (
    <div className="page">
      <div className="page-heading"><div><span className="eyebrow">Customer directory</span><h2>Old Customers</h2></div><button className="primary" onClick={() => navigate('/booking')}><Plus size={18} />New Booking</button></div>
      <section className="panel">
        <div className="filter-row"><div className="search-box"><Search size={18} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, mobile, customer ID, serial, slip or bill" /></div><select value={field} onChange={(e) => setField(e.target.value)}><option>All</option><option>First Name</option><option>Surname</option><option>Mobile</option><option>Customer ID</option><option>Serial Number</option><option>Slip / Bill Number</option></select></div>
        <div className="table-wrap"><table><thead><tr><th>Customer</th><th>Mobile</th><th>Total Orders</th><th>Latest Booking</th><th>Upcoming Delivery</th><th>Actions</th></tr></thead><tbody>{filtered.map((customer) => {
          const customerOrders = orders.filter((order) => order.customerId === customer.id)
          const latest = [...customerOrders].sort((a, b) => b.bookingDate.localeCompare(a.bookingDate))[0]
          const upcoming = [...customerOrders].filter((order) => order.status !== 'Delivered' && order.status !== 'Cancelled').sort((a, b) => a.deliveryDate.localeCompare(b.deliveryDate))[0]
          return <tr key={customer.id}><td><div className="customer-cell"><div className="initial-avatar">{customer.firstName.charAt(0)}</div><div><strong>{customer.firstName} {customer.surname}</strong><span className="cell-sub">Customer #{customer.serialNumber}</span></div></div></td><td>{customer.mobile}</td><td>{customerOrders.length}</td><td>{latest ? formatDate(latest.bookingDate) : '—'}</td><td>{upcoming ? formatDate(upcoming.deliveryDate) : '—'}</td><td><div className="action-buttons"><button className="icon-button" title="View" onClick={() => navigate(`/customers/${customer.id}`)}><Eye size={16} /></button><button className="icon-button" title="Edit" onClick={() => navigate(`/customers/${customer.id}`)}><Pencil size={16} /></button><button className="text-button" onClick={() => navigate(`/booking?customer=${customer.id}`)}>New Booking</button></div></td></tr>
        })}</tbody></table></div>
        {filtered.length === 0 && <div className="empty-state"><Search size={28} /><h3>No customers found</h3><p>Try a different name or mobile number.</p></div>}
      </section>
    </div>
  )
}

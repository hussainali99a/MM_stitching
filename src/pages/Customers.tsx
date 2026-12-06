import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, Pencil, Plus, Search } from 'lucide-react'
import { useApp } from '../context/AppContext'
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
    return `${customer.firstName} ${customer.surname} ${customer.mobile}`.toLowerCase().includes(term)
  }), [customers, query, field])

  return (
    <div className="page">
      <div className="page-heading"><div><span className="eyebrow">Customer directory</span><h2>Old Customers</h2></div><button className="primary" onClick={() => navigate('/booking')}><Plus size={18} />New Booking</button></div>
      <section className="panel">
        <div className="filter-row"><div className="search-box"><Search size={18} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search customers" /></div><select value={field} onChange={(e) => setField(e.target.value)}><option>All</option><option>First Name</option><option>Surname</option><option>Mobile</option></select></div>
        <div className="table-wrap"><table><thead><tr><th>Customer</th><th>Mobile</th><th>Total Orders</th><th>Latest Booking</th><th>Upcoming Delivery</th><th>Actions</th></tr></thead><tbody>{filtered.map((customer) => {
          const customerOrders = orders.filter((order) => order.customerId === customer.id)
          const latest = [...customerOrders].sort((a, b) => b.bookingDate.localeCompare(a.bookingDate))[0]
          const upcoming = [...customerOrders].filter((order) => order.status !== 'Delivered' && order.status !== 'Cancelled').sort((a, b) => a.deliveryDate.localeCompare(b.deliveryDate))[0]
          return <tr key={customer.id}><td><div className="customer-cell"><div className="initial-avatar">{customer.firstName.charAt(0)}</div><strong>{customer.firstName} {customer.surname}</strong></div></td><td>{customer.mobile}</td><td>{customerOrders.length}</td><td>{latest ? formatDate(latest.bookingDate) : '—'}</td><td>{upcoming ? formatDate(upcoming.deliveryDate) : '—'}</td><td><div className="action-buttons"><button className="icon-button" title="View" onClick={() => navigate(`/customers/${customer.id}`)}><Eye size={16} /></button><button className="icon-button" title="Edit"><Pencil size={16} /></button><button className="text-button" onClick={() => navigate(`/booking?customer=${customer.id}`)}>New Booking</button></div></td></tr>
        })}</tbody></table></div>
        {filtered.length === 0 && <div className="empty-state"><Search size={28} /><h3>No customers found</h3><p>Try a different name or mobile number.</p></div>}
      </section>
    </div>
  )
}

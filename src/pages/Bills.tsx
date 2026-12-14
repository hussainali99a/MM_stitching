import { useDeferredValue, useMemo, useState } from 'react'
import { FileText, Search } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useApp } from '../context/appContext'
import { formatDate } from '../utils/dates'

const money = (value: number) => `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

export default function Bills() {
  const { orders, customers } = useApp()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('All')
  const deferredQuery = useDeferredValue(query.trim().toLowerCase())
  const customersById = useMemo(() => new Map(customers.map((customer) => [customer.id, customer])), [customers])
  const bills = useMemo(() => orders.filter((order) => {
    const customer = customersById.get(order.customerId)
    const matchesQuery = !deferredQuery || [
      order.slipNumber,
      order.billBookNumber,
      customer?.firstName,
      customer?.surname,
      customer?.mobile,
      ...order.garments.map((garment) => garment.name),
    ].join(' ').toLowerCase().includes(deferredQuery)
    const matchesFilter = filter === 'All'
      || (filter === 'Due' && order.payment.balance > 0)
      || (filter === 'Paid' && order.payment.balance <= 0)
    return matchesQuery && matchesFilter
  }).sort((a, b) => b.bookingDate.localeCompare(a.bookingDate)), [orders, customersById, deferredQuery, filter])

  return <div className="page">
    <div className="page-heading"><div><span className="eyebrow">Order billing</span><h2>Bills</h2><p>Find a bill to review garment prices, payments, and balance due.</p></div></div>
    <section className="panel">
      <div className="filter-row">
        <div className="search-box"><Search size={18} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search customer, slip, bill, or garment" aria-label="Search bills" /></div>
        <select value={filter} onChange={(event) => setFilter(event.target.value)} aria-label="Filter bills"><option>All</option><option>Due</option><option>Paid</option></select>
        <span className="bill-count">{bills.length} {bills.length === 1 ? 'bill' : 'bills'}</span>
      </div>
      {bills.length ? <div className="table-wrap"><table className="bills-table"><thead><tr><th>Bill / Slip</th><th>Customer</th><th>Garments</th><th>Booking date</th><th>Total</th><th>Balance due</th><th>Open</th></tr></thead><tbody>{bills.map((order) => {
        const customer = customersById.get(order.customerId)
        return <tr key={order.id}>
          <td><strong>{order.billBookNumber || '—'}</strong><span className="cell-sub">Slip {order.slipNumber}</span></td>
          <td>{customer ? <Link className="entity-link" to={`/customers/${customer.id}`}>{customer.firstName} {customer.surname}</Link> : <span>Customer unavailable</span>}<span className="cell-sub">{customer?.mobile}</span></td>
          <td>{order.garments.map((garment) => garment.name).join(', ') || '—'}</td>
          <td>{formatDate(order.bookingDate)}</td>
          <td><strong>{money(order.payment.total)}</strong></td>
          <td><strong>{money(order.payment.balance)}</strong><span className="cell-sub">{order.payment.balance <= 0 ? 'Paid' : 'Due'}</span></td>
          <td><button type="button" className="secondary bill-open-button" onClick={() => navigate(`/orders/${order.id}/bill`)}><FileText size={15} />Open bill</button></td>
        </tr>
      })}</tbody></table></div> : <div className="empty-state"><FileText size={28} /><h3>No bills found</h3><p>{query || filter !== 'All' ? 'Try a different search or filter.' : 'Bills appear here after an order is created.'}</p></div>}
    </section>
  </div>
}

import { useMemo, useState } from 'react'
import { Search, Eye, MessageCircle, CalendarDays } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { cuttingDateForDelivery, formatDate } from '../utils/dates'
import type { OrderStatus } from '../types'
import { updateOrder as saveOrder } from '../services/supabase/adminApi'

export default function Orders() {
  const { customers, orders, refreshData } = useApp()
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('All')
  const [deliveryDate, setDeliveryDate] = useState('')
  const [preview, setPreview] = useState('')
  const [error, setError] = useState('')
  const filtered = useMemo(() => orders.filter((order) => {
    const customer = customers.find((item) => item.id === order.customerId)
    const searchable = `${customer?.firstName || ''} ${customer?.surname || ''} ${customer?.mobile || ''} ${order.slipNumber}`.toLowerCase()
    return (!query || searchable.includes(query.toLowerCase())) && (status === 'All' || order.status === status) && (!deliveryDate || order.deliveryDate === deliveryDate)
  }), [orders, customers, query, status, deliveryDate])

  async function persistOrder(orderId: string, patch: { deliveryDate?: string; status?: OrderStatus }) {
    setError('')
    try {
      await saveOrder(orderId, patch)
      await refreshData()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not update this order.')
    }
  }

  return (
    <div className="page">
      <div className="page-heading"><div><span className="eyebrow">Order register</span><h2>Orders</h2></div></div>
      {error && <div className="alert error" role="alert">{error}</div>}
      <section className="panel">
        <div className="filter-row"><div className="search-box"><Search size={18} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Customer, mobile or slip number" /></div><select value={status} onChange={(e) => setStatus(e.target.value)}><option>All</option>{['Pending','In Progress','Ready','Delivered','Cancelled'].map((item) => <option key={item}>{item}</option>)}</select><div className="date-filter"><CalendarDays size={17} /><input type="date" value={deliveryDate} onChange={(e) => setDeliveryDate(e.target.value)} /></div></div>
        <div className="table-wrap"><table><thead><tr><th>Slip</th><th>Customer</th><th>Garments</th><th>Booking</th><th>Delivery / Cutting</th><th>Status</th><th>Total / Balance</th><th>Actions</th></tr></thead><tbody>{filtered.map((order) => {
          const customer = customers.find((item) => item.id === order.customerId)!
          return <tr key={order.id}><td><strong>{order.slipNumber}</strong></td><td><strong>{customer?.firstName} {customer?.surname}</strong><span className="cell-sub">{customer?.mobile}</span></td><td>{order.garments.map((garment) => garment.name).join(', ')}</td><td>{formatDate(order.bookingDate)}</td><td><input aria-label={`Delivery date for ${order.slipNumber}`} className="table-date" type="date" min={order.bookingDate} value={order.deliveryDate} onChange={(e) => { void persistOrder(order.id, { deliveryDate: e.target.value }) }} /><span className="cell-sub">Cutting {formatDate(cuttingDateForDelivery(order.deliveryDate))}</span></td><td><select aria-label={`Status for ${order.slipNumber}`} className="status-select" value={order.status} onChange={(e) => { void persistOrder(order.id, { status: e.target.value as OrderStatus }) }}>{['Pending','In Progress','Ready','Delivered','Cancelled'].map((item) => <option key={item}>{item}</option>)}</select><span className={`status ${order.status === 'Delivered' || order.status === 'Ready' ? 'green' : order.status === 'Cancelled' ? 'gray' : 'amber'}`}>{order.status}</span></td><td><strong>₹{order.payment.total.toLocaleString('en-IN')}</strong><span className="cell-sub">Due ₹{order.payment.balance.toLocaleString('en-IN')}</span></td>          <td><div className="action-buttons"><button className="icon-button" title="View order details" aria-label={`View order ${order.slipNumber}`} onClick={() => setPreview(`${order.slipNumber}\n${customer?.firstName} ${customer?.surname}\nBooking ${formatDate(order.bookingDate)} · Delivery ${formatDate(order.deliveryDate)} · Cutting ${formatDate(cuttingDateForDelivery(order.deliveryDate))}\n${order.garments.map((g) => `${g.name}: ${g.quantity} × ₹${g.charge}, ${g.fitting}, ${g.instructions || 'No special instructions'}\nMeasurements: ${g.fields.map((f) => `${f.label} ${f.value}${g.unit === 'Inches' ? ' in' : ' cm'}`).join(', ')}`).join('\n')}\nTotal ₹${order.payment.total}, Advance ₹${order.payment.advance}, Balance ₹${order.payment.balance}`)}><Eye size={16} /></button><button className="icon-button" title="WhatsApp preview" aria-label={`Preview WhatsApp message for ${order.slipNumber}`} onClick={() => setPreview(`Assalam-o-Alaikum ${customer?.firstName}, your order ${order.slipNumber} is ${order.status.toLowerCase()}. Delivery date: ${formatDate(order.deliveryDate)}. Thank you — M.M Stitching.`)}><MessageCircle size={16} /></button></div></td></tr>
        })}</tbody></table></div>
        {filtered.length === 0 && <div className="empty-state"><Search size={28} /><h3>No orders found</h3></div>}
      </section>
      {preview && <div className="modal-backdrop" onClick={() => setPreview('')}><div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}><div className="modal-header"><h3>Order / WhatsApp Preview</h3><button className="icon-button" onClick={() => setPreview('')}>×</button></div><pre>{preview}</pre><div className="modal-actions"><button className="secondary" onClick={() => setPreview('')}>Close</button></div></div></div>}
    </div>
  )
}

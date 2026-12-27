import { useState, type FormEvent } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Check, MessageCircle, Pencil, Plus, Save, X } from 'lucide-react'
import { useApp } from '../context/appContext'
import { formatDate } from '../utils/dates'
import { createWhatsAppBookingMessage, createWhatsAppUrl } from '../utils/whatsapp'
import { showToast } from '../utils/toast'
import type { CustomerUpdate } from '../services/businessData'

export default function CustomerProfile() {
  const { customerId } = useParams()
  const navigate = useNavigate()
  const { customers, orders, settings, updateCustomer, updateBookingStatus } = useApp()
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState<CustomerUpdate>({ firstName: '', surname: '', mobile: '' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [statusError, setStatusError] = useState('')
  const [updatingBookingId, setUpdatingBookingId] = useState<string | null>(null)
  const customer = customers.find(item => item.id === customerId)

  if (!customer) return <div className="page"><div className="empty-state"><h3>Customer not found</h3><button className="secondary" onClick={() => navigate('/customers')}>Back to customers</button></div></div>

  const currentCustomer = customer
  const customerOrders = orders.filter(order => order.customerId === customer.id)
    .sort((a, b) => b.bookingDate.localeCompare(a.bookingDate))

  function startEditing() {
    setForm({ firstName: currentCustomer.firstName, surname: currentCustomer.surname, mobile: currentCustomer.mobile.replace(/\D/g, '').slice(0, 10) })
    setError('')
    setEditing(true)
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!form.firstName.trim() || !form.surname.trim()) return setError('Enter a first name and surname.')
    const normalizedMobile = form.mobile.replace(/\D/g, '').slice(0, 10)
    if (normalizedMobile && !/^[6-9]\d{9}$/.test(normalizedMobile)) return setError('Enter a valid 10 digit mobile number or leave it empty.')
    setSaving(true)
    setError('')
    try {
      await updateCustomer(currentCustomer.id, { ...form, mobile: normalizedMobile })
      setEditing(false)
      showToast('Customer details updated.')
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Customer could not be updated.')
    } finally {
      setSaving(false)
    }
  }

  async function markDelivered(bookingId: string) {
    setStatusError('')
    setUpdatingBookingId(bookingId)
    try {
      await updateBookingStatus(bookingId, 'Delivered')
      showToast('Booking marked as completed and delivered.')
    } catch (updateError) {
      setStatusError(updateError instanceof Error ? updateError.message : 'Booking status could not be updated.')
    } finally {
      setUpdatingBookingId(null)
    }
  }

  return <div className="page">
    <button className="back-button" onClick={() => navigate('/customers')}><ArrowLeft size={17} />Back to Customers</button>
    <section className="profile-header">
      <div className="profile-avatar">{customer.firstName.charAt(0)}{customer.surname.charAt(0)}</div>
      <div><h2>{customer.firstName} {customer.surname}</h2><p>{[customer.oldSlipNumber ? `Slip ${customer.oldSlipNumber}` : '', customer.mobile || 'Mobile not recorded'].filter(Boolean).join(' · ')}</p></div>
      <div className="heading-actions"><button className="secondary" onClick={startEditing}><Pencil size={17} />Edit Customer</button><button className="primary" onClick={() => navigate(`/booking?customer=${customer.id}`)}><Plus size={17} />New Booking</button></div>
    </section>
    <div className="profile-stats"><div><span>Total Bookings</span><strong>{customerOrders.length}</strong></div><div><span>Latest Booking</span><strong>{customerOrders[0] ? formatDate(customerOrders[0].bookingDate) : '—'}</strong></div></div>
    <section className="panel">
      <div className="panel-header"><div><span className="eyebrow">History</span><h3>Bookings</h3></div></div>
      {statusError && <div className="alert error" role="alert">{statusError}</div>}
      <div className="table-wrap"><table><thead><tr><th>Slip No.</th><th>Garments</th><th>Booked</th><th>Status</th><th>Actions</th></tr></thead><tbody>
        {customerOrders.map(order => {
          const slip = order.manualSlipNumber?.trim() || order.slipNumber
          const garments = order.garments.map(garment => garment.quantity > 1 ? `${garment.name} × ${garment.quantity}` : garment.name).join(', ')
          const message = createWhatsAppBookingMessage(customer, order, settings)
          const whatsappUrl = createWhatsAppUrl(customer.mobile, message)
          return <tr key={order.id}><td><strong>{slip}</strong></td><td>{garments || '—'}</td><td>{formatDate(order.bookingDate)}</td><td><span className={`status ${order.status === 'Delivered' ? 'green' : order.status === 'Cancelled' ? 'gray' : 'amber'}`}>{order.status}</span></td><td><div className="action-buttons">{whatsappUrl ? <a className="icon-button" href={whatsappUrl} target="_blank" rel="noreferrer" title="Share booking via WhatsApp" aria-label={`Share slip ${slip} via WhatsApp`}><MessageCircle size={16} /></a> : <span className="cell-sub">No mobile</span>}{order.status !== 'Delivered' && order.status !== 'Cancelled' && <button className="text-button" disabled={updatingBookingId === order.id} onClick={() => void markDelivered(order.id)}><Check size={15} />{updatingBookingId === order.id ? 'Saving…' : 'Mark delivered'}</button>}</div></td></tr>
        })}
      </tbody></table></div>
      {!customerOrders.length && <div className="empty-inline">No bookings for this customer yet.</div>}
    </section>
    {editing && <div className="modal-backdrop" onClick={() => setEditing(false)}><form className="modal" role="dialog" aria-modal="true" aria-labelledby="edit-customer-title" onSubmit={event => void save(event)} onClick={event => event.stopPropagation()}>
      <div className="modal-header"><h3 id="edit-customer-title">Edit Customer</h3><button className="icon-button" type="button" onClick={() => setEditing(false)} aria-label="Close edit form"><X size={18} /></button></div>
      {error && <div className="alert error" role="alert">{error}</div>}
      <div className="form-grid two"><label>First name<input value={form.firstName} onChange={event => setForm({ ...form, firstName: event.target.value })} required /></label><label>Surname<input value={form.surname} onChange={event => setForm({ ...form, surname: event.target.value })} required /></label><label>Mobile<input inputMode="numeric" value={form.mobile} onChange={event => setForm({ ...form, mobile: event.target.value.replace(/\D/g, '').slice(0, 10) })} /></label></div>
      <div className="modal-actions"><button className="secondary" type="button" onClick={() => setEditing(false)}>Cancel</button><button className="primary" type="submit" disabled={saving}><Save size={16} />{saving ? 'Saving…' : 'Save Customer'}</button></div>
    </form></div>}
  </div>
}

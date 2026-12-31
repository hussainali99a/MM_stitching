import { useState, type FormEvent } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Check, MessageCircle, Pencil, Plus, Save, X } from 'lucide-react'
import { useApp } from '../context/appContext'
import { useGarmentCategories } from '../config/useGarmentCategories'
import { formatDate } from '../utils/dates'
import { createWhatsAppBookingMessage, createWhatsAppUrl } from '../utils/whatsapp'
import { showToast } from '../utils/toast'
import type { CustomerUpdate } from '../services/businessData'
import type { OrderGarment } from '../types'

export default function CustomerProfile() {
  const { customerId } = useParams()
  const navigate = useNavigate()
  const { customers, orders, settings, updateCustomer, updateBookingStatus, updateBookingGarments } = useApp()
  const { garments: garmentOptions, loading: garmentsLoading } = useGarmentCategories()
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState<CustomerUpdate>({ firstName: '', surname: '', mobile: '' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [statusError, setStatusError] = useState('')
  const [updatingBookingId, setUpdatingBookingId] = useState<string | null>(null)
  const [editingBooking, setEditingBooking] = useState<string | null>(null)
  const [garmentForm, setGarmentForm] = useState<OrderGarment[]>([])
  const [garmentError, setGarmentError] = useState('')
  const [savingGarments, setSavingGarments] = useState(false)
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

  function startEditingBooking(order: typeof customerOrders[number]) {
    setEditingBooking(order.id)
    setGarmentForm(order.garments.map(garment => ({ ...garment })))
    setGarmentError('')
  }

  async function saveBookingGarments(event: FormEvent) {
    event.preventDefault()
    if (!editingBooking || !garmentForm.length) return setGarmentError('This booking has no garments to edit.')
    setSavingGarments(true)
    setGarmentError('')
    try {
      await updateBookingGarments(editingBooking, garmentForm)
      setEditingBooking(null)
      showToast('Booking garments updated.')
    } catch (updateError) {
      setGarmentError(updateError instanceof Error ? updateError.message : 'Booking garments could not be updated.')
    } finally {
      setSavingGarments(false)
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
          return <tr key={order.id}><td><strong>{slip}</strong></td><td>{garments || '—'}{order.garments.some(garment => garment.instructions?.trim()) && <span className="cell-sub">{order.garments.filter(garment => garment.instructions?.trim()).map(garment => `${garment.name}: ${garment.instructions}`).join(' · ')}</span>}{order.description?.trim() && <span className="cell-sub">Overall: {order.description}</span>}</td><td>{formatDate(order.bookingDate)}</td><td><span className={`status ${order.status === 'Delivered' ? 'green' : order.status === 'Cancelled' ? 'gray' : 'amber'}`}>{order.status}</span></td><td><div className="action-buttons"><button className="icon-button" title="Edit booking garments" aria-label={`Edit garments for slip ${slip}`} onClick={() => startEditingBooking(order)}><Pencil size={16} /></button>{whatsappUrl ? <a className="icon-button" href={whatsappUrl} target="_blank" rel="noreferrer" title="Share booking via WhatsApp" aria-label={`Share slip ${slip} via WhatsApp`}><MessageCircle size={16} /></a> : <span className="cell-sub">No mobile</span>}{order.status !== 'Delivered' && order.status !== 'Cancelled' && <button className="text-button" disabled={updatingBookingId === order.id} onClick={() => void markDelivered(order.id)}><Check size={15} />{updatingBookingId === order.id ? 'Saving…' : 'Mark delivered'}</button>}</div></td></tr>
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
    {editingBooking && <div className="modal-backdrop" onClick={() => !savingGarments && setEditingBooking(null)}><form className="modal" role="dialog" aria-modal="true" aria-labelledby="edit-booking-title" onSubmit={event => void saveBookingGarments(event)} onClick={event => event.stopPropagation()}>
      <div className="modal-header"><h3 id="edit-booking-title">Edit Booking Garments</h3><button className="icon-button" type="button" onClick={() => setEditingBooking(null)} aria-label="Close garment editor"><X size={18} /></button></div>
      <p className="cell-sub">Change the garments or quantities on this booking.</p>
      {garmentError && <div className="alert error" role="alert">{garmentError}</div>}
      {garmentForm.map((item, index) => <div className="form-grid two" key={item.id} style={{ marginTop: 12 }}>
        <label>Garment<select value={item.garmentTypeId} disabled={garmentsLoading} onChange={event => {
          const option = garmentOptions.find(garment => garment.id === event.target.value)
          if (option) setGarmentForm(current => current.map((row, rowIndex) => rowIndex === index ? { ...row, garmentTypeId: option.id, name: option.name } : row))
        }}>
          {!garmentOptions.some(option => option.id === item.garmentTypeId) && <option value={item.garmentTypeId}>{item.name} (current)</option>}
          {garmentOptions.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
        </select></label>
        <label>Quantity<input type="number" min="1" max="99" value={item.quantity} onChange={event => setGarmentForm(current => current.map((row, rowIndex) => rowIndex === index ? { ...row, quantity: Math.max(1, Number(event.target.value) || 1) } : row))} /></label>
        <label className="wide-field">Description / special instructions<textarea rows={2} maxLength={1000} value={item.instructions ?? ''} onChange={event => setGarmentForm(current => current.map((row, rowIndex) => rowIndex === index ? { ...row, instructions: event.target.value } : row))} placeholder="Extra details for this garment" /></label>
      </div>)}
      <div className="modal-actions"><button className="secondary" type="button" onClick={() => setEditingBooking(null)}>Cancel</button><button className="primary" type="submit" disabled={savingGarments || garmentsLoading}><Save size={16} />{savingGarments ? 'Saving…' : 'Save Booking'}</button></div>
    </form></div>}
  </div>
}

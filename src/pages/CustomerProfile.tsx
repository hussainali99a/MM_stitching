import { useState, type FormEvent } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Eye, Pencil, Plus, RotateCcw, Save, X } from 'lucide-react'
import { useApp } from '../context/appContext'
import { formatDate } from '../utils/dates'
import type { CustomerUpdate } from '../services/businessData'

export default function CustomerProfile() {
  const { customerId } = useParams()
  const navigate = useNavigate()
  const { customers, orders, measurementVersions, updateCustomer } = useApp()
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState<CustomerUpdate>({ firstName: '', surname: '', mobile: '', address: '' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const customer = customers.find((item) => item.id === customerId)

  if (!customer) return <div className="page"><div className="empty-state"><h3>Customer not found</h3><button className="secondary" onClick={() => navigate('/customers')}>Back to customers</button></div></div>

  const currentCustomer = customer
  const customerOrders = orders.filter((order) => order.customerId === currentCustomer.id)
  const customerVersions = measurementVersions.filter((version) => version.customerId === currentCustomer.id)

  function startEditing() {
    setForm({
      firstName: currentCustomer.firstName,
      surname: currentCustomer.surname,
      mobile: currentCustomer.mobile.replace(/\D/g, '').slice(0, 10),
      address: currentCustomer.address ?? '',
    })
    setError('')
    setEditing(true)
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!form.firstName.trim() || !form.surname.trim()) {
      setError('Enter a first name and surname.')
      return
    }
    const normalizedMobile = form.mobile.replace(/\D/g, '').slice(0, 10)
    if (normalizedMobile && !/^([6-9]\d{9})$/.test(normalizedMobile)) {
      setError('Enter a valid 10-digit Indian mobile number or leave it empty.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await updateCustomer(currentCustomer.id, form)
      setEditing(false)
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Customer could not be updated.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="page">
      <button className="back-button" onClick={() => navigate('/customers')}><ArrowLeft size={17} />Back to Customers</button>
      <section className="profile-header">
        <div className="profile-avatar">{currentCustomer.firstName.charAt(0)}{currentCustomer.surname.charAt(0)}</div>
        <div><h2>{currentCustomer.firstName} {currentCustomer.surname}</h2><p>Customer #{currentCustomer.serialNumber} · {currentCustomer.mobile || 'Mobile not recorded'} · {currentCustomer.address || 'Address not recorded'}</p></div>
        <div className="heading-actions"><button className="secondary" onClick={startEditing}><Pencil size={17} />Edit Customer</button><button className="primary" onClick={() => navigate(`/booking?customer=${currentCustomer.id}`)}><Plus size={17} />Create New Booking</button></div>
      </section>
      <div className="profile-stats">
        <div><span>Total Orders</span><strong>{customerOrders.length}</strong></div>
        <div><span>Total Spent</span><strong>₹{customerOrders.reduce((sum, order) => sum + order.payment.total, 0).toLocaleString('en-IN')}</strong></div>
        <div><span>Outstanding</span><strong>₹{customerOrders.reduce((sum, order) => sum + order.payment.balance, 0).toLocaleString('en-IN')}</strong></div>
      </div>
      <section className="panel">
        <div className="panel-header"><div><span className="eyebrow">History</span><h3>Previous Orders</h3></div></div>
        <div className="table-wrap"><table><thead><tr><th>Slip / Bill</th><th>Garments</th><th>Booking</th><th>Delivery</th><th>Fitting</th><th>Instructions</th><th>Actions</th></tr></thead><tbody>
          {customerOrders.map((order) => <tr key={order.id}><td><strong>{order.slipNumber}</strong><span className="cell-sub">Bill {order.billBookNumber || '—'}</span></td><td>{order.garments.map((garment) => garment.name).join(', ')}</td><td>{formatDate(order.bookingDate)}</td><td>{formatDate(order.deliveryDate)}</td><td>{order.garments.map((garment) => garment.fitting).join(', ')}</td><td>{order.garments.map((garment) => garment.instructions || '—').join('; ')}</td><td><div className="action-buttons"><button className="icon-button" title="View previous order" onClick={() => navigate(`/orders?slip=${encodeURIComponent(order.slipNumber)}`)}><Eye size={16} /></button><button className="text-button" onClick={() => navigate(`/booking?customer=${currentCustomer.id}&reuse=1&order=${order.id}`)}><RotateCcw size={14} />Reuse Measurements</button></div></td></tr>)}
        </tbody></table></div>
        {customerOrders.length === 0 && <div className="empty-inline">No bookings for this customer yet.</div>}
      </section>
      <section className="panel">
        <div className="panel-header"><div><span className="eyebrow">Versions</span><h3>Measurement History</h3></div></div>
        {customerVersions.length ? customerVersions.map((version) => <div className="history-row" key={version.id}><div><strong>{version.garmentName} · Version {version.versionNumber}</strong><span>{version.mode} · {version.unit} · {formatDate(version.createdAt)}</span></div><button className="text-button" onClick={() => navigate(`/booking?customer=${currentCustomer.id}&measurementVersion=${version.id}`)}>Reuse</button></div>) : <div className="empty-inline">No independent measurement versions recorded yet.</div>}
      </section>

      {editing && <div className="modal-backdrop" onClick={() => setEditing(false)}><form className="modal" role="dialog" aria-modal="true" aria-labelledby="edit-customer-title" onSubmit={(event) => void save(event)} onClick={(event) => event.stopPropagation()}>
        <div className="modal-header"><h3 id="edit-customer-title">Edit Customer</h3><button className="icon-button" type="button" onClick={() => setEditing(false)} aria-label="Close edit form"><X size={18} /></button></div>
        {error && <div className="alert error" role="alert">{error}</div>}
        <div className="form-grid two"><label>First name<input value={form.firstName} onChange={(event) => setForm({ ...form, firstName: event.target.value })} required /></label><label>Surname<input value={form.surname} onChange={(event) => setForm({ ...form, surname: event.target.value })} required /></label><label>Mobile (optional)<input inputMode="numeric" value={form.mobile} onChange={(event) => setForm({ ...form, mobile: event.target.value.replace(/\D/g, '').slice(0, 10) })} /></label><label>Address<input value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} /></label></div>
        <div className="modal-actions"><button className="secondary" type="button" onClick={() => setEditing(false)}>Cancel</button><button className="primary" type="submit" disabled={saving}><Save size={16} />{saving ? 'Saving…' : 'Save Customer'}</button></div>
      </form></div>}
    </div>
  )
}

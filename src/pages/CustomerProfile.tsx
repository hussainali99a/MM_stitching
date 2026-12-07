import { useParams, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { ArrowLeft, Pencil } from 'lucide-react'
import type { Customer } from '../types'
import CustomerEditor from '../components/customers/CustomerEditor'
import { getCustomer } from '../services/supabase/adminApi'

export default function CustomerProfile() {
  const { customerId } = useParams()
  const [customer, setCustomer] = useState<Customer | null>(null)
  const [editing, setEditing] = useState(false)
  const [loadedCustomerId, setLoadedCustomerId] = useState('')
  const [error, setError] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    if (!customerId) return
    let active = true
    getCustomer(customerId)
      .then((record) => {
        if (active) {
          setCustomer(record)
          setError('')
        }
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : 'Could not load this customer.')
      })
      .finally(() => { if (active) setLoadedCustomerId(customerId) })
    return () => { active = false }
  }, [customerId])

  if (!customerId) return <div className="page"><div className="empty-state"><h3>Customer ID is missing.</h3><button className="secondary" onClick={() => navigate('/customers')}>Back to customers</button></div></div>
  if (loadedCustomerId !== customerId) return <div className="page"><div className="empty-inline" role="status">Loading customer…</div></div>
  if (error || !customer) return <div className="page"><div className="empty-state"><h3>{error || 'Customer not found'}</h3><button className="secondary" onClick={() => navigate('/customers')}>Back to customers</button></div></div>

  return (
    <div className="page">
      <button className="back-button" onClick={() => navigate('/customers')}><ArrowLeft size={17} />Back to Customers</button>
      <section className="profile-header"><div className="profile-avatar">{customer.firstName.charAt(0)}{customer.surname.charAt(0)}</div><div><h2>{customer.firstName} {customer.surname}</h2><p>{customer.mobile} · {customer.address || 'Address not recorded'}</p></div><div className="heading-actions"><button className="secondary" onClick={() => setEditing(true)}><Pencil size={17} />Edit Customer</button></div></section>
      <div className="profile-stats"><div><span>Order history</span><strong>Not connected</strong></div><div><span>Payments</span><strong>Not connected</strong></div><div><span>Measurements</span><strong>Not connected</strong></div></div>
      <section className="panel"><div className="panel-header"><div><span className="eyebrow">History</span><h3>Previous Orders</h3></div></div><div className="empty-inline">Order history will be available after booking and order integration.</div></section>
      <section className="panel"><div className="panel-header"><div><span className="eyebrow">Versions</span><h3>Measurement History</h3></div></div><div className="empty-inline">Measurement history will be available after measurement integration.</div></section>
      {editing && <CustomerEditor customer={customer} onSaved={setCustomer} onClose={() => setEditing(false)} />}
    </div>
  )
}

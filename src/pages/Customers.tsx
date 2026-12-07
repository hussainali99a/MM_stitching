import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, Pencil, Plus, RefreshCw, Search } from 'lucide-react'
import type { Customer } from '../types'
import CustomerEditor from '../components/customers/CustomerEditor'
import { listCustomers } from '../services/supabase/adminApi'
import { useApp } from '../context/AppContext'

export default function Customers() {
  const { setCustomers: setAppCustomers } = useApp()
  const [customers, setCustomers] = useState<Customer[]>([])
  const [query, setQuery] = useState('')
  const [field, setField] = useState('All')
  const [editingCustomer, setEditingCustomer] = useState<Customer | null | undefined>(undefined)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  const applyCustomers = useCallback((loadedCustomers: Customer[]) => {
    setCustomers(loadedCustomers)
    setError('')
  }, [])

  const loadCustomers = useCallback(async () => {
    setError('')
    try {
      applyCustomers(await listCustomers())
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load customers.')
    } finally {
      setLoading(false)
    }
  }, [applyCustomers])

  useEffect(() => {
    let active = true
    listCustomers()
      .then((loadedCustomers) => { if (active) applyCustomers(loadedCustomers) })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : 'Could not load customers.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [applyCustomers])

  const filtered = useMemo(() => customers.filter((customer) => {
    const term = query.trim().toLowerCase()
    if (!term) return true
    if (field === 'First Name') return customer.firstName.toLowerCase().includes(term)
    if (field === 'Surname') return customer.surname.toLowerCase().includes(term)
    if (field === 'Mobile') return customer.mobile.includes(term)
    return `${customer.firstName} ${customer.surname} ${customer.mobile}`.toLowerCase().includes(term)
  }), [customers, query, field])

  function saveCustomer(savedCustomer: Customer) {
    setAppCustomers((current) => {
      const exists = current.some((item) => item.id === savedCustomer.id)
      return exists
        ? current.map((item) => item.id === savedCustomer.id ? savedCustomer : item)
        : [...current, savedCustomer]
    })
    setCustomers((current) => {
      const exists = current.some((item) => item.id === savedCustomer.id)
      return exists
        ? current.map((item) => item.id === savedCustomer.id ? savedCustomer : item)
        : [...current, savedCustomer].sort((a, b) => a.firstName.localeCompare(b.firstName) || a.surname.localeCompare(b.surname))
    })
  }

  function retryLoad() {
    setLoading(true)
    void loadCustomers()
  }

  return (
    <div className="page">
      <div className="page-heading"><div><span className="eyebrow">Customer directory</span><h2>Customers</h2></div><button className="primary" onClick={() => setEditingCustomer(null)}><Plus size={18} />Add Customer</button></div>
      <section className="panel">
        <p className="backend-note">Customer records are loaded from Supabase. Booking and order history will be connected in a later milestone.</p>
        <div className="filter-row"><div className="search-box"><Search size={18} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search customers" /></div><select value={field} onChange={(e) => setField(e.target.value)}><option>All</option><option>First Name</option><option>Surname</option><option>Mobile</option></select><button className="secondary" type="button" onClick={retryLoad} disabled={loading}><RefreshCw size={16} />Refresh</button></div>
        {error && <div className="alert error" role="alert">{error}<button className="text-button" onClick={retryLoad}>Retry</button></div>}
        {loading ? <div className="empty-inline" role="status">Loading customers…</div> : !error && <div className="table-wrap"><table><thead><tr><th>Customer</th><th>Mobile</th><th>Address</th><th>Actions</th></tr></thead><tbody>{filtered.map((customer) => (
          <tr key={customer.id}><td><div className="customer-cell"><div className="initial-avatar">{customer.firstName.charAt(0)}</div><strong>{customer.firstName} {customer.surname}</strong></div></td><td>{customer.mobile}</td><td>{customer.address || '—'}</td><td><div className="action-buttons"><button className="icon-button" title="View customer" aria-label={`View ${customer.firstName} ${customer.surname}`} onClick={() => navigate(`/customers/${customer.id}`)}><Eye size={16} /></button><button className="icon-button" title="Edit customer" aria-label={`Edit ${customer.firstName} ${customer.surname}`} onClick={() => setEditingCustomer(customer)}><Pencil size={16} /></button></div></td></tr>
        ))}</tbody></table></div>}
        {!loading && !error && filtered.length === 0 && <div className="empty-state"><Search size={28} /><h3>{customers.length ? 'No customers found' : 'No customers saved yet'}</h3><p>{customers.length ? 'Try a different name or mobile number.' : 'Add a customer to save their details to Supabase.'}</p></div>}
      </section>
      {editingCustomer !== undefined && <CustomerEditor customer={editingCustomer} onSaved={saveCustomer} onClose={() => setEditingCustomer(undefined)} />}
    </div>
  )
}

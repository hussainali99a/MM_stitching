import { useState } from 'react'
import { Search, RotateCcw } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { formatDate } from '../utils/dates'

export default function Measurements() {
  const navigate = useNavigate()
  const { customers, measurementVersions } = useApp()
  const [query, setQuery] = useState('')
  const term = query.toLowerCase()
  const filtered = measurementVersions.filter((item) => {
    const customer = customers.find((entry) => entry.id === item.customerId)
    const customerName = customer ? `${customer.firstName} ${customer.surname}` : ''
    return item.garmentName.toLowerCase().includes(term)
      || customerName.toLowerCase().includes(term)
      || (customer?.mobile || '').includes(term)
  })
  return (
    <div className="page"><div className="page-heading"><div><span className="eyebrow">Independent records</span><h2>Measurements</h2></div></div>
      <section className="panel"><div className="filter-row"><div className="search-box"><Search size={18} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search customer, mobile, or garment" /></div></div>
        {filtered.length ? <div className="measurement-history-grid">{filtered.map((version) => {
          const customer = customers.find((entry) => entry.id === version.customerId)
          return <article className="history-card" key={version.id}><div className="history-card-head"><div><strong>{version.garmentName}</strong><span>{customer ? `${customer.firstName} ${customer.surname} · ${customer.mobile}` : 'Customer not linked'}</span><span>{version.mode} · {version.unit}</span></div><span className="status gray">{formatDate(version.createdAt)}</span></div><div className="mini-fields">{version.fields.map((field) => <div key={field.key}><span>{field.label}</span><strong>{field.value || '—'} {version.unit === 'Inches' ? 'in' : 'cm'}</strong></div>)}</div><button className="text-button" onClick={() => navigate(`/booking?customer=${version.customerId}&measurement=${version.id}`)}><RotateCcw size={14} />Reuse this version</button></article>
        })}</div> : <div className="empty-state"><Search size={28} /><h3>No saved measurement drafts</h3><p>Save measurements from a booking to see independent versions here.</p></div>}
      </section>
    </div>
  )
}

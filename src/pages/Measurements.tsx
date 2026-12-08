import { useDeferredValue, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, RotateCcw } from 'lucide-react'
import { useApp } from '../context/appContext'
import { formatDate } from '../utils/dates'

export default function Measurements() {
  const { customers, measurementVersions } = useApp()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const deferredQuery = useDeferredValue(query)

  const customersById = useMemo(
    () => new Map(customers.map(customer => [customer.id, customer])),
    [customers]
  )

  const filtered = useMemo(() => measurementVersions.filter((item) => {
    const customer = customersById.get(item.customerId)
    return `${item.garmentName} ${item.versionNumber} ${customer?.firstName ?? ''} ${customer?.surname ?? ''} ${customer?.mobile ?? ''}`
      .toLowerCase().includes(deferredQuery.toLowerCase())
  }), [measurementVersions, customersById, deferredQuery])

  const totalPages = Math.max(1, Math.ceil(filtered.length / 30))
  const currentPage = Math.min(page, totalPages)
  const visible = filtered.slice(
    (currentPage - 1) * 30,
    currentPage * 30
  )
  return (
    <div className="page"><div className="page-heading"><div><span className="eyebrow">Independent records</span><h2>Measurements</h2></div></div>
      <section className="panel"><div className="filter-row"><div className="search-box"><Search size={18} /><input value={query} onChange={(e) => { setQuery(e.target.value); setPage(1) }} placeholder="Search customer or garment" /></div></div>
        {filtered.length ? <div className="measurement-history-grid">{visible.map((version) => {
          const customer = customersById.get(version.customerId)
          return <article className="history-card" key={version.id}><div className="history-card-head"><div><strong>{version.garmentName} · Version {version.versionNumber}</strong><span>{customer ? `${customer.firstName} ${customer.surname} · ${customer.mobile}` : 'Customer unavailable'}</span><span>{version.mode} · {version.unit}</span></div><span className="status gray">{formatDate(version.createdAt)}</span></div><div className="mini-fields">{version.fields.map((field) => <div key={field.key}><span>{field.label}</span><strong>{field.value || '—'} {version.unit === 'Inches' ? 'in' : 'cm'}</strong></div>)}</div><button className="text-button" onClick={() => navigate(`/booking?customer=${version.customerId}&measurementVersion=${version.id}`)} disabled={!customer}><RotateCcw size={14} />Reuse this version</button></article>
        })}</div> : <div className="empty-state"><Search size={28} /><h3>No saved measurement versions</h3><p>Save measurements from a booking to see version history here.</p></div>}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
          paddingTop: 16
        }}>
          <span>{filtered.length.toLocaleString('en-IN')} measurement versions</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button className="secondary"
              disabled={currentPage <= 1}
              onClick={() => setPage(currentPage - 1)}>
              Previous
            </button>
            <span>{currentPage} / {totalPages}</span>
            <button className="secondary"
              disabled={currentPage >= totalPages}
              onClick={() => setPage(currentPage + 1)}>
              Next
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}

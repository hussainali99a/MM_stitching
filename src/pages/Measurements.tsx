import { useDeferredValue, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, CalendarDays, Phone, RotateCcw, Ruler, Search, UserRound } from 'lucide-react'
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
    <div className="page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">Body measurement book</span>
          <h2>Measurements</h2>
          <p className="measurements-description">Each saved version contains the customer’s shared upper and lower body measurements.</p>
        </div>
      </div>
      <section className="panel measurements-panel">
        <div className="measurement-toolbar">
          <div className="search-box measurement-search">
            <Search size={18} />
            <input
              value={query}
              onChange={(e) => { setQuery(e.target.value); setPage(1) }}
              placeholder="Search customer or garment"
            />
          </div>
          <div className="measurement-count">
            <Ruler size={16} />
            <strong>{filtered.length.toLocaleString('en-IN')}</strong>
            <span>{filtered.length === 1 ? 'saved version' : 'saved versions'}</span>
          </div>
        </div>

        {filtered.length ? (
          <div className="measurement-history-grid">
            {visible.map((version) => {
              const customer = customersById.get(version.customerId)
              return (
                <article className="history-card" key={version.id}>
                  <header className="history-card-head">
                    <div className="history-card-title">
                      <span className="history-customer-avatar" aria-hidden="true">
                        {customer ? `${customer.firstName.charAt(0)}${customer.surname.charAt(0)}` : <UserRound size={18} />}
                      </span>
                      <div className="history-card-heading">
                        {customer
                          ? <button type="button" className="history-customer-name" onClick={() => navigate(`/customers/${customer.id}`)}>{customer.firstName} {customer.surname}</button>
                          : <strong>Customer unavailable</strong>}
                        <span className="measurement-version">Body measurements · Version {version.versionNumber}</span>
                      </div>
                    </div>
                    <time className="measurement-date" dateTime={version.createdAt}>
                      <CalendarDays size={14} />
                      {formatDate(version.createdAt)}
                    </time>
                    <div className="history-card-customer">
                      <Phone size={13} />
                      {customer ? <span>{customer.mobile}</span> : <span>Customer record unavailable</span>}
                    </div>
                    <div className="measurement-tags">
                      <span>{version.mode}</span>
                      <span>{version.unit}</span>
                    </div>
                  </header>
                  <div className="mini-fields">
                    {version.fields.map((field) => (
                      <div key={field.key}>
                        <span>{field.label}</span>
                        <strong>{field.value || '—'} {version.unit === 'Inches' ? 'in' : 'cm'}</strong>
                      </div>
                    ))}
                  </div>
                  <footer className="history-card-footer">
                    <button
                      className="reuse-button"
                      type="button"
                      onClick={() => navigate(`/booking?customer=${version.customerId}&measurementVersion=${version.id}`)}
                      disabled={!customer}
                    >
                      <RotateCcw size={15} />
                      <span>Reuse measurements</span>
                      <ArrowRight size={15} />
                    </button>
                  </footer>
                </article>
              )
            })}
          </div>
        ) : (
          <div className="empty-state">
            <Search size={28} />
            <h3>No saved measurement versions</h3>
            <p>Save measurements from a booking to see version history here.</p>
          </div>
        )}

        <div className="measurement-pagination">
          <span>Page {currentPage} of {totalPages}</span>
          <div>
            <button
              className="secondary"
              disabled={currentPage <= 1}
              onClick={() => setPage(currentPage - 1)}
            >
              Previous
            </button>
            <button
              className="secondary"
              disabled={currentPage >= totalPages}
              onClick={() => setPage(currentPage + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}

import { getSupabaseClient } from '../lib/supabase'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, MessageCircle, Pencil, Plus, Search } from 'lucide-react'
import { useApp } from '../context/appContext'
import { formatDate } from '../utils/dates'
import { createWhatsAppBookingMessage, createWhatsAppUrl } from '../utils/whatsapp'

export default function Customers() {
  const { customers, orders, settings, shopId, refreshVersion } = useApp()
  const ordersByCustomer = useMemo(() => {
    const map = new Map<string, typeof orders>()
    for (const order of orders) {
      const existing = map.get(order.customerId)
      if (existing) existing.push(order)
      else map.set(order.customerId, [order])
    }
    return map
  }, [orders])
  const [query, setQuery] = useState('')
  const [field, setField] = useState('All')
  const navigate = useNavigate()

  const PAGE_SIZE = 50
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [loadingPage, setLoadingPage] = useState(true)
  const [pageError, setPageError] = useState('')
  const [customerIds, setCustomerIds] = useState<string[]>([])

  const customersById = useMemo(
    () => new Map(customers.map(customer => [customer.id, customer])),
    [customers]
  )

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const currentPage = page

  const visibleRows = useMemo(
    () => customerIds.flatMap(id => {
      const customer = customersById.get(id)
      return customer ? [customer] : []
    }),
    [customerIds, customersById]
  )

  useEffect(() => {
    if (!shopId) return

    let cancelled = false
    const controller = new AbortController()

    setLoadingPage(true)
    setPageError('')
    setCustomerIds([])

    const timer = setTimeout(async () => {
      try {
        const client = getSupabaseClient()

        const { data, error } = await client
          .rpc('search_customers_page_v2' as never, {
            p_shop_id: shopId,
            p_search: query.trim(),
            p_field: field,
            p_limit: PAGE_SIZE,
            p_offset: (page - 1) * PAGE_SIZE,
          } as never)
          .abortSignal(controller.signal)

        if (cancelled) return
        if (error) throw error

        const rows = (data ?? []) as unknown as {
          customer_id: string
          total_records: number | string
        }[]

        if (rows.length === 0 && page > 1) {
          setPage(1)
          return
        }

        setCustomerIds(rows.map(row => row.customer_id))
        setTotal(Number(rows[0]?.total_records ?? 0))

      } catch (error) {
        if (!cancelled) {
          setPageError(
            error instanceof Error
              ? error.message
              : String((error as { message?: string })?.message
                  ?? 'Unable to load customers.')
          )
          setTotal(0)
        }
      } finally {
        if (!cancelled) setLoadingPage(false)
      }
    }, query.trim() ? 300 : 0)

    return () => {
      cancelled = true
      clearTimeout(timer)
      controller.abort()
    }
  }, [shopId, query, field, page, customers, refreshVersion])


  return (
    <div className="page">
      <div className="page-heading"><div><span className="eyebrow">Customer directory</span><h2>Customers</h2></div><button className="primary" onClick={() => navigate('/booking')}><Plus size={18} />New Booking</button></div>
      <section className="panel">
        <div className="filter-row"><div className="search-box"><Search size={18} /><input value={query} onChange={(e) => { setQuery(e.target.value); setPage(1) }} placeholder="Name, mobile, customer ID or slip number" /></div><select value={field} onChange={(e) => { setField(e.target.value); setPage(1) }}><option>All</option><option>First Name</option><option>Surname</option><option>Mobile</option><option>Customer ID</option><option>Serial Number</option></select></div>
        <div className="table-wrap"><table><thead><tr><th>Customer</th><th>Mobile</th><th>Total Bookings</th><th>Latest Booking</th><th>Upcoming Delivery</th><th>Actions</th></tr></thead><tbody>{visibleRows.map((customer) => {
          const customerOrders = (ordersByCustomer.get(customer.id) ?? [])
          const latest = [...customerOrders].sort((a, b) => b.bookingDate.localeCompare(a.bookingDate))[0]
          const visibleSlipNumber = latest?.manualSlipNumber?.trim() || customer.oldSlipNumber?.trim()
          const upcoming = [...customerOrders].filter((order) => order.status !== 'Delivered' && order.status !== 'Cancelled').sort((a, b) => a.deliveryDate.localeCompare(b.deliveryDate))[0]
          const whatsappMessage = createWhatsAppBookingMessage(customer, latest, settings)
          const whatsappUrl = createWhatsAppUrl(customer.mobile, whatsappMessage)
          return <tr key={customer.id}><td><div className="customer-cell"><div className="initial-avatar">{customer.firstName.charAt(0)}</div><div><button type="button" className="entity-link" onClick={() => navigate(`/customers/${customer.id}`)}>{customer.firstName} {customer.surname}</button>{visibleSlipNumber && <span className="cell-sub">Slip {visibleSlipNumber}</span>}</div></div></td><td>{customer.mobile || '—'}</td><td>{customerOrders.length}</td><td>{latest ? formatDate(latest.bookingDate) : '—'}</td><td>{upcoming ? formatDate(upcoming.deliveryDate) : '—'}</td><td><div className="action-buttons"><button className="icon-button" title="View" onClick={() => navigate(`/customers/${customer.id}`)}><Eye size={16} /></button><button className="icon-button" title="Edit" onClick={() => navigate(`/customers/${customer.id}`)}><Pencil size={16} /></button>{whatsappUrl && <a className="icon-button" href={whatsappUrl} target="_blank" rel="noreferrer" title="Share booking via WhatsApp" aria-label={`Share ${customer.firstName} ${customer.surname} booking via WhatsApp`}><MessageCircle size={16} /></a>}<button className="text-button" onClick={() => navigate(`/booking?customer=${customer.id}`)}>New Booking</button></div></td></tr>
        })}</tbody></table></div>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
          padding: '16px 0'
        }}>
          <span>
            {total === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1}
            {' - '}
            {Math.min(currentPage * PAGE_SIZE, total)}
            {' of '}
            {total.toLocaleString('en-IN')} records
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button className="secondary"
              disabled={loadingPage || currentPage <= 1}
              onClick={() => setPage(currentPage - 1)}>
              Previous
            </button>
            <span>{currentPage} / {totalPages}</span>
            <button className="secondary"
              disabled={loadingPage || currentPage >= totalPages}
              onClick={() => setPage(currentPage + 1)}>
              Next
            </button>
          </div>
        </div>
        {loadingPage && <p role="status">Loading customers...</p>}
        {pageError && <p role="alert">{pageError}</p>}
        {!loadingPage && !pageError && total === 0 && <div className="empty-state"><Search size={28} /><h3>No customers found</h3><p>Try a different name or mobile number.</p></div>}
      </section>
    </div>
  )
}

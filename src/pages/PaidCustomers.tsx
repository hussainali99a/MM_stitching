import { useEffect, useState } from 'react'
import { BadgeCheck, Eye, Search, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { getSupabaseClient } from '../lib/supabase'
import { useApp } from '../context/appContext'
import { formatDateTime } from '../utils/dates'
import type { Database } from '../types/database'

type PaidOrder = Database['public']['Functions']['search_paid_customer_page']['Returns'][number]
type PaymentRow = Pick<Database['public']['Tables']['payments']['Row'],
  'id' | 'amount' | 'payment_method' | 'reference' | 'received_at'
>

const PAGE_SIZE = 50

function money(value: number) {
  return `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
}

export default function PaidCustomers() {
  const { shopId } = useApp()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState<PaidOrder[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<PaidOrder | null>(null)
  const [payments, setPayments] = useState<PaymentRow[]>([])
  const [paymentsLoading, setPaymentsLoading] = useState(false)
  const [paymentsError, setPaymentsError] = useState('')

  useEffect(() => {
    if (!shopId) return
    const controller = new AbortController()
    let cancelled = false
    setLoading(true)
    setError('')

    const timer = window.setTimeout(async () => {
      try {
        const { data, error: searchError } = await getSupabaseClient()
          .rpc('search_paid_customer_page', {
            p_shop_id: shopId,
            p_search: query.trim(),
            p_limit: PAGE_SIZE,
            p_offset: (page - 1) * PAGE_SIZE,
          })
          .abortSignal(controller.signal)
        if (cancelled) return
        if (searchError) throw searchError
        const results = data ?? []
        if (results.length === 0 && page > 1) {
          setPage(1)
          return
        }
        setRows(results.map(row => ({
          ...row,
          total_amount: Number(row.total_amount),
          paid_amount: Number(row.paid_amount),
          payment_count: Number(row.payment_count),
          total_records: Number(row.total_records),
        })))
        setTotal(Number(results[0]?.total_records ?? 0))
      } catch (loadError) {
        if (!cancelled) {
          setRows([])
          setTotal(0)
          setError(loadError instanceof Error
            ? loadError.message
            : String((loadError as { message?: string })?.message ?? 'Unable to load paid customers.'))
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }, query.trim() ? 250 : 0)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [shopId, query, page])

  async function openPaymentHistory(row: PaidOrder) {
    if (!shopId) return
    setSelected(row)
    setPayments([])
    setPaymentsError('')
    setPaymentsLoading(true)
    try {
      const { data, error: paymentError } = await getSupabaseClient()
        .from('payments')
        .select('id, amount, payment_method, reference, received_at')
        .eq('shop_id', shopId)
        .eq('invoice_id', row.invoice_id)
        .order('received_at', { ascending: false })
        .order('id', { ascending: false })
      if (paymentError) throw paymentError
      setPayments(data ?? [])
    } catch (loadError) {
      setPaymentsError(loadError instanceof Error
        ? loadError.message
        : String((loadError as { message?: string })?.message ?? 'Unable to load payment history.'))
    } finally {
      setPaymentsLoading(false)
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">Payment register</span>
          <h2>Paid Customers</h2>
          <p>Fully paid orders · {total.toLocaleString('en-IN')} records</p>
        </div>
      </div>

      <section className="panel">
        <div className="paid-customer-search">
          <Search size={18} />
          <label className="sr-only" htmlFor="paid-customer-search">Search paid customers</label>
          <input
            id="paid-customer-search"
            value={query}
            onChange={event => { setQuery(event.target.value); setPage(1) }}
            placeholder="Search customer, mobile, slip or bill number"
          />
        </div>

        {error && <div className="alert error" role="alert">{error}</div>}

        <div className="table-wrap">
          <table className="paid-customer-table">
            <thead><tr><th>Payment</th><th>Slip / Bill</th><th>Customer</th><th>Order Total</th><th>Paid</th><th>Last Payment</th><th>Details</th></tr></thead>
            <tbody>{rows.map(row => <tr key={row.invoice_id}>
              <td><span className="paid-badge"><BadgeCheck size={15} />PAID</span></td>
              <td><strong>{row.slip_number}</strong><span className="cell-sub">Bill {row.bill_book_number || '—'}</span></td>
              <td><button className="paid-customer-name" type="button" onClick={() => navigate(`/customers/${row.customer_id}`)}>{row.first_name} {row.surname}</button><span className="cell-sub">{row.mobile || 'Mobile not recorded'}</span></td>
              <td>{money(row.total_amount)}</td>
              <td><strong>{money(row.paid_amount)}</strong></td>
              <td><span>{row.paid_at ? formatDateTime(row.paid_at) : '—'}</span><span className="cell-sub">{row.payment_count} {row.payment_count === 1 ? 'payment' : 'payments'}</span></td>
              <td><button className="icon-button" type="button" title="View payment details" aria-label={`View payments for ${row.slip_number}`} onClick={() => void openPaymentHistory(row)}><Eye size={16} /></button></td>
            </tr>)}</tbody>
          </table>
        </div>

        {loading && <p role="status">Loading paid customers…</p>}
        {!loading && !error && total === 0 && <div className="empty-state"><BadgeCheck size={28} /><h3>No paid customers found</h3><p>Fully settled orders will appear here for payment verification.</p></div>}
        <div className="paid-customer-pagination">
          <span>{total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {total.toLocaleString('en-IN')} records</span>
          <div>
            <button className="secondary" disabled={loading || page <= 1} onClick={() => setPage(value => value - 1)}>Previous</button>
            <span>{page} / {totalPages}</span>
            <button className="secondary" disabled={loading || page >= totalPages} onClick={() => setPage(value => value + 1)}>Next</button>
          </div>
        </div>
      </section>

      {selected && <div className="modal-backdrop" onClick={() => setSelected(null)}>
        <section className="modal paid-history-modal" role="dialog" aria-modal="true" aria-labelledby="paid-history-title" onClick={event => event.stopPropagation()}>
          <div className="modal-header">
            <h3 id="paid-history-title">Payment Details · {selected.slip_number}</h3>
            <button className="icon-button" type="button" onClick={() => setSelected(null)} aria-label="Close payment details"><X size={18} /></button>
          </div>
          <p><strong>{selected.first_name} {selected.surname}</strong> · Bill {selected.bill_book_number}</p>
          <div className="paid-history-summary"><span className="paid-badge"><BadgeCheck size={15} />PAID</span><span>Order total <strong>{money(selected.total_amount)}</strong></span><span>Total paid <strong>{money(selected.paid_amount)}</strong></span></div>
          {paymentsLoading && <p role="status">Loading payment history…</p>}
          {paymentsError && <div className="alert error" role="alert">{paymentsError}</div>}
          {!paymentsLoading && !paymentsError && <div className="table-wrap"><table><thead><tr><th>Date</th><th>Method</th><th>Reference</th><th>Amount</th></tr></thead><tbody>{payments.map(payment => <tr key={payment.id}><td>{formatDateTime(payment.received_at)}</td><td>{payment.payment_method}</td><td>{payment.reference || '—'}</td><td><strong>{money(Number(payment.amount))}</strong></td></tr>)}</tbody></table>{payments.length === 0 && <p>No payment transactions were found for this invoice.</p>}</div>}
          <div className="modal-actions"><button className="secondary" type="button" onClick={() => setSelected(null)}>Close</button></div>
        </section>
      </div>}
    </div>
  )
}

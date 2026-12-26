import { baseRate, customizationLines } from '../utils/customizationCharges'
import { createWhatsAppReceipt, createWhatsAppUrl } from '../utils/whatsapp'
import { getSupabaseClient } from '../lib/supabase'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Search, Eye, MessageCircle, CalendarDays, IndianRupee, Printer, Pencil, Save, X } from 'lucide-react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useApp } from '../context/appContext'
import { cuttingDateForDelivery, formatDate, formatDateTime, kolkataToday } from '../utils/dates'
import { showToast } from '../utils/toast'
import type { Customer, Order, OrderStatus } from '../types'

function orderDetailsText(order: Order, customer?: Customer): string {
  const subtotal = order.garments.reduce((sum, garment) => sum + garment.quantity * garment.charge, 0)
  const garmentLines = order.garments.map((garment) => (
    `${garment.name}: ${garment.quantity} × ₹${garment.charge.toLocaleString('en-IN')} = ₹${(garment.quantity * garment.charge).toLocaleString('en-IN')}`
  ))
  const sharedFields = new Map<string, { label: string; value: number | ''; unit: string }>()
  for (const garment of order.garments) {
    const group = ['trouser', 'nada-pajama', 'elastic-trouser', 'pant'].includes(garment.garmentTypeId) ? 'lower' : 'upper'
    for (const field of garment.fields) {
      const key = field.key.includes(':') ? field.key : `${group}:${field.key}`
      const existing = sharedFields.get(key)
      if (!existing || (existing.value === '' && field.value !== '')) {
        sharedFields.set(key, {
          label: field.label.includes(' · ') ? field.label : `${group === 'upper' ? 'Upper Body' : 'Lower Body'} · ${field.label}`,
          value: field.value,
          unit: garment.unit === 'Inches' ? 'in' : 'cm',
        })
      }
    }
  }
  const measurementLines = [...sharedFields.values()].map((field) => `${field.label}: ${field.value === '' ? '—' : field.value} ${field.unit}`)
  return [
    `${order.slipNumber} · Bill ${order.billBookNumber}`,
    `${customer?.firstName ?? ''} ${customer?.surname ?? ''}`.trim(),
    '',
    'Garments',
    ...order.garments.map((garment) => `${garment.name}: Qty ${garment.quantity}, ${garment.fitting}, ${garment.instructions || 'No special instructions'}`),
    '',
    'Billing',
    ...garmentLines,
    `Subtotal ₹${subtotal.toLocaleString('en-IN')}`,
    `Discount ₹${order.payment.discount.toLocaleString('en-IN')}`,
    `Total ₹${order.payment.total.toLocaleString('en-IN')}`,
    `Advance ₹${order.payment.advance.toLocaleString('en-IN')}`,
    `Balance ₹${order.payment.balance.toLocaleString('en-IN')}`,
    '',
    'Body Measurements',
    ...measurementLines,
    '',
    'Payment history',
    ...order.payment.history.map((payment) => `${payment.method} ₹${payment.amount} ${payment.reference}`),
  ].join('\n')
}

function createdAtLabel(timestamp: string, bookingDate: string): string {
  const date = new Date(timestamp)
  if (!timestamp || Number.isNaN(date.getTime())) return 'Created —'

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find(part => part.type === type)?.value
  const createdDate = `${get('year')}-${get('month')}-${get('day')}`
  const createdValue = createdDate === bookingDate
    ? new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }).format(date)
    : formatDateTime(timestamp)

  return `Created ${createdValue}`
}

export default function Orders() {
  const { customers, orders, settings, shopId, refreshVersion, updateOrder, updateOrderMeasurements, recordPayment } = useApp()
  const location = useLocation()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState(params.get('slip') || '')
  const [status, setStatus] = useState('Active')
  const [deliveryDate, setDeliveryDate] = useState('')
  const [preview, setPreview] = useState('')
  const [measurementOrderId, setMeasurementOrderId] = useState('')
  const [measurementDraft, setMeasurementDraft] = useState<Order['garments']>([])
  const [measurementSaving, setMeasurementSaving] = useState(false)
  const [measurementError, setMeasurementError] = useState('')
  const [whatsappOrderId, setWhatsappOrderId] = useState('')
  const [saveError, setSaveError] = useState('')
  const [orderSaveStates, setOrderSaveStates] = useState<Record<string, 'saving' | 'saved'>>({})
  const [paymentOrderId, setPaymentOrderId] = useState('')
  const [paymentAmount, setPaymentAmount] = useState<number | ''>('')
  const [paymentMethod, setPaymentMethod] = useState('Cash')
  const [paymentReference, setPaymentReference] = useState('')
  const [paymentError, setPaymentError] = useState('')
  const [savingPayment, setSavingPayment] = useState(false)
  const [receiptOrderId, setReceiptOrderId] = useState('')
  const [bookingSuccess, setBookingSuccess] = useState(
    typeof (location.state as { bookingSuccess?: unknown } | null)?.bookingSuccess === 'string'
      ? (location.state as { bookingSuccess: string }).bookingSuccess
      : ''
  )
  const paymentIdempotencyKey = useRef<string | null>(null)
  const autoOpenedMeasurementOrderId = useRef('')
  const customersById = useMemo(
    () => new Map(customers.map(customer => [customer.id, customer])),
    [customers]
  )

  async function saveOrder(orderId: string, patch: Partial<(typeof orders)[number]>) {
    setSaveError('')
    setOrderSaveStates(current => ({ ...current, [orderId]: 'saving' }))
    try {
      await updateOrder(orderId, patch)
      setOrderSaveStates(current => ({ ...current, [orderId]: 'saved' }))
      showToast('Order updated successfully.')
    } catch (error) {
      setOrderSaveStates(current => {
        const next = { ...current }
        delete next[orderId]
        return next
      })
      const message = error instanceof Error ? error.message : 'Order update failed.'
      setSaveError(message)
      showToast(message, 'error')
    }
  }

  function editOrderMeasurements(order: Order) {
    setMeasurementDraft(order.garments.map(garment => ({ ...garment, fields: garment.fields.map(field => ({ ...field })) })))
    setMeasurementOrderId(order.id)
    setMeasurementError('')
  }

  function closeOrderMeasurements() {
    setMeasurementOrderId('')
    setMeasurementError('')
    if (params.has('editMeasurements')) {
      const nextParams = new URLSearchParams(params)
      nextParams.delete('editMeasurements')
      setParams(nextParams, { replace: true })
    }
  }

  async function saveOrderMeasurements() {
    if (!measurementOrderId) return
    setMeasurementSaving(true)
    setMeasurementError('')
    try {
      await updateOrderMeasurements(measurementOrderId, measurementDraft)
      closeOrderMeasurements()
      showToast('Existing order measurements updated.')
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Measurements could not be updated.'
      setMeasurementError(message)
      showToast(message, 'error')
    } finally {
      setMeasurementSaving(false)
    }
  }

  useEffect(() => {
    const requestedOrderId = params.get('editMeasurements')
    if (!requestedOrderId) {
      autoOpenedMeasurementOrderId.current = ''
      return
    }
    if (requestedOrderId === autoOpenedMeasurementOrderId.current || measurementOrderId) return
    const requestedOrder = orders.find(order => order.id === requestedOrderId)
    if (requestedOrder) {
      autoOpenedMeasurementOrderId.current = requestedOrderId
      editOrderMeasurements(requestedOrder)
    }
  }, [params, orders, measurementOrderId])

  const whatsappOrder = orders.find(
    order => order.id === whatsappOrderId
  )

  const whatsappCustomer = whatsappOrder
    ? customersById.get(whatsappOrder.customerId)
    : undefined

  const whatsappMessage = whatsappOrder && whatsappCustomer
    ? createWhatsAppReceipt(whatsappOrder, whatsappCustomer)
    : ''

  const whatsappUrl = whatsappCustomer
    ? createWhatsAppUrl(
        whatsappCustomer.mobile,
        whatsappMessage
      )
    : null

  const paymentOrder = orders.find((order) => order.id === paymentOrderId)
  const receiptOrder = orders.find((order) => order.id === receiptOrderId)

  function openPayment(orderId: string) {
    const order = orders.find((item) => item.id === orderId)
    if (!order?.invoiceId) return
    setPaymentOrderId(orderId)
    setPaymentAmount(order.payment.balance)
    setPaymentMethod('Cash')
    setPaymentReference('')
    setPaymentError('')
    paymentIdempotencyKey.current = crypto.randomUUID()
  }

  async function submitPayment(event: FormEvent) {
    event.preventDefault()
    if (!paymentOrder || !paymentOrder.invoiceId) return
    const amount = typeof paymentAmount === 'number' ? Math.round(paymentAmount * 100) / 100 : 0
    if (!Number.isFinite(amount) || amount <= 0 || amount > paymentOrder.payment.balance) {
      const message = 'Enter an amount above ₹0 and no greater than the outstanding balance.'
      setPaymentError(message)
      showToast(message, 'error')
      return
    }
    setSavingPayment(true)
    setPaymentError('')
    try {
      paymentIdempotencyKey.current ??= crypto.randomUUID()
      await recordPayment(
        paymentOrder.invoiceId,
        amount,
        paymentMethod,
        paymentReference.trim(),
        paymentIdempotencyKey.current,
      )
      setPaymentOrderId('')
      paymentIdempotencyKey.current = null
      showToast('Payment recorded successfully.')
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Payment could not be recorded.'
      setPaymentError(message)
      showToast(message, 'error')
    } finally {
      setSavingPayment(false)
    }
  }


  const PAGE_SIZE = 50

  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [orderIds, setOrderIds] = useState<string[]>([])
  const [loadingPage, setLoadingPage] = useState(true)
  const [pageError, setPageError] = useState('')

  const ordersById = useMemo(
    () => new Map(orders.map(order => [order.id, order])),
    [orders]
  )

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const currentPage = page

  const visibleRows = useMemo(
    () => orderIds.flatMap(id => {
      const order = ordersById.get(id)
      return order ? [order] : []
    }).filter(order => status !== 'Active' || (
      order.status !== 'Cancelled' &&
      (order.status !== 'Delivered' || order.payment.balance > 0)
    )),
    [orderIds, ordersById, status]
  )

  useEffect(() => {
    if (!shopId) return

    let cancelled = false
    const controller = new AbortController()

    setLoadingPage(true)
    setPageError('')
    setOrderIds([])

    const timer = setTimeout(async () => {
      try {
        const client = getSupabaseClient()

        const { data, error } = await client
          .rpc('search_orders_page' as never, {
            p_shop_id: shopId,
            p_search: query.trim(),
            p_status: status,
            p_delivery_date: deliveryDate || null,
            p_limit: PAGE_SIZE,
            p_offset: (page - 1) * PAGE_SIZE,
          } as never)
          .abortSignal(controller.signal)

        if (cancelled) return
        if (error) throw error

        const rows = (data ?? []) as unknown as {
          order_id: string
          total_records: number | string
        }[]

        if (rows.length === 0 && page > 1) {
          setPage(1)
          return
        }

        setOrderIds(rows.map(row => row.order_id))
        setTotal(Number(rows[0]?.total_records ?? 0))

      } catch (error) {
        if (!cancelled) {
          setOrderIds([])
          setTotal(0)
          setPageError(
            error instanceof Error
              ? error.message
              : String((error as { message?: string })?.message
                  ?? 'Unable to load orders.')
          )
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
  }, [shopId, query, status, deliveryDate, page, orders, refreshVersion])

  useEffect(() => {
    if (!bookingSuccess) return
    const timer = window.setTimeout(() => setBookingSuccess(''), 5000)
    return () => window.clearTimeout(timer)
  }, [bookingSuccess])


  return (
    <div className="page">
      {bookingSuccess && (
        <div className="app-toast app-toast-success" role="status" aria-live="polite">
          <span>{bookingSuccess}</span>
          <button type="button" onClick={() => setBookingSuccess('')} aria-label="Close notification">×</button>
        </div>
      )}
      <div className="page-heading"><div><span className="eyebrow">Order register</span><h2>Orders</h2></div></div>
      <section className="panel">
        {saveError && <div className="alert error" role="alert">{saveError}</div>}
        <div className="filter-row"><div className="search-box"><Search size={18} /><input value={query} onChange={(e) => { setQuery(e.target.value); setPage(1) }} placeholder="Customer, mobile, slip or bill number" /></div><select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }}><option value="Active">Active Orders</option><option value="Delivered">Delivered Orders</option><option value="Cancelled">Cancelled Orders</option><option value="All">All Orders</option>{['Pending','In Progress','Ready'].map((item) => <option key={item}>{item}</option>)}</select><div className="date-filter"><CalendarDays size={17} /><input type="date" value={deliveryDate} onChange={(e) => { setDeliveryDate(e.target.value); setPage(1) }} /></div></div>
        <div className="table-wrap"><table><thead><tr><th>Slip / Bill</th><th>Customer</th><th>Garments</th><th>Booking / Created</th><th>Trial</th><th>Delivery</th><th>Status</th><th>Total / Balance</th><th>Actions</th></tr></thead><tbody>{visibleRows.map((order) => {
          const customer = customersById.get(order.customerId)!
          return <tr key={order.id}><td><button type="button" className="entity-link" onClick={() => setPreview(`${order.slipNumber} · Bill ${order.billBookNumber}`)}>{order.slipNumber}</button><span className="cell-sub">Bill {order.billBookNumber || '—'}</span></td><td><button type="button" className="entity-link" onClick={() => navigate(`/orders/${order.id}/bill`)}>{customer?.firstName} {customer?.surname}</button><span className="cell-sub">{customer?.mobile}</span></td><td>{order.garments.map((garment) => garment.name).join(', ')}</td><td><strong>{formatDate(order.bookingDate)}</strong><span className="cell-sub">{createdAtLabel(order.createdAt, order.bookingDate)}</span></td><td><input className="table-date" type="date" value={order.trialDate ?? ''} onChange={(e) => void saveOrder(order.id, { trialDate: e.target.value || null })} /></td><td><input className="table-date" type="date" value={order.deliveryDate} onChange={(e) => { const next = e.target.value; if (!next || next < order.bookingDate || (order.trialDate && next < order.trialDate)) { setSaveError('Enter a valid delivery date.'); return } const cuttingDate = cuttingDateForDelivery(next, settings.defaultCuttingDays); void saveOrder(order.id, { deliveryDate: next, cuttingDate }) }} /></td><td><div className="order-status-control"><select className={`status-select status-${order.status === 'In Progress' ? 'in-progress' : order.status.toLowerCase()}`} value={order.status} disabled={orderSaveStates[order.id] === 'saving'} onChange={(e) => void saveOrder(order.id, { status: e.target.value as OrderStatus })}>{['Pending','In Progress','Ready','Delivered','Cancelled'].map((item) => <option key={item}>{item}</option>)}</select>{orderSaveStates[order.id] && <span className={`order-save-state ${orderSaveStates[order.id]}`} role="status">{orderSaveStates[order.id] === 'saving' ? 'Saving…' : 'Saved'}</span>}</div></td><td><strong>₹{order.payment.total.toLocaleString('en-IN')}</strong><span className="cell-sub">Due ₹{order.payment.balance.toLocaleString('en-IN')}</span></td><td><div className="action-buttons"><button className="icon-button" title="View details" onClick={() => setPreview(orderDetailsText(order, customer))}><Eye size={16} /></button><button
  className="icon-button"
  title="Send receipt via WhatsApp"
  aria-label="Send receipt via WhatsApp"
  onClick={() => setWhatsappOrderId(order.id)}
>
  <MessageCircle size={16} />
</button><button className="icon-button" title="Edit order measurements" aria-label="Edit order measurements" onClick={() => editOrderMeasurements(order)}><Pencil size={16} /></button>{order.payment.balance > 0 && <button className="icon-button" title="Record payment" onClick={() => openPayment(order.id)}><IndianRupee size={16} /></button>}<button className="icon-button" title="Print receipt" onClick={() => setReceiptOrderId(order.id)}><Printer size={16} /></button></div></td></tr>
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
        {loadingPage && <p role="status">Loading orders...</p>}
        {pageError && <div className="alert error" role="alert">{pageError}</div>}
        {!loadingPage && !pageError && total === 0 && <div className="empty-state"><Search size={28} /><h3>No orders found</h3></div>}
      </section>
      {measurementOrderId && <div className="modal-backdrop" onClick={() => !measurementSaving && closeOrderMeasurements()}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="edit-order-measurements-title" onClick={event => event.stopPropagation()}><div className="modal-header"><div><span className="eyebrow">Existing order</span><h3 id="edit-order-measurements-title">Edit measurements</h3></div><button type="button" className="icon-button" onClick={event => { event.preventDefault(); event.stopPropagation(); closeOrderMeasurements() }} aria-label="Close measurements"><X size={18} /></button></div>{measurementError && <div className="alert error" role="alert">{measurementError}</div>}<div className="order-measurement-editor">{measurementDraft.map((garment, garmentIndex) => <section key={garment.id}><h4>{garment.name}</h4><div className="measurement-fields">{garment.fields.map((field, fieldIndex) => <label key={field.key}>{field.label}<div className="unit-input"><input type="number" min="0" step="0.25" value={field.value} onChange={event => { const value = event.target.value; setMeasurementDraft(current => current.map((item, index) => index === garmentIndex ? { ...item, fields: item.fields.map((entry, innerIndex) => innerIndex === fieldIndex ? { ...entry, value: value === '' ? '' : Number(value) } : entry) } : item)) }} /></div></label>)}</div></section>)}</div><div className="modal-actions"><button type="button" className="secondary" onClick={closeOrderMeasurements} disabled={measurementSaving}>Cancel</button><button type="button" className="primary" onClick={() => void saveOrderMeasurements()} disabled={measurementSaving}><Save size={16} />{measurementSaving ? 'Saving?' : 'Save order measurements'}</button></div></section></div>}
      {preview && <div className="modal-backdrop" onClick={() => setPreview('')}><div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}><div className="modal-header"><h3>Order Details</h3><button className="icon-button" onClick={() => setPreview('')}>×</button></div><pre>{preview}</pre><div className="modal-actions"><button className="secondary" onClick={() => setPreview('')}>Close</button></div></div></div>}
      {whatsappOrder && (
        <div
          className="modal-backdrop"
          onClick={() => setWhatsappOrderId('')}
        >
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="whatsapp-title"
            onClick={event => event.stopPropagation()}
          >
            <div className="modal-header">
              <h3 id="whatsapp-title">
                Send Receipt via WhatsApp
              </h3>
              <button
                className="icon-button"
                aria-label="Close WhatsApp receipt"
                onClick={() => setWhatsappOrderId('')}
              >
                <X size={18} />
              </button>
            </div>

            <p>
              <strong>Customer:</strong>{' '}
              {whatsappCustomer?.firstName}{' '}
              {whatsappCustomer?.surname}
            </p>

            <p>
              <strong>Mobile:</strong>{' '}
              {whatsappCustomer?.mobile || 'Not available'}
            </p>

            {!whatsappUrl && (
              <div className="alert error" role="alert">
                A valid Indian mobile number is required.
                Update the customer's mobile number before
                sending this receipt.
              </div>
            )}

            <pre style={{
              whiteSpace: 'pre-wrap',
              overflowWrap: 'anywhere',
              background: '#e7f5df',
              color: '#16351e',
              borderRadius: 12,
              padding: 16,
              lineHeight: 1.5,
              maxHeight: '50vh',
              overflowY: 'auto',
            }}>
              {whatsappMessage}
            </pre>

            <div className="modal-actions">
              <button
                className="secondary"
                onClick={() => setWhatsappOrderId('')}
              >
                Close
              </button>

              <button
                className="primary"
                disabled={!whatsappUrl}
                style={{
                  background: '#128c4a',
                  color: '#ffffff',
                }}
                onClick={() => {
                  if (whatsappUrl) {
                    window.open(
                      whatsappUrl,
                      '_blank',
                      'noopener,noreferrer'
                    )
                  }
                }}
              >
                <MessageCircle size={18} />
                Send via WhatsApp
              </button>
            </div>
          </div>
        </div>
      )}
      {paymentOrder && <div className="modal-backdrop" onClick={() => setPaymentOrderId('')}><form className="modal" role="dialog" aria-modal="true" aria-labelledby="payment-title" onSubmit={(event) => void submitPayment(event)} onClick={(event) => event.stopPropagation()}>
        <div className="modal-header"><h3 id="payment-title">Record Payment · {paymentOrder.slipNumber}</h3><button className="icon-button" type="button" onClick={() => setPaymentOrderId('')} aria-label="Close payment form"><X size={18} /></button></div>
        <p>Outstanding balance: ₹{paymentOrder.payment.balance.toLocaleString('en-IN')}</p>
        {paymentError && <div className="alert error" role="alert">{paymentError}</div>}
        <label>Amount<div className="currency-input"><span>₹</span><input type="number" min="0.01" max={paymentOrder.payment.balance} step="0.01" value={paymentAmount} onChange={(event) => { paymentIdempotencyKey.current = crypto.randomUUID(); setPaymentAmount(event.target.value === '' ? '' : Number(event.target.value)) }} required /></div></label>
        <label>Payment method<select value={paymentMethod} onChange={(event) => { paymentIdempotencyKey.current = crypto.randomUUID(); setPaymentMethod(event.target.value) }}><option>Cash</option><option>UPI</option><option>Card</option><option>Bank Transfer</option></select></label>
        <label>Reference (optional)<input value={paymentReference} onChange={(event) => { paymentIdempotencyKey.current = crypto.randomUUID(); setPaymentReference(event.target.value) }} /></label>
        <div className="modal-actions"><button className="secondary" type="button" onClick={() => setPaymentOrderId('')}>Cancel</button><button className="primary" type="submit" disabled={savingPayment}><IndianRupee size={16} />{savingPayment ? 'Saving…' : 'Save Payment'}</button></div>
      </form></div>}
      {receiptOrder && <div className="modal-backdrop" onClick={() => setReceiptOrderId('')}><div className="modal receipt-print" role="dialog" aria-modal="true" aria-labelledby="receipt-title" onClick={(event) => event.stopPropagation()}>
        <div className="modal-header receipt-actions"><h3 id="receipt-title">M.M Stitching · Receipt</h3><button className="icon-button" onClick={() => setReceiptOrderId('')} aria-label="Close receipt"><X size={18} /></button></div>
        <div className="mm-receipt-brand">
          <img
            src="/branding/brand-logo.png"
            alt="MM Stitching Art"
            loading="eager"
          />
          <h3>Customer Receipt</h3>
        </div>
        <p><strong>Slip:</strong> {receiptOrder.slipNumber} · <strong>Bill:</strong> {receiptOrder.billBookNumber}</p>
        <p><strong>Customer:</strong> {customers.find((item) => item.id === receiptOrder.customerId)?.firstName} {customers.find((item) => item.id === receiptOrder.customerId)?.surname}</p>
        <p><strong>Date:</strong> {formatDate(kolkataToday())} · <strong>Delivery:</strong> {formatDate(receiptOrder.deliveryDate)}</p>
        <div className="table-wrap"><table><thead><tr><th>Garment</th><th>Qty</th><th>Rate</th><th>Amount</th></tr></thead><tbody>{receiptOrder.garments.map((garment) => <tr key={garment.id}><td>{garment.name}{customizationLines(garment).length > 0 && <><span className="cell-sub">Stitching: ₹{baseRate(garment).toFixed(2)} / pc</span>{customizationLines(garment).map(l => <span className="cell-sub" key={l.name}>{l.name}: ₹{l.rate.toFixed(2)} / pc</span>)}</>}</td><td>{garment.quantity}</td><td>₹{garment.charge.toFixed(2)}</td><td>₹{(garment.quantity * garment.charge).toFixed(2)}</td></tr>)}</tbody></table></div>
        <p><strong>Subtotal:</strong> ₹{(receiptOrder.payment.total + receiptOrder.payment.discount).toFixed(2)} · <strong>Discount:</strong> ₹{receiptOrder.payment.discount.toFixed(2)} · <strong>Total:</strong> ₹{receiptOrder.payment.total.toFixed(2)}</p>
        <p><strong>Paid:</strong> ₹{receiptOrder.payment.advance.toFixed(2)} · <strong>Balance:</strong> ₹{receiptOrder.payment.balance.toFixed(2)}</p>
        <h4>Payment history</h4>{receiptOrder.payment.history.map((payment) => <p key={payment.id}>{formatDate(payment.receivedAt.slice(0, 10))} · {payment.method} · ₹{payment.amount.toFixed(2)}{payment.reference ? ` · ${payment.reference}` : ''}</p>)}
        <div className="modal-actions receipt-actions"><button className="secondary" onClick={() => setReceiptOrderId('')}>Close</button><button className="primary" onClick={async () => {
          const logo = document.querySelector<HTMLImageElement>('.mm-receipt-brand img')
          if (logo) {
            await logo.decode().catch(() => undefined)
          }
          window.print()
        }}><Printer size={16} />Print / Save PDF</button></div>
      </div></div>}
    </div>
  )
}

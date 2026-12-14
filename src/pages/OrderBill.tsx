import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Save } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useApp } from '../context/appContext'
import { getSupabaseClient } from '../lib/supabase'
import { showToast } from '../utils/toast'
import { baseRate, customizationLines } from '../utils/customizationCharges'

const money = (value: number) => `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

export default function OrderBill() {
  const { orderId = '' } = useParams()
  const { orders, customers, reload, shopId } = useApp()
  const navigate = useNavigate()
  const order = orders.find((item) => item.id === orderId)
  const customer = customers.find((item) => item.id === order?.customerId)
  const [prices, setPrices] = useState<Record<string, string>>(() => Object.fromEntries(
    (order?.garments ?? []).map((item) => [item.id, String(item.charge)])
  ))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    if (order) setPrices(Object.fromEntries(order.garments.map((item) => [item.id, String(item.charge)])))
  }, [order])
  const subtotal = useMemo(() => (order?.garments ?? []).reduce((sum, item) => {
    const amount = Number(prices[item.id])
    return sum + (Number.isFinite(amount) ? amount : 0) * item.quantity
  }, 0), [order, prices])
  const total = subtotal - (order?.payment.discount ?? 0)

  if (!order) return <div className="page"><div className="empty-state"><h2>Order not found</h2><button className="secondary" onClick={() => navigate('/orders')}>Back to orders</button></div></div>

  async function savePrices() {
    if (!shopId || !order) return
    const rows = order.garments.map((item) => ({
      booking_item_id: item.id,
      unit_price: Number(prices[item.id]),
    }))
    if (rows.some((row) => !Number.isFinite(row.unit_price) || row.unit_price < 0)) {
      setError('Enter a valid price of zero or more for every garment.')
      return
    }
    if (total < order.payment.advance) {
      setError('The order total cannot be less than the amount already paid.')
      return
    }
    setSaving(true)
    setError('')
    try {
      const { error: rpcError } = await getSupabaseClient().rpc('update_order_bill_prices' as never, {
        p_shop_id: shopId,
        p_booking_id: order.id,
        p_items: rows,
      } as never)
      if (rpcError) throw rpcError
      await reload()
      showToast('Order bill saved.')
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save the bill.')
    } finally {
      setSaving(false)
    }
  }

  return <div className="page order-bill-page">
    <div className="page-heading">
      <div><span className="eyebrow">Order bill · {order.slipNumber}</span><h2>{customer ? <Link className="entity-link" to={`/customers/${customer.id}`}>{customer.firstName} {customer.surname}</Link> : 'Customer bill'}</h2><p>{customer?.mobile} · Bill {order.billBookNumber || '—'}</p></div>
      <div className="heading-actions"><button type="button" className="secondary" onClick={() => navigate('/orders')}><ArrowLeft size={16} />Back to orders</button><button type="button" className="primary" disabled={saving} onClick={() => void savePrices()}><Save size={16} />{saving ? 'Saving…' : 'Save bill'}</button></div>
    </div>
    {error && <div className="alert error" role="alert">{error}</div>}
    <section className="panel order-bill-panel">
      <div className="order-bill-table-wrap"><table className="order-bill-table"><thead><tr><th>Garment</th><th>Quantity</th><th>Price each</th><th>Amount</th></tr></thead><tbody>{order.garments.map((item) => {
        const price = Number(prices[item.id] ?? item.charge)
        return <tr key={item.id}><td><strong>{item.name}</strong>{customizationLines(item).length > 0 && <><span className="cell-sub">Stitching: {money(baseRate(item))} / garment</span>{customizationLines(item).map((line) => <span className="cell-sub" key={line.name}>{line.name}: {money(line.rate)} / garment</span>)}</>}</td><td>{item.quantity}</td><td><label className="order-bill-price"><span>₹</span><input aria-label={`${item.name} price`} type="number" min="0" step="0.01" value={prices[item.id] ?? item.charge} onChange={(event) => setPrices((current) => ({ ...current, [item.id]: event.target.value }))} /></label></td><td><strong>{money((Number.isFinite(price) ? price : 0) * item.quantity)}</strong></td></tr>
      })}</tbody></table></div>
      <div className="order-bill-summary"><div><span>Subtotal</span><strong>{money(subtotal)}</strong></div>{order.payment.discount > 0 && <div><span>Discount</span><strong>−{money(order.payment.discount)}</strong></div>}<div className="order-bill-total"><span>Total</span><strong>{money(total)}</strong></div><div><span>Paid</span><strong>{money(order.payment.advance)}</strong></div><div className="order-bill-balance"><span>Balance due</span><strong>{money(total - order.payment.advance)}</strong></div></div>
    </section>
  </div>
}

import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Save } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useApp } from '../context/appContext'
import { getSupabaseClient } from '../lib/supabase'
import { showToast } from '../utils/toast'
import { baseRate } from '../utils/customizationCharges'
import type { OrderGarment } from '../types'

const money = (value: number) => `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

interface BillChargeDraft {
  stitching: string
  makkhi: string
  embroidery: string
  cuff: string
  additional: string
}

function chargeDraft(item: OrderGarment): BillChargeDraft {
  return {
    stitching: String(baseRate(item)),
    makkhi: String(item.makkhiCharge ?? 0),
    embroidery: String(item.embroideryCharge ?? 0),
    cuff: String(item.cuffCharge ?? 0),
    additional: String(item.additionalCharge ?? 0),
  }
}

function chargeLines(item: OrderGarment, draft: BillChargeDraft) {
  return [
    ...(item.makkhi || item.woolMakkhi ? [{ key: 'makkhi' as const, label: item.woolMakkhi ? 'Wool Makkhi' : 'Makkhi' }] : []),
    ...(item.embroidery ? [{ key: 'embroidery' as const, label: 'Embroidery' }] : []),
    ...(item.cuff ? [{ key: 'cuff' as const, label: 'Cuff' }] : []),
    { key: 'additional' as const, label: 'Extra cost' },
  ].map(line => ({ ...line, value: Number(draft[line.key]) || 0 }))
}

function lineTotal(item: OrderGarment, draft: BillChargeDraft) {
  return (Number(draft.stitching) || 0) + chargeLines(item, draft).reduce((sum, line) => sum + line.value, 0)
}

export default function OrderBill() {
  const { orderId = '' } = useParams()
  const { orders, customers, reload, shopId } = useApp()
  const navigate = useNavigate()
  const order = orders.find((item) => item.id === orderId)
  const customer = customers.find((item) => item.id === order?.customerId)
  const [charges, setCharges] = useState<Record<string, BillChargeDraft>>(() => Object.fromEntries(
    (order?.garments ?? []).map((item) => [item.id, chargeDraft(item)])
  ))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    if (order) setCharges(Object.fromEntries(order.garments.map((item) => [item.id, chargeDraft(item)])))
  }, [order])
  const subtotal = useMemo(() => (order?.garments ?? []).reduce((sum, item) => {
    return sum + lineTotal(item, charges[item.id] ?? chargeDraft(item)) * item.quantity
  }, 0), [order, charges])
  const total = subtotal - (order?.payment.discount ?? 0)

  if (!order) return <div className="page"><div className="empty-state"><h2>Order not found</h2><button className="secondary" onClick={() => navigate('/orders')}>Back to orders</button></div></div>

  async function savePrices() {
    if (!shopId || !order) return
    const rows = order.garments.map((item) => {
      const draft = charges[item.id] ?? chargeDraft(item)
      const enteredValues = [draft.stitching, ...chargeLines(item, draft).map(line => draft[line.key])].map(Number)
      return {
        booking_item_id: item.id,
        unit_price: lineTotal(item, draft),
        charge_details: {
          makkhiCharge: Number(draft.makkhi) || 0,
          embroideryCharge: Number(draft.embroidery) || 0,
          cuffCharge: Number(draft.cuff) || 0,
          additionalCharge: Number(draft.additional) || 0,
        },
        valid: enteredValues.every(value => Number.isFinite(value) && value >= 0),
      }
    })
    if (rows.some((row) => !row.valid)) {
      setError('Enter valid charges of zero or more for every garment and extra.')
      return
    }
    if (total < order.payment.advance) {
      setError('The order total cannot be less than the amount already paid.')
      return
    }
    setSaving(true)
    setError('')
    try {
      const { error: rpcError } = await getSupabaseClient().rpc('update_order_bill_charges' as never, {
        p_shop_id: shopId,
        p_booking_id: order.id,
        p_items: rows.map(({ booking_item_id, unit_price, charge_details }) => ({ booking_item_id, unit_price, charge_details })),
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
      <div className="order-bill-table-wrap"><table className="order-bill-table"><thead><tr><th>Garment and charges</th><th>Quantity</th><th>Price each</th><th>Amount</th></tr></thead><tbody>{order.garments.map((item) => {
        const draft = charges[item.id] ?? chargeDraft(item)
        const priceEach = lineTotal(item, draft)
        const inputs = [
          { key: 'stitching' as const, label: 'Stitching', value: draft.stitching },
          ...chargeLines(item, draft).map(line => ({ key: line.key, label: line.label, value: draft[line.key] })),
        ]
        return <tr key={item.id}><td><strong>{item.name}</strong><div className="order-bill-charge-inputs">{inputs.map(line => <label key={line.key}>{line.label}<span className="order-bill-price"><span>₹</span><input aria-label={`${item.name} ${line.label} charge`} type="number" min="0" step="0.01" value={line.value} onChange={(event) => setCharges((current) => ({ ...current, [item.id]: { ...draft, [line.key]: event.target.value } }))} /></span></label>)}</div></td><td>{item.quantity}</td><td><strong>{money(priceEach)}</strong></td><td><strong>{money(priceEach * item.quantity)}</strong></td></tr>
      })}</tbody></table></div>
      <div className="order-bill-summary"><div><span>Subtotal</span><strong>{money(subtotal)}</strong></div>{order.payment.discount > 0 && <div><span>Discount</span><strong>−{money(order.payment.discount)}</strong></div>}<div className="order-bill-total"><span>Total</span><strong>{money(total)}</strong></div><div><span>Paid</span><strong>{money(order.payment.advance)}</strong></div><div className="order-bill-balance"><span>Balance due</span><strong>{money(total - order.payment.advance)}</strong></div></div>
    </section>
  </div>
}

import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { Check, ChevronDown, ChevronUp, Plus, Search, Trash2, Save, User } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { GARMENTS } from '../config/garments'
import { addDays, kolkataToday } from '../utils/dates'
import type { Fitting, MeasurementField, MeasurementMode, MeasurementUnit, Order, OrderGarment } from '../types'

interface DraftGarment {
  id: string
  garmentTypeId: string
  name: string
  quantity: number
  charge: number
  mode: MeasurementMode
  unit: MeasurementUnit
  fields: MeasurementField[]
  fitting: Fitting
  instructions: string
  buttonOption?: 'Normal Button' | 'Fancy Button' | 'Clip Button'
  cuttingStatus: 'Pending' | 'Completed'
  measurementVersionId: string
  expanded: boolean
  customName: string
}

function makeGarment(typeId: string): DraftGarment {
  const type = GARMENTS.find((item) => item.id === typeId)!
  return {
    id: `g-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    garmentTypeId: type.id,
    name: type.name,
    quantity: 1,
    charge: type.charge,
    mode: 'Normal',
    unit: 'Inches',
    fields: type.fields.map((label) => ({ key: label, label, value: '' })),
    fitting: 'Medium Fit',
    instructions: '',
    buttonOption: type.id === 'kurta' ? 'Normal Button' : type.id === 'pathani' ? 'Normal Button' : undefined,
    cuttingStatus: 'Pending',
    measurementVersionId: `mv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    expanded: true,
    customName: '',
  }
}

function GarmentIllustration({ id }: { id: string }) {
  return (
    <svg viewBox="0 0 80 84" role="img" aria-label="Garment illustration" className="garment-svg">
      <path d="M28 16 L40 10 L52 16 L64 23 L57 35 L51 31 L51 72 L29 72 L29 31 L23 35 L16 23 Z" fill="#f4f0e6" stroke="#7a6a50" strokeWidth="1.8" />
      {['kurta','pathani','sherwani','perhan','nehru','saya','safari'].includes(id) && <path d="M40 11 L40 72 M32 23 L40 31 L48 23" fill="none" stroke="#9b865d" strokeWidth="1.4" />}
      {['shirt','coatpant','2piece','3piece'].includes(id) && <path d="M40 11 L40 72 M31 16 L40 27 L49 16" fill="#fff" stroke="#9b865d" strokeWidth="1.4" />}
      {['trouser','pant'].includes(id) && <path d="M29 18 L51 18 L49 72 L41 72 L40 38 L39 72 L31 72 Z" fill="#f4f0e6" stroke="#7a6a50" strokeWidth="1.8" />}
    </svg>
  )
}

function KurtaDiagram() {
  return (
    <div className="kurta-diagram">
      <svg viewBox="0 0 220 300" role="img" aria-label="Kurta sample measurement diagram">
        <path d="M78 42 L110 28 L142 42 L176 61 L158 92 L145 82 L145 260 L75 260 L75 82 L62 92 L44 61 Z" fill="#faf8f1" stroke="#6f624b" strokeWidth="2" />
        <path d="M110 29 L110 260 M92 43 L110 64 L128 43" fill="none" stroke="#a48c5c" strokeWidth="2" />
        <g fill="#b58a45" stroke="#fff" strokeWidth="1">
          <circle cx="110" cy="31" r="4"/><circle cx="110" cy="260" r="4"/><circle cx="75" cy="111" r="4"/><circle cx="145" cy="111" r="4"/><circle cx="75" cy="260" r="4"/><circle cx="145" cy="260" r="4"/>
        </g>
        <g stroke="#b58a45" strokeWidth="1.5" fill="none">
          <path d="M110 31 L110 260"/><path d="M75 111 L145 111"/><path d="M75 260 L145 260"/><path d="M75 82 L145 82"/><path d="M44 61 L62 92"/><path d="M158 92 L176 61"/>
        </g>
        <g fill="#4b5563" fontSize="10" fontWeight="700">
          <text x="116" y="145">Length</text><text x="92" y="105">Chest</text><text x="89" y="178">Stomach</text><text x="91" y="254">Daman</text>
          <text x="82" y="76">Shoulder</text><text x="165" y="75">Sleeve</text><text x="18" y="74">Cuff</text>
        </g>
      </svg>
    </div>
  )
}

export default function Booking() {
  const { customers, setCustomers, orders, setOrders, measurementVersions, setMeasurementVersions } = useApp()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const initialToday = kolkataToday()
  const [customerId, setCustomerId] = useState(params.get('customer') || '')
  const [firstName, setFirstName] = useState('')
  const [surname, setSurname] = useState('')
  const [mobile, setMobile] = useState('')
  const [search, setSearch] = useState('')
  const [bookingDate, setBookingDate] = useState(initialToday)
  const [deliveryDate, setDeliveryDate] = useState(addDays(initialToday, 15))
  const cuttingDate = addDays(deliveryDate, -3)
  const [selected, setSelected] = useState<DraftGarment[]>([])
  const [advance, setAdvance] = useState<number | ''>('')
  const [errors, setErrors] = useState<string[]>([])
  const [feedback, setFeedback] = useState('')

  useEffect(() => {
    if (customerId) {
      const customer = customers.find((item) => item.id === customerId)
      if (customer) {
        setFirstName(customer.firstName)
        setSurname(customer.surname)
        setMobile(customer.mobile)
      }
    }
    if (customerId && params.get('reuse') === '1') {
      const previous = [...orders].filter((order) => order.customerId === customerId).sort((a, b) => b.bookingDate.localeCompare(a.bookingDate))[0]
      if (previous) {
        setSelected(previous.garments.map((garment) => ({
          id: `g-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          garmentTypeId: garment.garmentTypeId,
          name: garment.name,
          quantity: garment.quantity,
          charge: garment.charge,
          mode: garment.mode,
          unit: garment.unit,
          fields: garment.fields.map((field) => ({ ...field })),
          fitting: garment.fitting,
          instructions: garment.instructions,
          buttonOption: garment.buttonOption,
          cuttingStatus: 'Pending',
          measurementVersionId: `mv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          expanded: true,
          customName: garment.garmentTypeId === 'other' ? garment.name : '',
        })))
      }
    }
  }, [customerId, customers, params, orders])

  const customerResults = useMemo(() => {
    if (!search.trim()) return []
    const term = search.toLowerCase()
    return customers.filter((customer) => `${customer.firstName} ${customer.surname}`.toLowerCase().includes(term) || customer.mobile.includes(term))
  }, [search, customers])

  const total = selected.reduce((sum, garment) => sum + garment.quantity * garment.charge, 0)
  const advanceNumber = typeof advance === 'number' ? advance : 0
  const balance = Math.max(0, total - advanceNumber)
  const paymentStatus = total === 0 ? 'Pending' : balance === 0 ? 'Paid' : advanceNumber > 0 ? 'Partial' : 'Pending'

  function selectCustomer(id: string) {
    setCustomerId(id)
    setSearch('')
  }

  function toggleGarment(typeId: string) {
    const existing = selected.find((item) => item.garmentTypeId === typeId)
    if (existing) setSelected(selected.filter((item) => item.id !== existing.id))
    else setSelected([...selected, makeGarment(typeId)])
  }

  function updateGarment(id: string, patch: Partial<DraftGarment>) {
    setSelected(selected.map((item) => item.id === id ? { ...item, ...patch } : item))
  }

  function saveMeasurements() {
    if (!selected.length) {
      setErrors(['Select at least one garment before saving measurements.'])
      return
    }
    const newVersions = selected.map((garment) => ({
      id: garment.measurementVersionId,
      garmentName: garment.garmentTypeId === 'other' && garment.customName ? garment.customName : garment.name,
      mode: garment.mode,
      unit: garment.unit,
      fields: garment.fields,
      createdAt: kolkataToday(),
    }))
    setMeasurementVersions([...measurementVersions, ...newVersions])
    setErrors([])
    setFeedback('Measurements saved as a temporary draft. Previous measurement history is preserved.')
  }

  function submitOrder(event: FormEvent) {
    event.preventDefault()
    const issues: string[] = []
    if (!firstName.trim()) issues.push('First name is required.')
    if (!surname.trim()) issues.push('Surname is required.')
    if (!/^([6-9]\d{9})$/.test(mobile)) issues.push('Enter a valid 10-digit Indian mobile number.')
    if (!deliveryDate) issues.push('Delivery date is required.')
    if (!selected.length) issues.push('Select at least one garment.')
    if (selected.some((item) => item.quantity < 1)) issues.push('Garment quantity must be at least 1.')
    if (selected.some((item) => item.charge < 0)) issues.push('Stitching charge cannot be negative.')
    if (advanceNumber < 0 || advanceNumber > total) issues.push('Advance payment must be between ₹0 and the order total.')
    if (issues.length) {
      setErrors(issues)
      setFeedback('')
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }

    let resolvedCustomerId = customerId
    let nextCustomers = customers
    const existing = nextCustomers.find((item) => item.mobile === mobile)
    if (existing) {
      resolvedCustomerId = existing.id
      nextCustomers = nextCustomers.map((item) => item.id === existing.id ? { ...item, firstName: firstName.trim(), surname: surname.trim(), mobile } : item)
    } else {
      resolvedCustomerId = `c-${Date.now()}`
      nextCustomers = [...nextCustomers, { id: resolvedCustomerId, firstName: firstName.trim(), surname: surname.trim(), mobile }]
    }
    setCustomers(nextCustomers)

    const orderGarments: OrderGarment[] = selected.map((item) => ({
      id: item.id,
      garmentTypeId: item.garmentTypeId,
      name: item.garmentTypeId === 'other' && item.customName.trim() ? item.customName.trim() : item.name,
      quantity: item.quantity,
      charge: item.charge,
      mode: item.mode,
      unit: item.unit,
      fields: item.fields,
      fitting: item.fitting,
      instructions: item.instructions,
      buttonOption: item.buttonOption,
      cuttingStatus: 'Pending',
      measurementVersionId: item.measurementVersionId,
    }))

    const nextSlip = `MM-${1001 + orders.length}`
    const newOrder: Order = {
      id: `o-${Date.now()}`,
      slipNumber: nextSlip,
      customerId: resolvedCustomerId,
      bookingDate,
      deliveryDate,
      cuttingDate,
      status: 'Pending',
      garments: orderGarments,
      payment: { total, advance: advanceNumber, balance, status: paymentStatus },
    }
    setOrders([...orders, newOrder])
    setMeasurementVersions([...measurementVersions, ...orderGarments.map((garment) => ({
      id: garment.measurementVersionId,
      garmentName: garment.name,
      mode: garment.mode,
      unit: garment.unit,
      fields: garment.fields,
      createdAt: kolkataToday(),
    }))])
    setErrors([])
    setFeedback(`Mock order ${nextSlip} saved successfully. It is temporary frontend data.`)
  }

  return (
    <div className="page booking-page">
      <div className="page-heading"><div><span className="eyebrow">Unified booking</span><h2>Create New Order</h2></div><div className="heading-actions"><button type="button" className="secondary" onClick={() => navigate('/orders')}>Cancel</button><button type="submit" form="booking-form" className="primary"><Save size={18} />Save Complete Order</button></div></div>
      {errors.length > 0 && <div className="alert error" role="alert"><strong>Please correct the following:</strong><ul>{errors.map((error) => <li key={error}>{error}</li>)}</ul></div>}
      {feedback && <div className="alert success" role="status">{feedback}</div>}
      <form id="booking-form" onSubmit={submitOrder} noValidate>
        <section className="booking-section">
          <div className="section-heading"><span>A</span><div><h3>Customer Details</h3><p>Search an existing customer or enter a new record.</p></div></div>
          <div className="customer-search"><Search size={18} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or mobile number" />{search && customerResults.length === 0 && <span className="search-empty">No customer found</span>}</div>
          {search && customerResults.length > 0 && <div className="search-results">{customerResults.map((customer) => <button type="button" key={customer.id} onClick={() => selectCustomer(customer.id)}><div className="initial-avatar">{customer.firstName.charAt(0)}</div><div><strong>{customer.firstName} {customer.surname}</strong><span>{customer.mobile}</span></div></button>)}</div>}
          <div className="form-grid three">
            <label>First Name <b>*</b><input value={firstName} onChange={(e) => { setFirstName(e.target.value); setCustomerId('') }} placeholder="First name" /></label>
            <label>Surname <b>*</b><input value={surname} onChange={(e) => setSurname(e.target.value)} placeholder="Surname" /></label>
            <label>Mobile Number <b>*</b><input inputMode="numeric" value={mobile} onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="10-digit mobile number" /></label>
          </div>
        </section>

        <section className="booking-section">
          <div className="section-heading"><span>B</span><div><h3>Booking Details</h3><p>Delivery and cutting dates are calculated automatically.</p></div></div>
          <div className="form-grid four">
            <label>Order Slip Number<input value={`MM-${1001 + orders.length}`} readOnly /></label>
            <label>Booking Date<input type="date" value={bookingDate} onChange={(e) => setBookingDate(e.target.value)} /></label>
            <label>Delivery Date<input type="date" value={deliveryDate} onChange={(e) => setDeliveryDate(e.target.value)} /></label>
            <label>Cutting Date<input type="date" value={cuttingDate} readOnly /></label>
          </div>
        </section>

        <section className="booking-section">
          <div className="section-heading"><span>C</span><div><h3>Select Garments</h3><p>Choose one or multiple garment types.</p></div></div>
          <div className="garment-grid">{GARMENTS.map((type) => {
            const active = selected.some((item) => item.garmentTypeId === type.id)
            return <button type="button" key={type.id} className={`garment-card ${active ? 'selected' : ''}`} onClick={() => toggleGarment(type.id)}>
              {active && <span className="garment-check"><Check size={13} /></span>}<GarmentIllustration id={type.id} /><strong>{type.name}</strong>
            </button>
          })}</div>
          {selected.length > 0 && <button type="button" className="secondary add-garment-button" onClick={() => setSelected([...selected, makeGarment(selected[selected.length - 1].garmentTypeId)])}><Plus size={16} />Add Another Garment</button>}
        </section>

        {selected.length > 0 && <section className="booking-section">
          <div className="section-heading"><span>D</span><div><h3>Garment Measurements</h3><p>Independent measurements for each selected garment.</p></div></div>
          <div className="measurement-list">{selected.map((garment) => (
            <article className="measurement-card" key={garment.id}>
              <div className="measurement-header"><div className="measurement-title"><GarmentIllustration id={garment.garmentTypeId} /><div><strong>{garment.garmentTypeId === 'other' && garment.customName ? garment.customName : garment.name}</strong><span>{garment.unit} · {garment.mode} measurement</span></div></div><button type="button" className="icon-button" onClick={() => updateGarment(garment.id, { expanded: !garment.expanded })} aria-label={garment.expanded ? 'Collapse garment' : 'Expand garment'}>{garment.expanded ? <ChevronUp /> : <ChevronDown />}</button></div>
              {garment.expanded && <div className="measurement-body">
                {garment.garmentTypeId === 'other' && <label className="wide-field">Custom garment name<input value={garment.customName} onChange={(e) => updateGarment(garment.id, { customName: e.target.value })} placeholder="Enter garment name" /></label>}
                <div className="form-grid four">
                  <label>Quantity<input type="number" min="1" value={garment.quantity} onChange={(e) => updateGarment(garment.id, { quantity: Number(e.target.value) })} /></label>
                  <label>Measurement Type<select value={garment.mode} onChange={(e) => updateGarment(garment.id, { mode: e.target.value as MeasurementMode })}><option>Normal</option><option>Sample</option></select></label>
                  <label>Measurement Unit<select value={garment.unit} onChange={(e) => updateGarment(garment.id, { unit: e.target.value as MeasurementUnit })}><option>Inches</option><option>Centimeters</option></select></label>
                  <label>Stitching Charge (₹)<input type="number" min="0" value={garment.charge} onChange={(e) => updateGarment(garment.id, { charge: Number(e.target.value) })} /></label>
                </div>
                {(garment.garmentTypeId === 'kurta' || garment.garmentTypeId === 'pathani') && <fieldset className="button-options"><legend>{garment.garmentTypeId === 'kurta' ? 'Button Option' : 'Button Option'}</legend>{(garment.garmentTypeId === 'kurta' ? ['Normal Button','Fancy Button'] : ['Normal Button','Clip Button']).map((option) => <button type="button" key={option} className={garment.buttonOption === option ? 'option active' : 'option'} onClick={() => updateGarment(garment.id, { buttonOption: option as DraftGarment['buttonOption'] })}>{option}</button>)}</fieldset>}
                <fieldset className="fitting-options"><legend>Fitting Preference</legend>{(['Slim Fit','Medium Fit','Loose Fit'] as Fitting[]).map((fit) => <button type="button" key={fit} className={garment.fitting === fit ? 'option active' : 'option'} onClick={() => updateGarment(garment.id, { fitting: fit })}>{fit}</button>)}</fieldset>
                {garment.mode === 'Sample' && garment.garmentTypeId === 'kurta' ? <><KurtaDiagram /><p className="diagram-note">Diagram positions and tailoring terminology require client verification before production use.</p></> : null}
                <div className="measurement-fields">{garment.fields.map((field, index) => <label key={field.key}>{field.label}<div className="unit-input"><input type="number" step="0.1" min="0" value={field.value} onChange={(e) => { const fields = [...garment.fields]; fields[index] = { ...field, value: e.target.value === '' ? '' : Number(e.target.value) }; updateGarment(garment.id, { fields }) }} /><span>{garment.unit === 'Inches' ? 'in' : 'cm'}</span></div></label>)}</div>
                <label className="wide-field">Description / Special Instructions<textarea rows={3} value={garment.instructions} onChange={(e) => updateGarment(garment.id, { instructions: e.target.value })} placeholder="Collar, pockets, sleeve changes, embroidery, or other requirements" /></label>
                <button type="button" className="remove-button" onClick={() => setSelected(selected.filter((item) => item.id !== garment.id))}><Trash2 size={16} />Remove Garment</button>
              </div>}
            </article>
          ))}</div>
        </section>}

        <section className="booking-section">
          <div className="section-heading"><span>E</span><div><h3>Billing & Payment</h3><p>All amounts are in Indian Rupees.</p></div></div>
          <div className="billing-layout">
            <div className="order-summary">{selected.map((garment) => <div className="summary-line" key={garment.id}><div><strong>{garment.garmentTypeId === 'other' && garment.customName ? garment.customName : garment.name}</strong><span>Qty {garment.quantity} × ₹{garment.charge.toLocaleString('en-IN')}</span></div><strong>₹{(garment.quantity * garment.charge).toLocaleString('en-IN')}</strong></div>)}{selected.length === 0 && <div className="empty-inline">No garments selected.</div>}</div>
            <div className="payment-summary"><div><span>Total Amount</span><strong>₹{total.toLocaleString('en-IN')}</strong></div><label>Advance Payment<div className="currency-input"><span>₹</span><input type="number" min="0" max={total} value={advance} onChange={(e) => setAdvance(e.target.value === '' ? '' : Number(e.target.value))} /></div></label><div><span>Remaining Balance</span><strong>₹{balance.toLocaleString('en-IN')}</strong></div><div><span>Payment Status</span><span className={`status ${paymentStatus === 'Paid' ? 'green' : paymentStatus === 'Partial' ? 'amber' : 'gray'}`}>{paymentStatus}</span></div></div>
          </div>
        </section>
        <div className="booking-actions"><button type="button" className="secondary" onClick={saveMeasurements}><Save size={17} />Save Measurements</button><button type="button" className="secondary" onClick={() => setFeedback('No previous order overwrite. Measurement draft remains available.')}><User size={17} />Update Measurements</button><button type="button" className="secondary" onClick={() => navigate('/orders')}>Cancel</button><button type="submit" className="primary"><Save size={17} />Save Complete Order</button></div>
      </form>
    </div>
  )
}

import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { Check, ChevronDown, ChevronUp, Plus, Search, Trash2, Save } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { GARMENTS } from '../config/garments'
import { addDays, formatDate, kolkataToday } from '../utils/dates'
import type { Fitting, MeasurementField, MeasurementMode, MeasurementUnit } from '../types'
import { createBooking, saveMeasurementVersion } from '../services/supabase/adminApi'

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

function makeGarment(typeId: string, unit: MeasurementUnit = 'Inches'): DraftGarment {
  const type = GARMENTS.find((item) => item.id === typeId)!
  return {
    id: `g-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    garmentTypeId: type.id,
    name: type.name,
    quantity: 1,
    charge: type.charge,
    mode: 'Normal',
    unit,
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

const garmentSlugById: Record<string, string> = {
  kurta: 'kurta', saya: 'saya', trouser: 'trouser', pant: 'pant', shirt: 'shirt',
  safari: 'safari-suit', pathani: 'pathani-suit', sherwani: 'sherwani',
  coatpant: 'coat-pant', '2piece': '2-piece-suit', '3piece': '3-piece-suit',
  perhan: 'perhan', nehru: 'nehru-jacket', other: 'other-garments',
}

function garmentSlug(garmentTypeId: string) {
  return garmentSlugById[garmentTypeId] ?? 'other-garments'
}

function GarmentIllustration({ id }: { id: string }) {
  const name = GARMENTS.find((item) => item.id === id)?.name || 'Garment'
  const bodyPaths: Record<string, string> = {
    kurta: 'M29 18 L40 11 L51 18 L62 24 L55 38 L50 33 L50 74 L30 74 L30 33 L25 38 L18 24 Z',
    saya: 'M31 14 L49 14 L53 31 L64 72 L16 72 L27 31 Z',
    trouser: 'M27 14 L53 14 L56 74 L43 74 L40 39 L37 74 L24 74 Z',
    pant: 'M28 14 L52 14 L54 74 L42 74 L40 39 L38 74 L26 74 Z',
    shirt: 'M29 17 L40 12 L51 17 L63 24 L56 37 L51 33 L51 72 L29 72 L29 33 L24 37 L17 24 Z',
    safari: 'M29 16 L40 11 L51 16 L63 23 L56 37 L51 32 L51 73 L29 73 L29 32 L24 37 L17 23 Z',
    pathani: 'M28 17 L40 10 L52 17 L64 24 L56 38 L51 32 L51 76 L29 76 L29 32 L24 38 L16 24 Z',
    sherwani: 'M28 16 L40 10 L52 16 L64 23 L56 37 L51 32 L51 77 L29 77 L29 32 L24 37 L16 23 Z',
    coatpant: 'M29 10 L40 15 L51 10 L63 24 L55 37 L51 31 L51 49 L29 49 L29 31 L25 37 L17 24 Z M30 51 L50 51 L53 76 L42 76 L40 62 L38 76 L27 76 Z',
    '2piece': 'M29 10 L40 15 L51 10 L63 24 L55 37 L51 31 L51 49 L29 49 L29 31 L25 37 L17 24 Z M30 51 L50 51 L53 76 L42 76 L40 62 L38 76 L27 76 Z',
    '3piece': 'M29 10 L40 15 L51 10 L63 24 L55 37 L51 31 L51 49 L29 49 L29 31 L25 37 L17 24 Z M30 51 L50 51 L53 76 L42 76 L40 62 L38 76 L27 76 Z',
    perhan: 'M28 16 L40 10 L52 16 L64 23 L56 37 L51 31 L51 76 L29 76 L29 31 L24 37 L16 23 Z',
    nehru: 'M29 17 L40 11 L51 17 L62 24 L55 37 L50 32 L50 73 L30 73 L30 32 L25 37 L18 24 Z',
    other: 'M28 17 L40 11 L52 17 L63 24 L56 37 L51 32 L51 73 L29 73 L29 32 L24 37 L17 24 Z',
  }
  const isBottom = ['trouser', 'pant'].includes(id)
  const isSuit = ['coatpant', '2piece', '3piece'].includes(id)
  const isCoat = ['coatpant', '2piece', '3piece', 'nehru', 'safari', 'sherwani'].includes(id)
  return (
    <svg viewBox="0 0 80 84" role="img" aria-label={`${name} illustration`} className="garment-svg">
      <path d={bodyPaths[id] || bodyPaths.other} fill="#f4f0e6" stroke="#7a6a50" strokeWidth="1.8" strokeLinejoin="round" />
      {isBottom && <path d="M28 20 L52 20 M40 20 L40 39" fill="none" stroke="#9b865d" strokeWidth="1.4" />}
      {!isBottom && !isSuit && <path d={id === 'saya' ? 'M28 28 L52 28 M22 48 L58 48' : 'M40 12 L40 74'} fill="none" stroke="#9b865d" strokeWidth="1.3" />}
      {isCoat && <path d="M32 16 L40 31 L48 16 M34 31 L40 39 L46 31" fill="none" stroke="#9b865d" strokeWidth="1.5" />}
      {['kurta', 'pathani', 'sherwani', 'perhan'].includes(id) && <path d="M34 24 L40 30 L46 24" fill="none" stroke="#9b865d" strokeWidth="1.2" />}
      {id === 'safari' && <><path d="M31 39 L38 39 L38 47 L31 47 Z M42 39 L49 39 L49 47 L42 47 Z" fill="none" stroke="#9b865d" strokeWidth="1" /><path d="M31 26 L49 26" stroke="#9b865d" strokeWidth="1" /></>}
      {id === 'nehru' && <path d="M35 18 L40 26 L45 18 M34 37 L46 37" fill="none" stroke="#9b865d" strokeWidth="1.2" />}
      {id === '3piece' && <path d="M35 27 L40 39 L45 27 L45 47 L35 47 Z" fill="#e5dcc9" stroke="#9b865d" strokeWidth="1" />}
      {id === '2piece' && <path d="M40 31 L40 48 M36 35 L44 35" fill="none" stroke="#9b865d" strokeWidth="1" />}
    </svg>
  )
}

function KurtaDiagram() {
  return (
    <div className="kurta-diagram">
      <svg viewBox="0 0 220 300" role="img" aria-label="Kurta sample measurement diagram">
        <path d="M78 42 L110 28 L142 42 L176 61 L158 92 L145 82 L145 260 L75 260 L75 82 L62 92 L44 61 Z" fill="#faf8f1" stroke="#6f624b" strokeWidth="2" />
        <path d="M110 29 L110 260 M92 43 L110 64 L128 43" fill="none" stroke="#a48c5c" strokeWidth="2" />
        <g stroke="#b58a45" strokeWidth="1.5" fill="none">
          <path d="M190 31 L190 260 M185 31 L195 31 M185 260 L195 260"/>
          <path d="M78 112 L142 112 M78 106 L78 118 M142 106 L142 118"/>
          <path d="M81 166 L139 166 M81 160 L81 172 M139 160 L139 172"/>
          <path d="M78 245 L142 245 M78 239 L78 251 M142 239 L142 251"/>
          <path d="M78 82 L142 82 M78 77 L78 87 M142 77 L142 87"/>
          <path d="M51 69 L69 94 M48 66 L55 72 M66 91 L73 97"/>
          <path d="M53 73 L64 88 M50 70 L56 76 M61 85 L67 91"/>
          <path d="M48 67 L59 84 M45 64 L51 70 M56 81 L62 87"/>
          <path d="M97 38 Q110 49 123 38"/>
        </g>
        <g fill="#b58a45" stroke="#fff" strokeWidth="1"><circle cx="190" cy="145" r="7"/><circle cx="110" cy="112" r="7"/><circle cx="110" cy="166" r="7"/><circle cx="110" cy="245" r="7"/><circle cx="110" cy="82" r="7"/><circle cx="59" cy="81" r="7"/><circle cx="64" cy="90" r="7"/><circle cx="49" cy="68" r="7"/><circle cx="110" cy="39" r="7"/></g>
        <g fill="white" fontSize="8" fontWeight="800" textAnchor="middle"><text x="190" y="148">1</text><text x="110" y="115">2</text><text x="110" y="169">3</text><text x="110" y="248">4</text><text x="110" y="85">5</text><text x="59" y="84">6</text><text x="64" y="93">7</text><text x="49" y="71">8</text><text x="110" y="42">9</text></g>
      </svg>
      <ol className="diagram-legend" aria-label="Kurta sample measurement key">
        {['Length', 'Chest', 'Stomach', 'Daman', 'Shoulder', 'Sleeve Length', 'Sleeve Monde', 'Cuff', 'Neck'].map((label, index) => <li key={label}><span>{index + 1}</span>{label}</li>)}
      </ol>
    </div>
  )
}

export default function Booking() {
  const { customers, orders, measurementVersions, settings, refreshData } = useApp()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const initialToday = kolkataToday()
  const [customerId, setCustomerId] = useState(params.get('customer') || '')
  const [firstName, setFirstName] = useState('')
  const [surname, setSurname] = useState('')
  const [mobile, setMobile] = useState('')
  const [address, setAddress] = useState('')
  const [search, setSearch] = useState('')
  const [bookingDate, setBookingDate] = useState(initialToday)
  const [deliveryDate, setDeliveryDate] = useState(addDays(initialToday, settings.defaultDeliveryDays))
  const [selected, setSelected] = useState<DraftGarment[]>([])
  const [advance, setAdvance] = useState<number | ''>('')
  const [errors, setErrors] = useState<string[]>([])
  const [feedback, setFeedback] = useState('')
  const [reviewOpen, setReviewOpen] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (customerId) {
      const customer = customers.find((item) => item.id === customerId)
      if (customer) {
        setFirstName(customer.firstName)
        setSurname(customer.surname)
        setMobile(customer.mobile)
        setAddress(customer.address ?? '')
      }
    }
    const versionId = params.get('measurement')
    if (customerId && versionId) {
      const version = measurementVersions.find((item) => item.id === versionId)
      if (version) {
        const garment = makeGarment(version.garmentTypeId)
        setSelected([{ ...garment, mode: version.mode, unit: version.unit, fields: version.fields.map((field) => ({ ...field })) }])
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
  }, [customerId, customers, measurementVersions, params, orders])

  const customerResults = useMemo(() => {
    if (!search.trim()) return []
    const term = search.toLowerCase()
    return customers.filter((customer) => `${customer.firstName} ${customer.surname}`.toLowerCase().includes(term) || customer.mobile.includes(term))
  }, [search, customers])

  const selectedCustomer = useMemo(
    () => customers.find((customer) => customer.id === customerId),
    [customers, customerId],
  )
  const previousOrder = useMemo(() => {
    if (!customerId) return undefined
    return [...orders].filter((order) => order.customerId === customerId).sort((a, b) => b.bookingDate.localeCompare(a.bookingDate))[0]
  }, [customerId, orders])

  const total = selected.reduce((sum, garment) => sum + garment.quantity * garment.charge, 0)
  const advanceNumber = typeof advance === 'number' ? advance : 0
  const balance = Math.max(0, total - advanceNumber)
  const paymentStatus = total === 0 ? 'Pending' : balance === 0 ? 'Paid' : advanceNumber > 0 ? 'Partial' : 'Pending'

  function selectCustomer(id: string) {
    setCustomerId(id)
    setSearch('')
    const customer = customers.find((item) => item.id === id)
    if (customer) {
      setFirstName(customer.firstName)
      setSurname(customer.surname)
      setMobile(customer.mobile)
      setAddress(customer.address ?? '')
    }
    setSelected([])
  }

  function toggleGarment(typeId: string) {
    const existing = selected.find((item) => item.garmentTypeId === typeId)
    if (existing) setSelected(selected.filter((item) => item.id !== existing.id))
    else setSelected([...selected, makeGarment(typeId, settings.measurementUnit)])
  }

  function updateGarment(id: string, patch: Partial<DraftGarment>) {
    setSelected(selected.map((item) => item.id === id ? { ...item, ...patch } : item))
  }

  async function saveMeasurements() {
    if (!selected.length) {
      setErrors(['Select at least one garment before saving measurements.'])
      return
    }
    if (!firstName.trim() || !surname.trim() || !/^([6-9]\d{9})$/.test(mobile)) {
      setErrors(['Enter the customer’s first name, surname, and valid mobile number before saving measurements.'])
      return
    }
    setSaving(true)
    setErrors([])
    try {
      const existing = customers.find((customer) => customer.id === customerId || customer.mobile === mobile)
      const savedVersions = []
      for (const garment of selected) {
        const result = await saveMeasurementVersion({
          customer: { firstName: firstName.trim(), surname: surname.trim(), mobile, address: address.trim() || existing?.address || '' },
          version: {
            slug: garmentSlug(garment.garmentTypeId),
            garmentTypeId: garment.garmentTypeId,
            name: garment.garmentTypeId === 'other' && garment.customName.trim() ? garment.customName.trim() : garment.name,
            customName: garment.customName,
            quantity: garment.quantity,
            charge: garment.charge,
            mode: garment.mode,
            unit: garment.unit,
            fields: garment.fields,
            fitting: garment.fitting,
            instructions: garment.instructions,
            buttonOption: garment.buttonOption,
          },
        })
        savedVersions.push(result.measurementVersion)
        setSelected((current) => current.map((item) => item.id === garment.id
          ? { ...item, measurementVersionId: result.measurementVersion.measurementVersionId }
          : item))
      }
      const resolvedCustomerId = savedVersions[0]?.customerId
      setCustomerId(resolvedCustomerId ?? '')
      setSelected((current) => current.map((garment, index) => ({
        ...garment,
        measurementVersionId: savedVersions[index]?.measurementVersionId ?? garment.measurementVersionId,
      })))
      await refreshData()
      setFeedback(`${savedVersions.length} measurement version(s) saved to Supabase.`)
    } catch (reason) {
      setErrors([reason instanceof Error ? reason.message : 'Could not save measurements.'])
    } finally {
      setSaving(false)
    }
  }

  function submitOrder(event: FormEvent) {
    event.preventDefault()
    const issues: string[] = []
    if (!firstName.trim()) issues.push('First name is required.')
    if (!surname.trim()) issues.push('Surname is required.')
    if (!/^([6-9]\d{9})$/.test(mobile)) issues.push('Enter a valid 10-digit Indian mobile number.')
    if (!deliveryDate) issues.push('Delivery date is required.')
    if (deliveryDate && deliveryDate < bookingDate) issues.push('Delivery date cannot be before the booking date.')
    if (!selected.length) issues.push('Select at least one garment.')
    if (selected.some((item) => item.quantity < 1)) issues.push('Garment quantity must be at least 1.')
    if (selected.some((item) => item.charge < 0)) issues.push('Stitching charge cannot be negative.')
    if (selected.some((item) => item.garmentTypeId === 'other' && !item.customName.trim())) issues.push('Enter the custom name for Other Garments.')
    if (advanceNumber < 0 || advanceNumber > total) issues.push('Advance payment must be between ₹0 and the order total.')
    if (issues.length) {
      setErrors(issues)
      setFeedback('')
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    setErrors([])
    setReviewOpen(true)
  }

  async function confirmSaveOrder() {
    setSaving(true)
    setErrors([])
    try {
      const existing = customers.find((item) => item.id === customerId || item.mobile === mobile)
      const result = await createBooking({
        customer: { firstName: firstName.trim(), surname: surname.trim(), mobile, address: address.trim() || existing?.address || '' },
        booking: {
          bookingDate,
          deliveryDate,
          advance: advanceNumber,
          paymentMethod: 'Cash',
          garments: selected.map((item) => ({
            slug: garmentSlug(item.garmentTypeId),
            garmentTypeId: item.garmentTypeId,
            name: item.garmentTypeId === 'other' && item.customName.trim() ? item.customName.trim() : item.name,
            customName: item.customName.trim(),
            quantity: item.quantity,
            charge: item.charge,
            mode: item.mode,
            unit: item.unit,
            fields: item.fields,
            fitting: item.fitting,
            instructions: item.instructions,
            buttonOption: item.buttonOption,
            measurementVersionId: item.measurementVersionId,
          })),
        },
      })
      setFeedback(`Booking ${result.booking.slipNumber} saved to Supabase.`)
      setReviewOpen(false)
      try { await refreshData() } catch { /* A saved response is authoritative; data can be refreshed from the other screens. */ }
      setCustomerId('')
      setFirstName('')
      setSurname('')
      setMobile('')
      setAddress('')
      setSearch('')
      setBookingDate(kolkataToday())
      setDeliveryDate(addDays(kolkataToday(), settings.defaultDeliveryDays))
      setSelected([])
      setAdvance('')
    } catch (reason) {
      setErrors([reason instanceof Error ? reason.message : 'Could not save the booking.'])
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="page booking-page">
      <div className="page-heading"><div><span className="eyebrow">Unified booking</span><h2>Create New Order</h2></div><div className="heading-actions"><button type="button" className="secondary" onClick={() => navigate('/orders')}>Cancel</button><button type="submit" form="booking-form" className="primary"><Save size={18} />Review Order</button></div></div>
      <div className="backend-note">Bookings are saved to Supabase with the customer, measurements, garment instructions, cutting tasks, and advance payment.</div>
      {errors.length > 0 && <div className="alert error" role="alert"><strong>Please correct the following:</strong><ul>{errors.map((error) => <li key={error}>{error}</li>)}</ul></div>}
      {feedback && <div className="alert success" role="status">{feedback}</div>}
      <form id="booking-form" onSubmit={submitOrder} noValidate>
        <section className="booking-section">
          <div className="section-heading"><span>A</span><div><h3>Customer Details</h3><p>Search an existing customer or enter a new record.</p></div></div>
          <div className="customer-search"><Search size={18} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or mobile number" />{search && customerResults.length === 0 && <span className="search-empty">No customer found</span>}</div>
          {search && customerResults.length > 0 && <div className="search-results">{customerResults.map((customer) => {
            const latest = [...orders].filter((order) => order.customerId === customer.id).sort((a, b) => b.bookingDate.localeCompare(a.bookingDate))[0]
            return <button type="button" key={customer.id} onClick={() => selectCustomer(customer.id)}><div className="initial-avatar">{customer.firstName.charAt(0)}</div><div><strong>{customer.firstName} {customer.surname}</strong><span>{customer.mobile}</span>{latest && <small>{latest.slipNumber} · {latest.garments.map((garment) => garment.name).join(', ')}</small>}</div></button>
          })}</div>}
          <div className="form-grid three">
            <label>First Name <b>*</b><input value={firstName} onChange={(e) => { setFirstName(e.target.value); setCustomerId('') }} placeholder="First name" /></label>
            <label>Surname <b>*</b><input value={surname} onChange={(e) => setSurname(e.target.value)} placeholder="Surname" /></label>
            <label>Mobile Number <b>*</b><input inputMode="numeric" value={mobile} onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="10-digit mobile number" /></label>
            <label className="wide-field">Address<input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Customer address (optional)" /></label>
          </div>
          {selectedCustomer && previousOrder && <div className="previous-order-preview"><div><span className="eyebrow">Latest previous order</span><strong>{previousOrder.slipNumber}</strong></div><div><span>Garments</span><strong>{previousOrder.garments.map((garment) => `${garment.name} × ${garment.quantity}`).join(', ')}</strong></div><div><span>Measurements</span><strong>{previousOrder.garments.map((garment) => garment.fields.map((field) => `${field.label} ${field.value || '—'} ${garment.unit === 'Inches' ? 'in' : 'cm'}`).join(', ')).join(' · ')}</strong></div></div>}
        </section>

        <section className="booking-section">
          <div className="section-heading"><span>B</span><div><h3>Booking Details</h3><p>Set the booking and delivery dates.</p></div></div>
          <div className="form-grid three">
            <label>Order Slip Number<input value="Assigned when saved" readOnly /></label>
            <label>Booking Date<input type="date" value={bookingDate} onChange={(e) => setBookingDate(e.target.value)} /></label>
            <label>Delivery Date<input type="date" value={deliveryDate} onChange={(e) => setDeliveryDate(e.target.value)} /></label>
          </div>
        </section>

        <section className="booking-section">
          <div className="section-heading"><span>C</span><div><h3>Select Garments</h3><p>Choose one or multiple garment types. Displayed demo rates are provisional; confirm the shop price list before quoting.</p></div></div>
          <div className="garment-grid">{GARMENTS.map((type) => {
            const active = selected.some((item) => item.garmentTypeId === type.id)
            return <button type="button" key={type.id} className={`garment-card ${active ? 'selected' : ''}`} onClick={() => toggleGarment(type.id)}>
              {active && <span className="garment-check"><Check size={13} /></span>}<GarmentIllustration id={type.id} /><strong>{type.name}</strong><span className="garment-price">Demo ₹{type.charge.toLocaleString('en-IN')}</span>
            </button>
          })}</div>
          {selected.length > 0 && <button type="button" className="secondary add-garment-button" onClick={() => setSelected([...selected, makeGarment(selected[selected.length - 1].garmentTypeId, settings.measurementUnit)])}><Plus size={16} />Add Another Garment</button>}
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
                  <label>Measurement Type<select value={garment.mode} onChange={(e) => updateGarment(garment.id, { mode: e.target.value as MeasurementMode })}><option value="Normal">Standard measurements</option><option value="Sample">Sample measurement</option></select></label>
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
            <div className="payment-summary"><div><span>Total Amount (provisional)</span><strong>₹{total.toLocaleString('en-IN')}</strong></div><label>Advance Payment<div className="currency-input"><span>₹</span><input type="number" min="0" max={total} value={advance} onChange={(e) => setAdvance(e.target.value === '' ? '' : Number(e.target.value))} /></div></label><div><span>Remaining Balance</span><strong>₹{balance.toLocaleString('en-IN')}</strong></div><div><span>Payment Status</span><span className={`status ${paymentStatus === 'Paid' ? 'green' : paymentStatus === 'Partial' ? 'amber' : 'gray'}`}>{paymentStatus}</span></div></div>
          </div>
        </section>
        <div className="booking-actions"><button type="button" className="secondary" onClick={() => { void saveMeasurements() }} disabled={saving}><Save size={17} />{saving ? 'Saving…' : 'Save New Measurement Version'}</button><button type="button" className="secondary" onClick={() => navigate('/orders')}>Cancel</button><button type="submit" className="primary" disabled={saving}><Save size={17} />Review & Save Order</button></div>
      </form>
      {reviewOpen && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setReviewOpen(false) }}><div className="modal booking-review" role="dialog" aria-modal="true" aria-labelledby="booking-review-title"><div className="modal-header"><div><span className="eyebrow">Final check</span><h3 id="booking-review-title">Review booking</h3></div><button type="button" className="icon-button" aria-label="Close booking review" onClick={() => setReviewOpen(false)}>×</button></div>
        <div className="review-details"><p><strong>Customer</strong><span>{firstName} {surname} · {mobile}</span></p><p><strong>Order</strong><span>{`Slip assigned on save · booked ${formatDate(bookingDate)} · delivery ${formatDate(deliveryDate)} · cutting ${formatDate(addDays(deliveryDate, -3))}`}</span></p></div>
        <div className="review-garments">{selected.map((garment) => <div className="summary-line" key={garment.id}><div><strong>{garment.garmentTypeId === 'other' && garment.customName ? garment.customName : garment.name} × {garment.quantity}</strong><span>{garment.fitting} · {garment.fields.filter((field) => field.value !== '').length} measurements entered</span></div><strong>₹{(garment.quantity * garment.charge).toLocaleString('en-IN')}</strong></div>)}</div>
        <p className="provisional-note">Rates are provisional demo values. Confirm them with the shop price list before treating this amount as a quote.</p>
        <div className="review-total"><span>Total · {paymentStatus}</span><strong>₹{total.toLocaleString('en-IN')}</strong></div>
        <div className="modal-actions"><button type="button" className="secondary" onClick={() => setReviewOpen(false)} disabled={saving}>Back to booking</button><button type="button" className="primary" onClick={() => { void confirmSaveOrder() }} disabled={saving}><Save size={16} />{saving ? 'Saving booking…' : 'Save booking'}</button></div>
      </div></div>}
    </div>
  )
}

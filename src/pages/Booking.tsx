import { getGarmentImage } from '../utils/garmentImages'
import { useGarmentCategories } from '../config/useGarmentCategories'
import type { GarmentType } from '../types'
import { useDeferredValue, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { Check, ChevronDown, ChevronUp, Plus, Search, Trash2, Save, User } from 'lucide-react'
import { useApp } from '../context/appContext'
import { getSupabaseClient } from '../lib/supabase'
import DatePicker from '../components/DatePicker'
import { GARMENTS } from '../config/garments'
import { addDays, kolkataToday } from '../utils/dates'
import { combinedRate, baseRate, customizationLines, cents } from '../utils/customizationCharges'
import { calculateBalance } from '../utils/money'
import { showToast } from '../utils/toast'
import type { Fitting, MeasurementField, MeasurementMode, MeasurementUnit, MeasurementVersion, OrderGarment } from '../types'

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
  makkhi: boolean
  woolMakkhi?: boolean
  makkhiCharge?: number
  embroideryCharge?: number
  additionalCharge?: number
  embroidery: boolean
  customizationNotes: string
  cuttingStatus: 'Pending' | 'Completed'
  cuttingScheduled: boolean
  measurementVersionId: string
  expanded: boolean
  customName: string
}

function normalizeMobile(value: string | null | undefined): string {
  return (value ?? '').replace(/\D/g, '').slice(0, 10)
}

function makeGarment(typeId: string, categories: GarmentType[]): DraftGarment {
  const type = categories.find((item) => item.id === typeId)
  if (!type) throw new Error('Garment category is unavailable.')
  return {
    id: `g-${crypto.randomUUID()}`,
    garmentTypeId: type.id,
    name: type.name,
    quantity: 1,
    charge: type.charge,
    mode: 'Normal',
    unit: 'Inches',
    fields: type.fields.map((label) => ({ key: label, label, value: '' })),
    fitting: 'Medium Fit',
    instructions: '',
    makkhi: false,
    embroidery: false,
    customizationNotes: '',
    buttonOption: type.id === 'kurta' ? 'Normal Button' : type.id === 'pathani' ? 'Normal Button' : undefined,
    cuttingStatus: 'Pending',
    cuttingScheduled: true,
    measurementVersionId: '',
    expanded: true,
    customName: '',
  }
}

function makeDraftFromVersion(version: MeasurementVersion): DraftGarment {
  const garmentType = GARMENTS.find((item) => item.id === version.garmentTypeId)
  return {
    id: `saved-${version.id}`,
    garmentTypeId: version.garmentTypeId,
    name: version.garmentName,
    quantity: 1,
    charge: garmentType?.charge ?? 0,
    mode: version.mode,
    unit: version.unit,
    fields: version.fields.map((field) => ({ ...field })),
    fitting: 'Medium Fit',
    instructions: '',
    buttonOption: undefined,
    makkhi: false,
    embroidery: false,
    customizationNotes: '',
    cuttingStatus: 'Pending',
    cuttingScheduled: true,
    measurementVersionId: version.id,
    expanded: true,
    customName: '',
  }
}

function reuseGarment(garment: OrderGarment): DraftGarment {
  return {
    id: `reuse-${garment.id}`,
    garmentTypeId: garment.garmentTypeId,
    name: garment.name,
    quantity: garment.quantity,
    charge: baseRate(garment),
    woolMakkhi: garment.woolMakkhi,
    makkhiCharge: garment.makkhiCharge,
    embroideryCharge: garment.embroideryCharge,
    additionalCharge: garment.additionalCharge,
    mode: garment.mode,
    unit: garment.unit,
    fields: garment.fields.map((field) => ({ ...field })),
    fitting: garment.fitting,
    instructions: garment.instructions,
    buttonOption: garment.buttonOption,
    makkhi: garment.makkhi,
    embroidery: garment.embroidery,
    customizationNotes: garment.customizationNotes,
    cuttingStatus: 'Pending',
    cuttingScheduled: garment.cuttingScheduled,
    measurementVersionId: garment.measurementVersionId,
    expanded: true,
    customName: garment.garmentTypeId === 'other' ? garment.name : '',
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
        <g fill="#4b5563" fontSize="11" fontWeight="700">
          <text x="116" y="145">Length</text><text x="92" y="105">Chest</text><text x="89" y="178">Stomach</text><text x="91" y="254">Daman</text>
          <text x="82" y="76">Shoulder</text><text x="165" y="75">Sleeve</text><text x="18" y="74">Cuff</text>
        </g>
      </svg>
    </div>
  )
}

export default function Booking() {
  const {
    garments: activeGarments,
    loading: garmentsLoading,
    error: garmentsError
  } = useGarmentCategories()

  const {
    customers,
    orders,
    measurementVersions,
    settings,
    shopId,
    reload,
    saveBooking: persistBooking,
    saveMeasurements: persistMeasurements,
  } = useApp()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [workflowMode, setWorkflowMode] = useState<'historical' | 'booking'>(
    params.get('mode') === 'historical' ? 'historical' : 'booking'
  )
  const [historicalSlip, setHistoricalSlip] = useState('')
  const [historicalFirstName, setHistoricalFirstName] = useState('')
  const [historicalSurname, setHistoricalSurname] = useState('')
  const [historicalMobile, setHistoricalMobile] = useState('')
  const [historicalAddress, setHistoricalAddress] = useState('')
  const [historicalGarmentId, setHistoricalGarmentId] = useState<string | null>(null)
  const [historicalGarmentName, setHistoricalGarmentName] = useState('')
  const [historicalGarmentDescription, setHistoricalGarmentDescription] = useState('')
  const [historicalNotes, setHistoricalNotes] = useState('')
  const initialToday = kolkataToday()
  const [customerId, setCustomerId] = useState(params.get('customer') || '')
  const selectedCustomer = customers.find((item) => item.id === customerId)
  const [firstName, setFirstName] = useState('')
  const [surname, setSurname] = useState('')
  const [mobile, setMobile] = useState('')
  const [address, setAddress] = useState('')
  const resolvedCustomerId = selectedCustomer?.id ?? ''
  const resolvedFirstName = selectedCustomer?.firstName ?? firstName
  const resolvedSurname = selectedCustomer?.surname ?? surname
  const resolvedMobile = normalizeMobile(selectedCustomer?.mobile ?? mobile)
  const resolvedAddress = selectedCustomer?.address ?? address
  const [search, setSearch] = useState('')
  const [bookingDate, setBookingDate] = useState(initialToday)
  const [deliveryDate, setDeliveryDate] = useState(addDays(initialToday, settings.defaultDeliveryDays))
  const [manualSlipNumber, setManualSlipNumber] = useState('')
  const [selected, setSelected] = useState<DraftGarment[]>(() => {
    const savedVersion = measurementVersions.find((version) => (
      version.id === params.get('measurementVersion') && version.customerId === customerId
    ))
    if (savedVersion) return [makeDraftFromVersion(savedVersion)]
    if (!customerId || params.get('reuse') !== '1') return []
    const previous = [...orders]
      .filter((order) => order.customerId === customerId && (!params.get('order') || order.id === params.get('order')))
      .sort((a, b) => b.bookingDate.localeCompare(a.bookingDate))[0]
    return previous?.garments.map(reuseGarment) ?? []
  })
  const [advance, setAdvance] = useState<number | ''>('')
  const [discount, setDiscount] = useState<number | ''>(0)
  const [errors, setErrors] = useState<string[]>([])
  const [feedback, setFeedback] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const submissionLock = useRef(false)
  const idempotencyKey = useRef<string | null>(null)
  const idempotencyFingerprint = useRef('')
  const deferredSearch = useDeferredValue(search)
  const [historicalMatches, setHistoricalMatches] = useState<{
    id: string
    customer_id: string | null
    old_slip_number: string
    first_name: string
    surname: string
  }[]>([])

  useEffect(() => {
    if (!shopId || !deferredSearch.trim()) {
      setHistoricalMatches([])
      return
    }
    const controller = new AbortController()
    let cancelled = false
    const timer = window.setTimeout(async () => {
      const { data, error } = await getSupabaseClient().rpc('search_old_register_page', {
        p_shop_id: shopId,
        p_search: deferredSearch.trim(),
        p_limit: 10,
        p_offset: 0,
      }).abortSignal(controller.signal)
      if (cancelled) return
      if (error) {
        setHistoricalMatches([])
        return
      }
      setHistoricalMatches((data ?? []).map(record => ({
        id: record.id,
        customer_id: record.customer_id,
        old_slip_number: record.old_slip_number,
        first_name: record.first_name,
        surname: record.surname,
      })))
    }, 200)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [shopId, deferredSearch])

  const customerSearchIndex = useMemo(() => {
    const ordersByCustomer = new Map<string, string[]>()

    for (const order of orders) {
      const values = ordersByCustomer.get(order.customerId) ?? []
      values.push(order.slipNumber, order.billBookNumber)
      ordersByCustomer.set(order.customerId, values)
    }

    return customers.map(customer => ({
      customer,
      searchable: [
        customer.firstName,
        customer.surname,
        normalizeMobile(customer.mobile),
        String(customer.serialNumber),
        customer.id,
        ...(ordersByCustomer.get(customer.id) ?? []),
      ].join(' ').toLowerCase(),
    }))
  }, [customers, orders])

  const customerResults = useMemo(() => {
    const term = deferredSearch.trim().toLowerCase()
    if (!term) return []

    return customerSearchIndex
      .filter(entry => entry.searchable.includes(term))
      .map(entry => entry.customer)
  }, [deferredSearch, customerSearchIndex])

  const total = selected.reduce((sum, garment) => (
    sum + cents(combinedRate(garment)) * garment.quantity
  ), 0) / 100
  const advanceNumber = typeof advance === 'number' ? Math.round(advance * 100) / 100 : 0
  const discountNumber = typeof discount === 'number' ? Math.round(discount * 100) / 100 : 0
  const netTotal = total - discountNumber
  const balance = calculateBalance(total, discountNumber, advanceNumber)
  const paymentStatus = netTotal === 0 ? 'Paid' : balance === 0 ? 'Paid' : advanceNumber > 0 ? 'Partial' : 'Pending'

  function selectCustomer(id: string) {
    if (id !== customerId) {
      setSelected([])
      setFeedback('')
      setErrors([])
    }
    setCustomerId(id)
    setSearch('')
  }

  function toggleGarment(typeId: string) {
    const existing = selected.find((item) => item.garmentTypeId === typeId)
    if (existing) setSelected(selected.filter((item) => item.id !== existing.id))
    else setSelected([...selected, ({...makeGarment(typeId, activeGarments), unit: settings.measurementUnit})])
  }

  function updateGarment(id: string, patch: Partial<DraftGarment>) {
    setSelected(current => current.map(item => {
      if (item.id !== id) return item
      const changed = patch.fields !== undefined ||
        patch.unit !== undefined ||
        patch.mode !== undefined ||
        patch.customName !== undefined
      return {
        ...item,
        ...(changed ? { measurementVersionId: '' } : {}),
        ...patch,
      }
    }))
  }

  async function saveMeasurementDrafts() {
    if (submitting || submissionLock.current) return
    if (!selected.length) {
      setErrors(['Select at least one garment before saving measurements.'])
      return
    }
    if (!resolvedFirstName.trim() || !resolvedSurname.trim() || !/^([6-9]\d{9})$/.test(normalizeMobile(resolvedMobile))) {
      setErrors(['Enter a customer name and valid 10-digit Indian mobile number before saving measurements.'])
      return
    }

    setSubmitting(true)
    setErrors([])
    try {
      const savedIds = await persistMeasurements(
        {
          customerId: resolvedCustomerId,
          firstName: resolvedFirstName,
          surname: resolvedSurname,
          mobile: normalizeMobile(resolvedMobile),
          address: resolvedAddress,
        },
        selected.map((garment) => ({
          ...garment,
          name: garment.garmentTypeId === 'other' && garment.customName.trim()
            ? garment.customName.trim()
            : garment.name,
        })),
      )
      setSelected((current) => current.map((garment, index) => ({
        ...garment,
        measurementVersionId: savedIds[index],
      })))
      showToast('Measurement versions saved successfully. Earlier versions are preserved.')
      navigate('/measurements')
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : 'Measurements could not be saved.'
      setErrors([message])
      showToast(message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  async function registerHistoricalCustomer(event: FormEvent) {
    event.preventDefault()
    if (!shopId || submitting || submissionLock.current) return

    const issues: string[] = []
    if (!historicalSlip.trim()) issues.push('Original old slip number is required.')
    if (!historicalFirstName.trim()) issues.push('First name is required.')
    if (!historicalSurname.trim()) issues.push('Surname is required.')
    if (historicalSlip.trim().length > 40) issues.push('Original old slip number must be 40 characters or fewer.')
    if (issues.length) {
      setErrors(issues)
      setFeedback('')
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }

    setSubmitting(true)
    setErrors([])
    setFeedback('')
    submissionLock.current = true
    try {
      const { data, error } = await getSupabaseClient().rpc('save_old_register_record', {
        p_shop_id: shopId,
        p_record_id: null,
        p_customer_id: null,
        p_old_slip_number: historicalSlip.trim(),
        p_first_name: historicalFirstName.trim(),
        p_surname: historicalSurname.trim(),
        p_mobile: normalizeMobile(historicalMobile) || null,
        p_address: historicalAddress.trim() || null,
        p_garment_type_id: historicalGarmentId,
        p_garment_type: historicalGarmentName.trim() || null,
        p_garment_description: historicalGarmentDescription.trim() || null,
        p_measurement_mode: null,
        p_measurement_unit: null,
        p_measurement_fields: [],
        p_historical_notes: historicalNotes.trim() || null,
      })
      if (error?.code === '23505') {
        throw new Error('That original old slip number already exists in this shop.')
      }
      if (error) throw error
      const customerId = data?.[0]?.customer_id
      if (!customerId) throw new Error('The customer was saved, but their profile could not be opened.')

      await reload()
      showToast('Historical customer registered successfully.')
      navigate(`/customers/${customerId}`)
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : 'Historical customer could not be registered.'
      setErrors([message])
      showToast(message, 'error')
    } finally {
      submissionLock.current = false
      setSubmitting(false)
    }
  }

  async function submitOrder(event: FormEvent) {
    event.preventDefault()
    if (submissionLock.current || submitting) return
    const issues: string[] = []
    if (!resolvedFirstName.trim()) issues.push('First name is required.')
    if (!resolvedSurname.trim()) issues.push('Surname is required.')
    if (!/^([6-9]\d{9})$/.test(normalizeMobile(resolvedMobile))) issues.push('Enter a valid 10-digit Indian mobile number.')
    if (!resolvedCustomerId && customers.some((customer) => normalizeMobile(customer.mobile) === normalizeMobile(resolvedMobile))) {
      issues.push('This mobile number is already registered. Select the existing customer instead.')
    }
    if (manualSlipNumber.trim()) {
      if (manualSlipNumber.trim().length > 40) issues.push('Order slip number must be 40 characters or fewer.')
      if (orders.some((order) => order.manualSlipNumber?.trim() === manualSlipNumber.trim())) {
        issues.push('This order slip number is already used. Enter a different slip number.')
      }
    }
    if (!bookingDate) issues.push('Booking date is required.')
    if (!deliveryDate) issues.push('Delivery date is required.')
    if (deliveryDate && bookingDate && deliveryDate < bookingDate)
      issues.push('Delivery cannot be before booking.')
    if (!selected.length) issues.push('Select at least one garment.')
    if (selected.some((item) => !Number.isInteger(item.quantity) || item.quantity < 1)) issues.push('Garment quantity must be a positive whole number.')
    if (selected.some((item) => !Number.isFinite(item.charge) || item.charge < 0)) issues.push('Stitching charges must be valid non-negative amounts.')
    if (selected.some(g => customizationLines(g).some(l => !Number.isFinite(l.rate) || l.rate < 0) || !Number.isFinite(combinedRate(g)))) issues.push('Customization charges must be valid non-negative amounts.')
    if (!Number.isFinite(discountNumber) || discountNumber < 0 || discountNumber > total) issues.push('Discount must be between ₹0 and the order total.')
    if (!Number.isFinite(advanceNumber) || advanceNumber < 0 || advanceNumber > netTotal) issues.push('Advance payment must be between ₹0 and the discounted total.')
    if (issues.length) {
      setErrors(issues)
      setFeedback('')
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }

    const orderGarments: OrderGarment[] = selected.map((item) => ({
      id: item.id,
      garmentTypeId: item.garmentTypeId,
      name: item.garmentTypeId === 'other' && item.customName.trim() ? item.customName.trim() : item.name,
      quantity: item.quantity,
      charge: combinedRate(item),
      woolMakkhi: item.woolMakkhi,
      makkhiCharge: item.makkhiCharge ?? 0,
      embroideryCharge: item.embroideryCharge ?? 0,
      additionalCharge: item.additionalCharge ?? 0,
      mode: item.mode,
      unit: item.unit,
      fields: item.fields,
      fitting: item.fitting,
      instructions: item.instructions,
      buttonOption: item.buttonOption,
      makkhi: item.makkhi,
      embroidery: item.embroidery,
      customizationNotes: item.customizationNotes,
      cuttingStatus: 'Pending',
      cuttingScheduled: true,
      measurementVersionId: item.measurementVersionId,
    }))

    setSubmitting(true)
    setErrors([])
    setFeedback('')
    try {
      const fingerprint = JSON.stringify({
        customerId: resolvedCustomerId, firstName: resolvedFirstName, surname: resolvedSurname,
        mobile: normalizeMobile(resolvedMobile), address: resolvedAddress, bookingDate, deliveryDate, manualSlipNumber,
        garments: orderGarments, discount: discountNumber, advance: advanceNumber,
      })
      if (idempotencyKey.current === null || idempotencyFingerprint.current !== fingerprint) {
        idempotencyKey.current = crypto.randomUUID()
        idempotencyFingerprint.current = fingerprint
      }
      submissionLock.current = true
      const bookingIdempotencyKey = idempotencyKey.current
      const slipNumber = await persistBooking({
        customerId: resolvedCustomerId,
        firstName: resolvedFirstName,
        surname: resolvedSurname,
        mobile: normalizeMobile(resolvedMobile),
        address: resolvedAddress,
        bookingDate,
        deliveryDate,
        manualSlipNumber: manualSlipNumber.trim(),
        trialDate: null,
        urgent: false,
        garments: orderGarments,
        discount: discountNumber,
        advance: advanceNumber,
        idempotencyKey: bookingIdempotencyKey,
      })
      idempotencyKey.current = null
      idempotencyFingerprint.current = ''
      navigate('/orders', {
        replace: true,
        state: { bookingSuccess: `Order ${slipNumber} booked successfully.` },
      })
    } catch (saveError) {
      submissionLock.current = false
      setErrors([saveError instanceof Error ? saveError.message : 'Order could not be saved.'])
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="page booking-page">
      <div className="page-heading">
        <div><span className="eyebrow">Unified booking</span><h2>{workflowMode === 'historical' ? 'Register Historical Customer' : 'Create New Order'}</h2></div>
        <div className="heading-actions">
          <button type="button" className="secondary" onClick={() => navigate('/orders')}>Cancel</button>
          {workflowMode === 'booking' && <button type="submit" form="booking-form" className="primary" disabled={submitting || feedback.startsWith("Order ")}><Save size={18} />Save Complete Order</button>}
          {workflowMode === 'historical' && <button type="submit" form="historical-customer-form" className="primary" disabled={submitting}><Save size={18} />{submitting ? 'Saving…' : 'Register Historical Customer'}</button>}
        </div>
      </div>
      <div className="workflow-switch" role="tablist" aria-label="Booking workflow">
        <button type="button" role="tab" aria-selected={workflowMode === 'historical'} className={workflowMode === 'historical' ? 'active' : ''} onClick={() => { setWorkflowMode('historical'); setErrors([]); setFeedback('') }}>Register Existing Customer</button>
        <button type="button" role="tab" aria-selected={workflowMode === 'booking'} className={workflowMode === 'booking' ? 'active' : ''} onClick={() => { setWorkflowMode('booking'); setErrors([]); setFeedback('') }}>Create New Booking</button>
      </div>
      {errors.length > 0 && <div className="alert error" role="alert"><strong>Please correct the following:</strong><ul>{errors.map((error) => <li key={error}>{error}</li>)}</ul></div>}
      {feedback && <div className="alert success" role="status">{feedback}</div>}
      {workflowMode === 'historical' ? (
        <form id="historical-customer-form" onSubmit={registerHistoricalCustomer} noValidate>
          <section className="booking-section">
            <div className="section-heading"><span>A</span><div><h3>Historical Customer Details</h3><p>Register a physical register customer without creating an order.</p></div></div>
            <div className="form-grid three">
              <label>Original Old Slip Number <b>*</b><input value={historicalSlip} onChange={event => setHistoricalSlip(event.target.value)} required maxLength={40} autoComplete="off" placeholder="018757" /></label>
              <label>First Name <b>*</b><input value={historicalFirstName} onChange={event => setHistoricalFirstName(event.target.value)} required maxLength={100} placeholder="First name" /></label>
              <label>Surname <b>*</b><input value={historicalSurname} onChange={event => setHistoricalSurname(event.target.value)} required maxLength={100} placeholder="Surname" /></label>
              <label>Mobile Number<input inputMode="numeric" value={historicalMobile} onChange={event => setHistoricalMobile(normalizeMobile(event.target.value))} maxLength={10} placeholder="Mobile number (optional)" /></label>
            </div>
            <label className="wide-field">Address<input value={historicalAddress} onChange={event => setHistoricalAddress(event.target.value)} placeholder="Address (optional)" /></label>
          </section>
          <section className="booking-section">
            <div className="section-heading"><span>B</span><div><h3>Additional Historical Information</h3><p>Garment details are optional.</p></div></div>
            <span className="old-register-field-label">Garment Type <span>(optional)</span></span>
            <div className="garment-grid old-register-garment-picker">{activeGarments.map(type => {
              const selected = historicalGarmentId === type.id
              return <button type="button" key={type.id} aria-pressed={selected} className={`garment-card ${selected ? 'selected' : ''}`} onClick={() => {
                setHistoricalGarmentId(selected ? null : type.id)
                setHistoricalGarmentName(selected ? '' : type.name)
              }}>
                {selected && <span className="garment-check"><Check size={13} /></span>}
                <img className="mm-garment-photo" src={getGarmentImage(type.id, type.name)} alt={type.name} loading="lazy" onError={event => {
                  if (!event.currentTarget.src.endsWith('/other.webp')) event.currentTarget.src = '/garments/other.webp'
                }} />
                <strong>{type.name}</strong>
              </button>
            })}</div>
            <label className="wide-field">Garment Description<textarea rows={3} value={historicalGarmentDescription} onChange={event => setHistoricalGarmentDescription(event.target.value)} placeholder="Garment description (optional)" /></label>
            <label className="wide-field">Historical Notes<textarea rows={4} value={historicalNotes} onChange={event => setHistoricalNotes(event.target.value)} placeholder="Historical notes (optional)" /></label>
          </section>
        </form>
      ) : (
      <>
      <form id="booking-form" onSubmit={submitOrder} noValidate>
        <section className="booking-section">
          <div className="section-heading"><span>A</span><div><h3>Customer Details</h3><p>Search an existing customer or enter a new record.</p></div></div>
          <div className="customer-search"><Search size={18} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, mobile, customer ID, slip, bill or old slip number" />{search && customerResults.length === 0 && historicalMatches.length === 0 && <span className="search-empty">No customer found</span>}</div>
          {search && customerResults.length > 0 && <div className="search-results">{customerResults.map((customer) => <button type="button" key={customer.id} onClick={() => selectCustomer(customer.id)}><div className="initial-avatar">{customer.firstName.charAt(0)}</div><div><strong>{customer.firstName} {customer.surname}</strong><span>Customer #{customer.serialNumber} · {customer.mobile}</span></div></button>)}</div>}
          {search && historicalMatches.length > 0 && <div className="search-results old-booking-search-results"><p>Historical register matches</p>{historicalMatches.map(record => {
            const linked = customers.find(customer => customer.id === record.customer_id)
            return linked
              ? <button type="button" key={record.id} onClick={() => selectCustomer(linked.id)}><div className="initial-avatar">{record.first_name.charAt(0)}</div><div><strong>Old slip {record.old_slip_number} · {record.first_name} {record.surname}</strong><span>Select linked customer · {linked.mobile}</span></div></button>
              : <div className="old-booking-unlinked" key={record.id}><div><strong>Old slip {record.old_slip_number} · {record.first_name} {record.surname}</strong><span>No customer profile is linked yet.</span></div><button type="button" className="text-button" onClick={() => { setWorkflowMode('historical'); setHistoricalSlip(record.old_slip_number); setHistoricalFirstName(record.first_name); setHistoricalSurname(record.surname) }}>Register Existing Customer</button></div>
          })}</div>}
          <div className="form-grid three">
            <label>First Name <b>*</b><input value={resolvedFirstName} readOnly={Boolean(selectedCustomer)} onChange={(e) => { setCustomerId(''); setFirstName(e.target.value) }} placeholder="First name" /></label>
            <label>Surname <b>*</b><input value={resolvedSurname} readOnly={Boolean(selectedCustomer)} onChange={(e) => { setCustomerId(''); setSurname(e.target.value) }} placeholder="Surname" /></label>
            <label>Mobile Number <b>*</b><input inputMode="numeric" value={resolvedMobile} readOnly={Boolean(selectedCustomer)} onChange={(e) => { setCustomerId(''); setMobile(e.target.value.replace(/\D/g, '').slice(0, 10)) }} placeholder="10-digit mobile number" /></label>
          </div>
          <label className="wide-field">Address<input value={resolvedAddress} readOnly={Boolean(selectedCustomer)} onChange={(e) => { setCustomerId(''); setAddress(e.target.value) }} placeholder="Address (optional)" /></label>
        </section>

        <section className="booking-section">
          <div className="section-heading"><span>B</span><div><h3>Booking Details</h3><p>Enter the booking and delivery dates.</p></div></div>
          <div className="form-grid three">
            <label>Order Slip Number<input value={manualSlipNumber} onChange={(event) => setManualSlipNumber(event.target.value)} placeholder="018765 (optional)" maxLength={40} /><span className="field-hint">For old register records only. Leave blank for a new automatic slip.</span></label>
            <DatePicker
              label="Booking Date"
              value={bookingDate}
              onChange={(date) => {
                setBookingDate(date)
                setDeliveryDate(addDays(date, settings.defaultDeliveryDays))
              }}
            />
            <DatePicker
              label="Delivery Date"
              value={deliveryDate}
              minDate={bookingDate}
              onChange={setDeliveryDate}
            />
          </div>
        </section>

        <section className="booking-section">
          <div className="section-heading"><span>C</span><div><h3>Select Garments</h3><p>Choose one or multiple garment types.</p></div></div>
          <>{garmentsLoading && <p role="status">Loading garments...</p>}
          {garmentsError && <p role="alert">{garmentsError}</p>}
          {!garmentsLoading && !garmentsError && activeGarments.length === 0 &&
            <p>No active garment categories. Configure them in Settings.</p>}
          </><div className="garment-grid">{activeGarments.map((type) => {
            const active = selected.some((item) => item.garmentTypeId === type.id)
            return <button type="button" key={type.id} className={`garment-card ${active ? 'selected' : ''}`} onClick={() => toggleGarment(type.id)}>
              {active && <span className="garment-check"><Check size={13} /></span>}<img
  className="mm-garment-photo"
  src={getGarmentImage(type.id, type.name)}
  alt={type.name}
  loading="lazy"
  decoding="async"
  draggable={false}
  onError={(event) => {
    if (!event.currentTarget.src.endsWith('/other.webp')) {
      event.currentTarget.src = '/garments/other.webp'
    }
  }}
/><strong>{type.name}</strong><span className="garment-price">₹{type.charge.toLocaleString('en-IN')}</span>
            </button>
          })}</div>
          {selected.length > 0 && activeGarments.some(type => type.id === selected[selected.length - 1].garmentTypeId) && <button type="button" className="secondary add-garment-button" onClick={() => setSelected([...selected, ({...makeGarment(selected[selected.length - 1].garmentTypeId, activeGarments), unit: settings.measurementUnit})])}><Plus size={16} />Add Another Garment</button>}
        </section>

        {selected.length > 0 && <section className="booking-section">
          <div className="section-heading"><span>D</span><div><h3>Garment Measurements</h3><p>Independent measurements for each selected garment.</p></div></div>
          <div className="measurement-list">{selected.map((garment) => (
            <article className="measurement-card" key={garment.id}>
              <div className="measurement-header"><div className="measurement-title"><GarmentIllustration id={garment.garmentTypeId} /><div><strong>{garment.garmentTypeId === 'other' && garment.customName ? garment.customName : garment.name}</strong><span>{garment.unit} · {garment.mode} measurement</span></div></div><button type="button" className="icon-button" onClick={() => updateGarment(garment.id, { expanded: !garment.expanded })} aria-label={garment.expanded ? 'Collapse garment' : 'Expand garment'}>{garment.expanded ? <ChevronUp /> : <ChevronDown />}</button></div>
              {garment.expanded && <div className="measurement-body">
                {garment.garmentTypeId === 'other' && <label className="wide-field">Custom garment name<input value={garment.customName} onChange={(e) => updateGarment(garment.id, { customName: e.target.value })} placeholder="Enter garment name" /></label>}
                {customerId && <label className="wide-field">Use a saved measurement version<select value={garment.measurementVersionId} onChange={(e) => {
                  const version = measurementVersions.find((item) => item.id === e.target.value)
                  updateGarment(garment.id, version ? {
                    measurementVersionId: version.id,
                    mode: version.mode,
                    unit: version.unit,
                    fields: version.fields.map((field) => ({ ...field })),
                  } : { measurementVersionId: '' })
                }}><option value="">Enter a new measurement</option>{measurementVersions.filter((version) => version.customerId === customerId && version.garmentTypeId === garment.garmentTypeId).map((version) => <option key={version.id} value={version.id}>Version {version.versionNumber} · {version.createdAt}</option>)}</select></label>}
                <div className="form-grid four">
                  <label>Quantity<input type="number" min="1" step="1" value={garment.quantity} onChange={(e) => updateGarment(garment.id, { quantity: Number(e.target.value) })} /></label>
                  <label>Measurement Type<select value={garment.mode} onChange={(e) => updateGarment(garment.id, { mode: e.target.value as MeasurementMode })}><option>Normal</option><option>Sample</option></select></label>
                  <label>Measurement Unit<select value={garment.unit} onChange={(e) => updateGarment(garment.id, { unit: e.target.value as MeasurementUnit })}><option>Inches</option><option>Centimeters</option></select></label>
                  <label>Stitching Charge (₹)<input type="number" min="0" step="0.01" value={garment.charge} onChange={(e) => updateGarment(garment.id, { charge: Math.round(Number(e.target.value) * 100) / 100 })} /></label>
                </div>
                {(garment.garmentTypeId === 'kurta' || garment.garmentTypeId === 'pathani') && <fieldset className="button-options"><legend>{garment.garmentTypeId === 'kurta' ? 'Button Option' : 'Button Option'}</legend>{(garment.garmentTypeId === 'kurta' ? ['Normal Button','Fancy Button'] : ['Normal Button','Clip Button']).map((option) => <button type="button" key={option} className={garment.buttonOption === option ? 'option active' : 'option'} onClick={() => updateGarment(garment.id, { buttonOption: option as DraftGarment['buttonOption'] })}>{option}</button>)}</fieldset>}
                <fieldset className="fitting-options"><legend>Fitting Preference</legend>{(['Slim Fit','Medium Fit','Loose Fit'] as Fitting[]).map((fit) => <button type="button" key={fit} className={garment.fitting === fit ? 'option active' : 'option'} onClick={() => updateGarment(garment.id, { fitting: fit })}>{fit}</button>)}</fieldset>
                <fieldset className="mm-custom-charges"><legend>Garment Customizations (per garment)</legend>
                  <div className="custom-charge-stack">
                    <label>Makkhi type<select value={garment.woolMakkhi ? 'wool' : garment.makkhi ? 'normal' : 'none'} onChange={e => updateGarment(garment.id, { makkhi: e.target.value === 'normal', woolMakkhi: e.target.value === 'wool', makkhiCharge: e.target.value === 'wool' ? 550 : e.target.value === 'normal' ? 450 : 0 })}><option value="none">None</option><option value="normal">Makkhi</option><option value="wool">Wool Makkhi</option></select></label>
                    {(garment.makkhi || garment.woolMakkhi) && <label>Makkhi charge (₹)<input type="number" min="0" step="0.01" value={garment.makkhiCharge ?? 0} onChange={e => updateGarment(garment.id, { makkhiCharge: Number(e.target.value) })} /></label>}
                  </div>
                  <label className="remember custom-charge-toggle"><input type="checkbox" checked={garment.embroidery} onChange={e => updateGarment(garment.id, { embroidery: e.target.checked })} /><span>Embroidery</span></label>
                  <div className="custom-charge-stack">
                    {garment.embroidery && <label>Embroidery charge (₹)<input type="number" min="0" step="0.01" value={garment.embroideryCharge ?? 0} onChange={e => updateGarment(garment.id, { embroideryCharge: Number(e.target.value) })} /></label>}
                    <label>Other additional charges (₹)<input type="number" min="0" step="0.01" value={garment.additionalCharge ?? 0} onChange={e => updateGarment(garment.id, { additionalCharge: Number(e.target.value) })} /></label>
                  </div>
                </fieldset>
                {garment.mode === 'Sample' && garment.garmentTypeId === 'kurta' ? <><KurtaDiagram /><p className="diagram-note">Diagram positions and tailoring terminology require client verification before production use.</p></> : null}
                <div className="measurement-fields">{garment.fields.map((field, index) => <label key={field.key}>{field.label}<div className="unit-input"><input type="number" step="0.1" min="0" value={field.value} onChange={(e) => { const fields = [...garment.fields]; fields[index] = { ...field, value: e.target.value === '' ? '' : Number(e.target.value) }; updateGarment(garment.id, { fields }) }} /><span>{garment.unit === 'Inches' ? 'in' : 'cm'}</span></div></label>)}</div>
                <label className="wide-field">Description / Special Instructions<textarea rows={3} value={garment.instructions} onChange={(e) => updateGarment(garment.id, { instructions: e.target.value })} placeholder="Collar, pockets, sleeve changes, or other requirements" /></label>
                <label className="wide-field">Additional Customization Notes<textarea rows={2} value={garment.customizationNotes} onChange={(e) => updateGarment(garment.id, { customizationNotes: e.target.value })} placeholder="Makkhi or embroidery placement and details" /></label>
                <button type="button" className="remove-button" onClick={() => setSelected(selected.filter((item) => item.id !== garment.id))}><Trash2 size={16} />Remove Garment</button>
              </div>}
            </article>
          ))}</div>
        </section>}

        <section className="booking-section">
          <div className="section-heading"><span>E</span><div><h3>Billing & Payment</h3><p>All amounts are in Indian Rupees.</p></div></div>
          <div className="billing-layout">
            <div className="order-summary">{selected.map((garment) => <div className="summary-line" key={garment.id}><div><strong>{garment.garmentTypeId === 'other' && garment.customName ? garment.customName : garment.name}</strong><span>Qty {garment.quantity} × ₹{garment.charge.toLocaleString('en-IN')}</span>{customizationLines(garment).map(l => <span key={l.name}>{l.name}: {garment.quantity} × ₹{l.rate.toLocaleString('en-IN')} = ₹{(cents(l.rate)*garment.quantity/100).toLocaleString('en-IN')}</span>)}</div><strong>₹{(cents(combinedRate(garment)) * garment.quantity / 100).toLocaleString('en-IN')}</strong></div>)}{selected.length === 0 && <div className="empty-inline">No garments selected.</div>}</div>
            <div className="payment-summary"><div><span>Subtotal</span><strong>₹{total.toLocaleString('en-IN')}</strong></div><label>Discount<div className="currency-input"><span>₹</span><input type="number" min="0" max={total} step="0.01" value={discount} onChange={(e) => setDiscount(e.target.value === '' ? '' : Math.round(Number(e.target.value) * 100) / 100)} /></div></label><div><span>Total After Discount</span><strong>₹{netTotal.toLocaleString('en-IN')}</strong></div><label>Advance Payment<div className="currency-input"><span>₹</span><input type="number" min="0" max={netTotal} step="0.01" value={advance} onChange={(e) => setAdvance(e.target.value === '' ? '' : Math.round(Number(e.target.value) * 100) / 100)} /></div></label><div><span>Remaining Balance</span><strong>₹{balance.toLocaleString('en-IN')}</strong></div><div><span>Payment Status</span><span className={`status ${paymentStatus === 'Paid' ? 'green' : paymentStatus === 'Partial' ? 'amber' : 'gray'}`}>{paymentStatus}</span></div></div>
          </div>
        </section>
        <div className="booking-actions"><button type="button" className="secondary" onClick={() => void saveMeasurementDrafts()} disabled={submitting}><Save size={17} />Save Measurements Only</button><button type="button" className="secondary" onClick={() => setFeedback('Select a new measurement set and save it to create a new historical version.')}><User size={17} />Update Measurements</button><button type="button" className="secondary" onClick={() => navigate('/orders')}>Cancel</button><button type="submit" className="primary" disabled={submitting}><Save size={17} />{submitting ? 'Saving…' : 'Save Complete Order'}</button></div>
      </form>
      </>
      )}
    </div>
  )
}


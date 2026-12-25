import { getGarmentImage } from '../utils/garmentImages'
import { useGarmentCategories } from '../config/useGarmentCategories'
import type { GarmentType } from '../types'
import { useDeferredValue, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { Check, ChevronDown, ChevronUp, Plus, Search, Trash2, Save, User } from 'lucide-react'
import { useApp } from '../context/appContext'
import { getSupabaseClient } from '../lib/supabase'
import DatePicker from '../components/DatePicker'
import { addDays, kolkataToday } from '../utils/dates'
import { combinedRate, baseRate, customizationLines, cents } from '../utils/customizationCharges'
import { showToast } from '../utils/toast'
import type { Fitting, MeasurementField, MeasurementMode, MeasurementUnit, OrderGarment } from '../types'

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
  cuff: boolean
  cuffCharge?: number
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

type SharedMeasurementGroup = 'upper' | 'lower'

function isKurtaType(garment: Pick<GarmentType, 'id' | 'name'>): boolean {
  return /kurta/i.test(`${garment.id} ${garment.name}`)
}

function isCuffCustomizationAvailable(garment: Pick<DraftGarment, 'garmentTypeId' | 'name'>): boolean {
  return isKurtaType({ id: garment.garmentTypeId, name: garment.name }) || /saya/i.test(`${garment.garmentTypeId} ${garment.name}`)
}

function isCuffKurta(garment: Pick<GarmentType, 'id' | 'name'>): boolean {
  return /cuff\s*-?\s*kurta/i.test(`${garment.id} ${garment.name}`)
}

function bookingGarmentName(garment: Pick<GarmentType, 'id' | 'name'>): string {
  return isKurtaType(garment) ? 'Kurta' : garment.name
}

const SHARED_BODY_FIELDS: Record<SharedMeasurementGroup, string[]> = {
  upper: ['Length', 'Chest', 'Shoulders','sleeve Length','Neck', 'Stomach','Hip', 'Daman', 'Sleeve Monde', 'Neck', 'Waist'],
  lower: ['Length', 'Thigh', 'Bottom', 'Waist', 'Knee'],
}

interface SharedMeasurementDraft {
  mode: MeasurementMode
  unit: MeasurementUnit
  fields: MeasurementField[]
}

function normalizeMobile(value: string | null | undefined): string {
  return (value ?? '').replace(/\D/g, '').slice(0, 10)
}

function measurementGroupFor(garmentTypeId: string): 'upper' | 'lower' {
  return ['trouser', 'nada-pajama', 'elastic-trouser', 'pant'].includes(garmentTypeId)
    ? 'lower'
    : 'upper'
}

function makeGarment(typeId: string, categories: GarmentType[]): DraftGarment {
  const type = categories.find((item) => item.id === typeId)
  if (!type) throw new Error('Garment category is unavailable.')
  return {
    id: `g-${crypto.randomUUID()}`,
    garmentTypeId: type.id,
    name: bookingGarmentName(type),
    quantity: 1,
    charge: type.charge,
    mode: 'Normal',
    unit: 'Inches',
    fields: type.fields.map((label) => ({ key: label, label, value: '' })),
    fitting: 'Medium Fit',
    instructions: '',
    makkhi: false,
    cuff: false,
    cuffCharge: 100,
    embroideryCharge: 200,
    embroidery: false,
    customizationNotes: '',
    buttonOption: isKurtaType(type) || type.id === 'pathani' ? 'Normal Button' : undefined,
    cuttingStatus: 'Pending',
    cuttingScheduled: true,
    measurementVersionId: '',
    expanded: false,
    customName: '',
  }
}

function reuseGarment(garment: OrderGarment): DraftGarment {
  return {
    id: `reuse-${garment.id}`,
    garmentTypeId: garment.garmentTypeId,
    name: bookingGarmentName({ id: garment.garmentTypeId, name: garment.name }),
    quantity: garment.quantity,
    charge: baseRate(garment),
    woolMakkhi: garment.woolMakkhi,
    makkhiCharge: garment.makkhiCharge,
    embroideryCharge: garment.embroidery ? (garment.embroideryCharge || 200) : garment.embroideryCharge,
    cuffCharge: garment.cuff ? (garment.cuffCharge || 100) : garment.cuffCharge,
    additionalCharge: garment.additionalCharge,
    mode: garment.mode,
    unit: garment.unit,
    fields: garment.fields
      .filter((field) => !field.key.includes(':') || field.key.startsWith(`${measurementGroupFor(garment.garmentTypeId)}:`))
      .map((field) => ({
        ...field,
        key: field.key.replace(/^(upper|lower):/, ''),
        label: field.label.replace(/^(Upper|Lower) Body · /, ''),
      })),
    fitting: garment.fitting,
    instructions: garment.instructions,
    buttonOption: garment.buttonOption,
    makkhi: garment.makkhi,
    cuff: garment.cuff ?? false,
    embroidery: garment.embroidery,
    customizationNotes: garment.customizationNotes,
    cuttingStatus: 'Pending',
    cuttingScheduled: garment.cuttingScheduled,
    measurementVersionId: garment.measurementVersionId,
    expanded: false,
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
    updateCustomer,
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
  const resolvedCustomerId = selectedCustomer?.id ?? ''
  const resolvedFirstName = selectedCustomer?.firstName ?? firstName
  const resolvedSurname = selectedCustomer?.surname ?? surname
  const resolvedMobile = normalizeMobile(selectedCustomer?.mobile || mobile)
  const [search, setSearch] = useState('')
  const [bookingDate, setBookingDate] = useState(initialToday)
  const [deliveryDate, setDeliveryDate] = useState(addDays(initialToday, settings.defaultDeliveryDays))
  const [manualSlipNumber, setManualSlipNumber] = useState('')
  const requestedMeasurementVersion = measurementVersions.find((version) => (
    version.id === params.get('measurementVersion') && version.customerId === customerId
  ))
  const [selected, setSelected] = useState<DraftGarment[]>(() => {
    if (requestedMeasurementVersion) return []
    if (!customerId || params.get('reuse') !== '1') return []
    const previous = [...orders]
      .filter((order) => order.customerId === customerId && (!params.get('order') || order.id === params.get('order')))
      .sort((a, b) => b.bookingDate.localeCompare(a.bookingDate))[0]
    return previous?.garments.map(reuseGarment) ?? []
  })
  const [measurementBookVersionId, setMeasurementBookVersionId] = useState(requestedMeasurementVersion?.id ?? '')
  const [measurementBook, setMeasurementBook] = useState<Partial<Record<SharedMeasurementGroup, SharedMeasurementDraft>>>(() => {
    if (!requestedMeasurementVersion) return {}
    const fieldsForGroup = (group: SharedMeasurementGroup) => requestedMeasurementVersion.fields
      .filter((field) => field.key.startsWith(`${group}:`))
      .map((field) => ({ ...field, key: field.key.slice(group.length + 1), label: field.label.replace(/^(Upper|Lower) Body · /, '') }))
    return {
      upper: { mode: requestedMeasurementVersion.mode, unit: requestedMeasurementVersion.unit, fields: fieldsForGroup('upper') },
      lower: { mode: requestedMeasurementVersion.mode, unit: requestedMeasurementVersion.unit, fields: fieldsForGroup('lower') },
    }
  })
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
  const advanceNumber = 0
  const discountNumber = 0
  const netTotal = total - discountNumber
  const bodyMeasurementMode = measurementBook.upper?.mode ?? selected[0]?.mode ?? 'Normal'
  const bodyMeasurementUnit = measurementBook.upper?.unit ?? selected[0]?.unit ?? settings.measurementUnit
  const measurementGroups = (['upper', 'lower'] as const).map((group) => {
    const garments = selected.filter((garment) => measurementGroupFor(garment.garmentTypeId) === group)
    const fieldKeys = SHARED_BODY_FIELDS[group]
    const fields = fieldKeys.map((key) => {
      const sources = garments.flatMap((garment) => garment.fields.filter((field) => field.key === key))
      const bookValue = measurementBook[group]?.fields.find((field) => field.key === key)
      return {
        key,
        label: key,
        value: bookValue?.value ?? sources.find((field) => field.value !== '')?.value ?? '',
      }
    })
    return {
      group,
      garments,
      fields,
      mode: bodyMeasurementMode,
      unit: bodyMeasurementUnit,
    }
  })
  const sharedMeasurementFields = measurementGroups.flatMap((group) => group.fields.map((field) => ({
    ...field,
    key: `${group.group}:${field.key}`,
    label: `${group.group === 'upper' ? 'Upper Body' : 'Lower Body'} · ${field.label}`,
  })))
  const sharedMeasurementBook = {
    mode: bodyMeasurementMode,
    unit: bodyMeasurementUnit,
    fields: sharedMeasurementFields,
  }

  function garmentWithSharedMeasurements(garment: DraftGarment): DraftGarment {
    const group = measurementGroups.find((item) => item.group === measurementGroupFor(garment.garmentTypeId))
    if (!group) return garment
    return {
      ...garment,
      mode: bodyMeasurementMode,
      unit: bodyMeasurementUnit,
      measurementVersionId: measurementBookVersionId,
      fields: sharedMeasurementFields,
    }
  }

  function updateSharedField(group: 'upper' | 'lower', fieldKey: string, value: number | '') {
    setMeasurementBookVersionId('')
    const currentGroup = measurementGroups.find((item) => item.group === group)
    if (currentGroup) {
      setMeasurementBook((current) => ({
        ...current,
        [group]: {
          mode: current[group]?.mode ?? currentGroup.mode,
          unit: current[group]?.unit ?? currentGroup.unit,
          fields: currentGroup.fields.map((field) => field.key === fieldKey ? { ...field, value } : field),
        },
      }))
    }
    setSelected((current) => current.map((garment) => ({
      ...garment,
      measurementVersionId: '',
      ...(measurementGroupFor(garment.garmentTypeId) === group
        ? { fields: garment.fields.map((field) => field.key === fieldKey ? { ...field, value } : field) }
        : {}),
    })))
  }

  function updateSharedSetting(patch: Pick<DraftGarment, 'mode' | 'unit'>) {
    setMeasurementBookVersionId('')
    setMeasurementBook((current) => ({
      ...current,
      upper: { ...current.upper, mode: patch.mode, unit: patch.unit, fields: current.upper?.fields ?? measurementGroups.find((item) => item.group === 'upper')?.fields ?? [] },
      lower: { ...current.lower, mode: patch.mode, unit: patch.unit, fields: current.lower?.fields ?? measurementGroups.find((item) => item.group === 'lower')?.fields ?? [] },
    }))
    setSelected((current) => current.map((garment) => ({ ...garment, ...patch, measurementVersionId: '' })))
  }

  function applyMeasurementVersion(versionId: string) {
    const version = measurementVersions.find((item) => item.id === versionId && item.customerId === customerId)
    setMeasurementBookVersionId(version?.id ?? '')
    if (!version) {
      setSelected((current) => current.map((garment) => ({ ...garment, measurementVersionId: '' })))
      return
    }
    const nextBook = {} as Record<SharedMeasurementGroup, SharedMeasurementDraft>
    for (const group of ['upper', 'lower'] as const) {
      const currentGroup = measurementGroups.find((item) => item.group === group)
      if (!currentGroup) continue
      nextBook[group] = {
        mode: version.mode,
        unit: version.unit,
        fields: currentGroup.fields.map((field) => ({
          ...field,
          value: version.fields.find((saved) => saved.key === `${group}:${field.key}`)?.value
            ?? version.fields.find((saved) => saved.key === field.key)?.value
            ?? '',
        })),
      }
    }
    setMeasurementBook(nextBook)
    setSelected((current) => current.map((garment) => {
      const group = measurementGroupFor(garment.garmentTypeId)
      return {
        ...garment,
        mode: version.mode,
        unit: version.unit,
        measurementVersionId: version.id,
        fields: garment.fields.map((field) => ({
          ...field,
          value: nextBook[group].fields.find((shared) => shared.key === field.key)?.value ?? field.value,
        })),
      }
    }))
  }

  function selectCustomer(id: string) {
    if (id !== customerId) {
      setSelected([])
      setMeasurementBookVersionId('')
      setMeasurementBook({})
      setFeedback('')
      setErrors([])
    }
    setMobile('')
    setCustomerId(id)
    setSearch('')
  }

  function toggleGarment(typeId: string) {
    const existing = selected.find((item) => item.garmentTypeId === typeId)
    if (existing) setSelected(selected.filter((item) => item.id !== existing.id))
    else setSelected([...selected, ({...makeGarment(typeId, activeGarments), unit: settings.measurementUnit, measurementVersionId: measurementBookVersionId})])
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
        },
        selected.map((source) => {
          const garment = garmentWithSharedMeasurements(source)
          return {
            ...garment,
            name: garment.garmentTypeId === 'other' && garment.customName.trim()
              ? garment.customName.trim()
              : garment.name,
          }
        }),
        sharedMeasurementBook,
      )
      setSelected((current) => current.map((garment, index) => ({
        ...garment,
        measurementVersionId: savedIds[index],
      })))
      setMeasurementBookVersionId(savedIds[0] ?? '')
      showToast('Body measurement version saved successfully. Earlier versions are preserved.')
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
        p_address: null,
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

    const orderGarments: OrderGarment[] = selected.map((source) => {
      const item = garmentWithSharedMeasurements(source)
      return ({
      id: item.id,
      garmentTypeId: item.garmentTypeId,
      name: item.garmentTypeId === 'other' && item.customName.trim() ? item.customName.trim() : item.name,
      quantity: item.quantity,
      charge: combinedRate(item),
      woolMakkhi: item.woolMakkhi,
      makkhiCharge: item.makkhiCharge ?? 0,
      embroideryCharge: item.embroideryCharge ?? 0,
      cuffCharge: item.cuffCharge ?? 0,
      additionalCharge: item.additionalCharge ?? 0,
      mode: item.mode,
      unit: item.unit,
      fields: item.fields,
      fitting: item.fitting,
      instructions: item.instructions,
      buttonOption: item.buttonOption,
      makkhi: item.makkhi,
      cuff: item.cuff,
      embroidery: item.embroidery,
      customizationNotes: item.customizationNotes,
      cuttingStatus: 'Pending',
      cuttingScheduled: true,
      measurementVersionId: item.measurementVersionId,
      })
    })

    setSubmitting(true)
    setErrors([])
    setFeedback('')
    try {
      const fingerprint = JSON.stringify({
        customerId: resolvedCustomerId, firstName: resolvedFirstName, surname: resolvedSurname,
        mobile: normalizeMobile(resolvedMobile), bookingDate, deliveryDate, manualSlipNumber,
        garments: orderGarments, discount: discountNumber, advance: advanceNumber,
      })
      if (idempotencyKey.current === null || idempotencyFingerprint.current !== fingerprint) {
        idempotencyKey.current = crypto.randomUUID()
        idempotencyFingerprint.current = fingerprint
      }
      submissionLock.current = true
      const bookingIdempotencyKey = idempotencyKey.current
      if (selectedCustomer && !selectedCustomer.mobile && resolvedMobile) {
        await updateCustomer(selectedCustomer.id, {
          firstName: selectedCustomer.firstName,
          surname: selectedCustomer.surname,
          mobile: normalizeMobile(resolvedMobile),
        })
      }
      const slipNumber = await persistBooking({
        customerId: resolvedCustomerId,
        firstName: resolvedFirstName,
        surname: resolvedSurname,
        mobile: normalizeMobile(resolvedMobile),
        bookingDate,
        deliveryDate,
        manualSlipNumber: manualSlipNumber.trim(),
        trialDate: null,
        urgent: false,
        garments: orderGarments,
        sharedMeasurements: sharedMeasurementBook,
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
          {search && customerResults.length > 0 && <div className="search-results">{customerResults.map((customer) => <button type="button" key={customer.id} onClick={() => selectCustomer(customer.id)}><div className="initial-avatar">{customer.firstName.charAt(0)}</div><div><strong>{customer.firstName} {customer.surname}</strong>{(customer.oldSlipNumber || customer.mobile) && <span>{customer.oldSlipNumber ? `Slip ${customer.oldSlipNumber}` : ''}{customer.oldSlipNumber && customer.mobile ? ' · ' : ''}{customer.mobile}</span>}</div></button>)}</div>}
          {search && historicalMatches.length > 0 && <div className="search-results old-booking-search-results"><p>Historical register matches</p>{historicalMatches.map(record => {
            const linked = customers.find(customer => customer.id === record.customer_id)
            return linked
              ? <button type="button" key={record.id} onClick={() => selectCustomer(linked.id)}><div className="initial-avatar">{record.first_name.charAt(0)}</div><div><strong>Old slip {record.old_slip_number} · {record.first_name} {record.surname}</strong><span>Select linked customer · {linked.mobile}</span></div></button>
              : <div className="old-booking-unlinked" key={record.id}><div><strong>Old slip {record.old_slip_number} · {record.first_name} {record.surname}</strong><span>No customer profile is linked yet.</span></div><button type="button" className="text-button" onClick={() => { setWorkflowMode('historical'); setHistoricalSlip(record.old_slip_number); setHistoricalFirstName(record.first_name); setHistoricalSurname(record.surname) }}>Register Existing Customer</button></div>
          })}</div>}
          <div className="form-grid three">
            <label>First Name <b>*</b><input value={resolvedFirstName} readOnly={Boolean(selectedCustomer)} onChange={(e) => { setCustomerId(''); setFirstName(e.target.value) }} placeholder="First name" /></label>
            <label>Surname <b>*</b><input value={resolvedSurname} readOnly={Boolean(selectedCustomer)} onChange={(e) => { setCustomerId(''); setSurname(e.target.value) }} placeholder="Surname" /></label>
            <label>Mobile Number <b>*</b><input inputMode="numeric" value={resolvedMobile} readOnly={Boolean(selectedCustomer?.mobile)} onChange={(e) => { if (!selectedCustomer) setCustomerId(''); setMobile(e.target.value.replace(/\D/g, '').slice(0, 10)) }} placeholder="10-digit mobile number" /></label>
          </div>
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
          <div className="section-heading"><span>C</span><div><h3>Shared Measurements</h3><p>Use this measurement book for any garments you select, or fill it in before choosing garments.</p></div></div>
          <article className="measurement-card shared-measurements-card">
            <div className="measurement-header"><div className="measurement-title"><div><strong>Body Measurements</strong><span>Upper and lower body measurements for this order</span></div></div></div>
            <div className="measurement-body shared-measurements-body">
              <div className="shared-book-toolbar">
                <label>Measurement Type<select value={measurementGroups[0].mode} onChange={(event) => updateSharedSetting({ mode: event.target.value as MeasurementMode, unit: measurementGroups[0].unit })}><option>Normal</option><option>Sample</option></select></label>
                <label>Measurement Unit<select value={measurementGroups[0].unit} onChange={(event) => updateSharedSetting({ mode: measurementGroups[0].mode, unit: event.target.value as MeasurementUnit })}><option>Inches</option><option>Centimeters</option></select></label>
                {customerId && <label className="saved-body-version">Use a saved body measurement version<select value={measurementBookVersionId} onChange={(event) => applyMeasurementVersion(event.target.value)}><option value="">Enter shared measurements</option>{measurementVersions.filter((version) => version.customerId === customerId && version.garmentTypeId === 'body-measurements').map((version) => <option key={version.id} value={version.id}>Version {version.versionNumber} · {version.createdAt.slice(0, 10)}</option>)}</select></label>}
              </div>
              {measurementGroups.map((group) => (
              <section className="shared-measurement-group" key={group.group}>
                <div className="shared-measurement-heading"><div><strong>{group.group === 'upper' ? 'Upper Body' : 'Lower Body'}</strong><span>{group.garments.length ? `Shared by: ${group.garments.map((garment) => garment.name).join(', ')}` : 'Ready to use for matching garments'}</span></div></div>
                <div className="measurement-fields">{group.fields.map((field) => <label key={field.key}>{field.label}<div className="unit-input"><input type="number" step="0.1" min="0" value={field.value} onChange={(event) => updateSharedField(group.group, field.key, event.target.value === '' ? '' : Number(event.target.value))} /><span>{group.unit === 'Inches' ? 'in' : 'cm'}</span></div></label>)}</div>
              </section>
              ))}
            </div>
          </article>
        </section>

        <section className="booking-section">
          <div className="section-heading"><span>D</span><div><h3>Select Garments</h3><p>Choose one or multiple garment types.</p></div></div>
          <>{garmentsLoading && <p role="status">Loading garments...</p>}
          {garmentsError && <p role="alert">{garmentsError}</p>}
          {!garmentsLoading && !garmentsError && activeGarments.length === 0 &&
            <p>No active garment categories. Configure them in Settings.</p>}
          </><div className="garment-grid">{activeGarments.filter((type) => !(isKurtaType(type) && !isCuffKurta(type) && activeGarments.some(isCuffKurta))).map((type) => {
            const active = selected.some((item) => item.garmentTypeId === type.id)
            return <button type="button" key={type.id} className={`garment-card ${active ? 'selected' : ''}`} onClick={() => toggleGarment(type.id)}>
              {active && <span className="garment-check"><Check size={13} /></span>}<img
  className="mm-garment-photo"
  src={getGarmentImage(type.id, type.name)}
  alt={bookingGarmentName(type)}
  loading="lazy"
  decoding="async"
  draggable={false}
  onError={(event) => {
    if (!event.currentTarget.src.endsWith('/other.webp')) {
      event.currentTarget.src = '/garments/other.webp'
    }
  }}
/><strong>{bookingGarmentName(type)}</strong>
            </button>
          })}</div>
          {selected.length > 0 && activeGarments.some(type => type.id === selected[selected.length - 1].garmentTypeId) && <button type="button" className="secondary add-garment-button" onClick={() => setSelected([...selected, ({...makeGarment(selected[selected.length - 1].garmentTypeId, activeGarments), unit: settings.measurementUnit, measurementVersionId: measurementBookVersionId})])}><Plus size={16} />Add Another Garment</button>}
        </section>

        {selected.length > 0 && <section className="booking-section">
          <div className="section-heading"><span>E</span><div><h3>Garment Details</h3><p>Set quantity, fit, and instructions for each selected garment.</p></div></div>
          <article className="measurement-card garment-details-card">
            <div className="measurement-header"><div className="measurement-title"><div><strong>Selected Garments</strong><span>{selected.length} garment{selected.length === 1 ? '' : 's'} in this order</span></div></div></div>
            <div className="measurement-body garment-details-body">
              <div className="garment-bill-columns"><span>Garment</span><span>Quantity</span><span>Options</span></div>
              <div className="measurement-list">{selected.map((garment) => (
            <div className="garment-detail-item" key={garment.id}>
              <div className="garment-bill-row">
                <div className="garment-bill-name"><GarmentIllustration id={garment.garmentTypeId} /><strong>{garment.garmentTypeId === 'other' && garment.customName ? garment.customName : garment.name}</strong></div>
                <label className="garment-quantity"><input aria-label={`${garment.name} quantity`} type="number" min="1" step="1" value={garment.quantity} onChange={(event) => updateGarment(garment.id, { quantity: Number(event.target.value) })} /></label>
                <div className="garment-bill-actions"><button type="button" className="secondary garment-details-toggle" onClick={() => updateGarment(garment.id, { expanded: !garment.expanded })}>{garment.expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}{garment.expanded ? 'Hide details' : 'Details'}</button><button type="button" className="icon-button" title={`Remove ${garment.name}`} aria-label={`Remove ${garment.name}`} onClick={() => setSelected(selected.filter((item) => item.id !== garment.id))}><Trash2 size={16} /></button></div>
              </div>
              {garment.expanded && <div className="garment-detail-options">
                {garment.garmentTypeId === 'other' && <label className="wide-field">Custom garment name<input value={garment.customName} onChange={(e) => updateGarment(garment.id, { customName: e.target.value })} placeholder="Enter garment name" /></label>}
                {(isKurtaType({ id: garment.garmentTypeId, name: garment.name }) || garment.garmentTypeId === 'pathani') && <fieldset className="button-options"><legend>Button Option</legend>{(isKurtaType({ id: garment.garmentTypeId, name: garment.name }) ? ['Normal Button','Fancy Button'] : ['Normal Button','Clip Button']).map((option) => <button type="button" key={option} className={garment.buttonOption === option ? 'option active' : 'option'} onClick={() => updateGarment(garment.id, { buttonOption: option as DraftGarment['buttonOption'] })}>{option}</button>)}</fieldset>}
                <fieldset className="mm-custom-charges"><legend>Garment Customizations <span>Per garment</span></legend>
                  <label className="custom-charge-select"><span>Makkhi type</span><select value={garment.woolMakkhi ? 'wool' : garment.makkhi ? 'normal' : 'none'} onChange={e => updateGarment(garment.id, { makkhi: e.target.value === 'normal', woolMakkhi: e.target.value === 'wool', makkhiCharge: e.target.value === 'wool' ? 550 : e.target.value === 'normal' ? 450 : 0 })}><option value="none">None</option><option value="normal">Makkhi · ₹450</option><option value="wool">Wool Makkhi · ₹550</option></select></label>
                  <label className={`remember custom-charge-toggle ${garment.embroidery ? 'is-selected' : ''}`}><input type="checkbox" checked={garment.embroidery} onChange={e => updateGarment(garment.id, { embroidery: e.target.checked, embroideryCharge: e.target.checked ? 200 : 0 })} /><span><strong>Embroidery</strong><small>Add embroidery · ₹200 / garment</small></span></label>
                  {isCuffCustomizationAvailable(garment) && <label className={`remember custom-charge-toggle ${garment.cuff ? 'is-selected' : ''}`}><input type="checkbox" checked={garment.cuff} onChange={e => updateGarment(garment.id, { cuff: e.target.checked, cuffCharge: e.target.checked ? 100 : 0 })} /><span><strong>Cuff</strong><small>Add cuff detail · ₹100 / garment</small></span></label>}
                </fieldset>
                {garment.mode === 'Sample' && isKurtaType({ id: garment.garmentTypeId, name: garment.name }) ? <><KurtaDiagram /><p className="diagram-note">Diagram positions and tailoring terminology require client verification before production use.</p></> : null}
                <label className="wide-field">Description / Special Instructions<textarea rows={3} value={garment.instructions} onChange={(e) => updateGarment(garment.id, { instructions: e.target.value })} placeholder="Collar, pockets, sleeve changes, or other requirements" /></label>
                <label className="wide-field">Additional Customization Notes<textarea rows={2} value={garment.customizationNotes} onChange={(e) => updateGarment(garment.id, { customizationNotes: e.target.value })} placeholder="Cuff, makkhi, or embroidery placement and details" /></label>
              </div>}
            </div>
          ))}</div>
            </div>
          </article>
        </section>}

        <section className="booking-section booking-billing-note">
          <p>Billing details are available in Orders after the booking is saved.</p>
        </section>
        <div className="booking-actions"><button type="button" className="secondary" onClick={() => void saveMeasurementDrafts()} disabled={submitting}><Save size={17} />Save Measurements Only</button><button type="button" className="secondary" onClick={() => setFeedback('Select a new measurement set and save it to create a new historical version.')}><User size={17} />Update Measurements</button><button type="button" className="secondary" onClick={() => navigate('/orders')}>Cancel</button><button type="submit" className="primary" disabled={submitting}><Save size={17} />{submitting ? 'Saving…' : 'Save Complete Order'}</button></div>
      </form>
      </>
      )}
    </div>
  )
}


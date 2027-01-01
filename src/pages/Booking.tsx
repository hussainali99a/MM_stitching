import { useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, Check, Save } from 'lucide-react'
import { useApp } from '../context/appContext'
import { useGarmentCategories } from '../config/useGarmentCategories'
import { addDays, kolkataToday } from '../utils/dates'
import { getGarmentImage } from '../utils/garmentImages'
import { showToast } from '../utils/toast'
import type { OrderGarment } from '../types'

function normalizeMobile(value: string) {
  return value.replace(/\D/g, '').slice(0, 10)
}

export default function Booking() {
  const navigate = useNavigate()
  const { customers, orders, settings, saveBooking } = useApp()
  const { garments, loading: garmentsLoading, error: garmentsError } = useGarmentCategories()
  const [params] = useSearchParams()
  const initialCustomer = customers.find(customer => customer.id === params.get('customer'))
  const previousBooking = initialCustomer
    ? [...orders].filter(order => order.customerId === initialCustomer.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
    : undefined
  const [slipNumber, setSlipNumber] = useState(previousBooking?.manualSlipNumber?.trim() || previousBooking?.slipNumber || '')
  const [reuseSlipNumber, setReuseSlipNumber] = useState(Boolean(previousBooking))
  const [firstName, setFirstName] = useState(initialCustomer?.firstName || '')
  const [surname, setSurname] = useState(initialCustomer?.surname || '')
  const [mobile, setMobile] = useState(normalizeMobile(initialCustomer?.mobile || ''))
  const [selectedGarments, setSelectedGarments] = useState<string[]>([])
  const [garmentDescriptions, setGarmentDescriptions] = useState<Record<string, string>>({})
  const [overallDescription, setOverallDescription] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  function toggleGarment(id: string) {
    setSelectedGarments(current => current.includes(id)
      ? current.filter(item => item !== id)
      : [...current, id])
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return
    setError('')
    const cleanMobile = normalizeMobile(mobile)
    const existingCustomer = cleanMobile ? customers.find(customer => normalizeMobile(customer.mobile) === cleanMobile) : undefined
    const cleanSlip = slipNumber.trim()
    if (!cleanSlip) return setError('Slip number is required.')
    const slipAlreadyUsed = orders.some(order => order.slipNumber.trim().toLowerCase() === cleanSlip.toLowerCase()
      || order.manualSlipNumber?.trim().toLowerCase() === cleanSlip.toLowerCase())
    if (reuseSlipNumber && !slipAlreadyUsed) return setError('Enter a slip number from an existing booking to reuse it.')
    if (!reuseSlipNumber && slipAlreadyUsed) {
      return setError('That slip number is already in use.')
    }
    if (!firstName.trim() || !surname.trim()) return setError('First name and surname are required.')
    if (cleanMobile && !/^[6-9]\d{9}$/.test(cleanMobile)) return setError('Enter a valid 10 digit mobile number, or leave it empty.')
    if (existingCustomer && `${existingCustomer.firstName} ${existingCustomer.surname}`.trim().toLowerCase() !== `${firstName} ${surname}`.trim().toLowerCase()) {
      return setError('This mobile number belongs to another customer. Check the name or use the existing customer details.')
    }
    if (!selectedGarments.length) return setError('Select at least one garment.')

    setSubmitting(true)
    try {
      const orderGarments: OrderGarment[] = selectedGarments.map(id => {
        const garment = garments.find(item => item.id === id)!
        return {
          id: crypto.randomUUID(), garmentTypeId: garment.id, name: garment.name,
          quantity: 1, instructions: garmentDescriptions[id]?.trim() ?? '',
        }
      })
      await saveBooking({
        customerId: existingCustomer?.id || '', firstName: firstName.trim(), surname: surname.trim(), mobile: cleanMobile || null,
        bookingDate: kolkataToday(), deliveryDate: addDays(kolkataToday(), settings.defaultDeliveryDays),
        manualSlipNumber: cleanSlip, measurementUnit: settings.measurementUnit,
        garments: orderGarments, description: overallDescription.trim(), idempotencyKey: crypto.randomUUID(),
      })
      showToast(`Booking ${cleanSlip} saved for ${firstName.trim()} ${surname.trim()}.`)
      navigate('/customers', { replace: true })
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Booking could not be saved.')
    } finally {
      setSubmitting(false)
    }
  }

  return <div className="page booking-page">
    <div className="page-heading"><div><span className="eyebrow">Customer booking</span><h2>New Booking</h2><p>Enter the customer details and choose the garments for stitching.</p></div></div>
    {error && <div className="alert error" role="alert">{error}</div>}
    <form className="booking-simple-form" onSubmit={submit}>
      <section className="booking-section">
        <div className="section-heading"><span>1</span><div><h3>Booking details</h3><p>Slip number and customer contact information.</p></div></div>
        <div className="form-grid two">
          <label>Slip No. <b>*</b><input value={slipNumber} onChange={event => setSlipNumber(event.target.value)} maxLength={40} required autoComplete="off" placeholder="Enter slip number" /></label>
          <label>First Name <b>*</b><input value={firstName} onChange={event => setFirstName(event.target.value)} maxLength={100} required autoComplete="given-name" placeholder="First name" /></label>
          <label>Surname <b>*</b><input value={surname} onChange={event => setSurname(event.target.value)} maxLength={100} required autoComplete="family-name" placeholder="Surname" /></label>
          <label>Mobile Number <small>(optional)</small><input inputMode="numeric" value={mobile} onChange={event => setMobile(normalizeMobile(event.target.value))} maxLength={10} autoComplete="tel-national" placeholder="10 digit mobile number" /></label>
        </div>
        <label className="slip-reuse-option"><input type="checkbox" checked={reuseSlipNumber} onChange={event => setReuseSlipNumber(event.target.checked)} />
          <span><strong>Reuse an existing slip number</strong><small>Use this when the customer wants another booking under the same slip number.</small></span>
        </label>
      </section>
      <section className="booking-section">
        <div className="section-heading"><span>2</span><div><h3>Garments</h3><p>Select everything the customer wants stitched.</p></div></div>
        {garmentsLoading && <p role="status">Loading garments…</p>}
        {garmentsError && <p className="alert error" role="alert">{garmentsError}</p>}
        {!garmentsLoading && !garmentsError && !garments.length && <p>No garment categories are available.</p>}
        <div className="garment-grid">{garments.map(garment => {
          const active = selectedGarments.includes(garment.id)
          return <button type="button" key={garment.id} aria-pressed={active} className={`garment-card ${active ? 'selected' : ''}`} onClick={() => toggleGarment(garment.id)}>
            {active && <span className="garment-check"><Check size={13} /></span>}
            <img className="mm-garment-photo" src={getGarmentImage(garment.id, garment.name)} alt={garment.name} loading="lazy" onError={event => { event.currentTarget.src = '/garments/other.webp' }} />
            <strong>{garment.name}</strong>
          </button>
        })}</div>
        {!!selectedGarments.length && <div className="garment-notes">
          {garments.filter(garment => selectedGarments.includes(garment.id)).map(garment => <label key={garment.id}>
            <span>{garment.name} description <small>(optional)</small></span>
            <textarea rows={2} maxLength={1000} value={garmentDescriptions[garment.id] ?? ''} onChange={event => setGarmentDescriptions(current => ({ ...current, [garment.id]: event.target.value }))} placeholder={`Any special details for ${garment.name}?`} />
          </label>)}
        </div>}
        <label className="booking-description"><span>Overall booking description <small>(optional)</small></span><textarea rows={3} maxLength={2000} value={overallDescription} onChange={event => setOverallDescription(event.target.value)} placeholder="Add any instructions that apply to the whole booking." /></label>
      </section>
      <div className="booking-actions"><button type="button" className="secondary" onClick={() => navigate('/customers')}>Cancel</button><button type="submit" className="primary" disabled={submitting || garmentsLoading || !garments.length}><Save size={17} />{submitting ? 'Saving…' : 'Save Booking'}<ArrowRight size={16} /></button></div>
    </form>
  </div>
}

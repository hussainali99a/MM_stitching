import { useState, type FormEvent } from 'react'
import type { Customer } from '../../types'
import { createCustomer, updateCustomer } from '../../services/supabase/adminApi'

export default function CustomerEditor({
  customer,
  onSaved,
  onClose,
}: {
  customer: Customer | null
  onSaved: (savedCustomer: Customer) => void
  onClose: () => void
}) {
  const [firstName, setFirstName] = useState(customer?.firstName ?? '')
  const [surname, setSurname] = useState(customer?.surname ?? '')
  const [mobile, setMobile] = useState(customer?.mobile ?? '')
  const [address, setAddress] = useState(customer?.address ?? '')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    if (!firstName.trim() || !surname.trim()) {
      setError('Enter the customer’s first name and surname.')
      return
    }
    if (!/^([6-9]\d{9})$/.test(mobile)) {
      setError('Enter a valid 10-digit Indian mobile number.')
      return
    }
    setSaving(true)
    try {
      const input = {
        firstName: firstName.trim(),
        surname: surname.trim(),
        mobile,
        address: address.trim(),
      }
      const savedCustomer = customer
        ? await updateCustomer(customer.id, input)
        : await createCustomer(input)
      onSaved(savedCustomer)
      onClose()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save this customer. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return <div className="modal-backdrop" onMouseDown={(event) => { if (!saving && event.target === event.currentTarget) onClose() }}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="edit-customer-title"><div className="modal-header"><h3 id="edit-customer-title">{customer ? 'Edit customer' : 'Add customer'}</h3><button type="button" className="icon-button" aria-label="Close customer dialog" onClick={onClose} disabled={saving}>×</button></div>
    <form className="editor-form" onSubmit={submit} noValidate>
      {error && <div className="alert error" role="alert">{error}</div>}
      <label>First name<input autoFocus value={firstName} onChange={(event) => setFirstName(event.target.value)} /></label>
      <label>Surname<input value={surname} onChange={(event) => setSurname(event.target.value)} /></label>
      <label>Mobile number<input inputMode="numeric" value={mobile} onChange={(event) => setMobile(event.target.value.replace(/\D/g, '').slice(0, 10))} /></label>
      <label>Address<textarea rows={3} value={address} onChange={(event) => setAddress(event.target.value)} /></label>
      <div className="modal-actions"><button className="secondary" type="button" onClick={onClose} disabled={saving}>Cancel</button><button className="primary" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save customer'}</button></div>
    </form>
  </div></div>
}

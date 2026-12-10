import AdvancedSettings from './AdvancedSettings'
import { useState, type FormEvent } from 'react'
import { Save, UserPlus } from 'lucide-react'
import { useApp } from '../context/appContext'
import { inviteMember } from '../services/businessData'
import { showToast } from '../utils/toast'

export default function Settings() {
  const { settings, setSettings, saveShopSettings, shopRole } = useApp()
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState<'owner' | 'staff'>('staff')
  const [inviteError, setInviteError] = useState('')
  const [inviteSent, setInviteSent] = useState(false)
  const [inviting, setInviting] = useState(false)

  async function save() {
    setSaving(true)
    setSaved(false)
    setError('')
    try {
      await saveShopSettings(settings)
      setSaved(true)
      showToast('Shop settings saved successfully.')
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : 'Settings could not be saved.'
      setError(message)
      showToast(message, 'error')
    } finally {
      setSaving(false)
    }
  }

  async function sendInvitation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setInviting(true)
    setInviteError('')
    setInviteSent(false)
    try {
      await inviteMember(inviteEmail.trim(), inviteRole)
      setInviteEmail('')
      setInviteSent(true)
    } catch (inviteFailure) {
      setInviteError(inviteFailure instanceof Error ? inviteFailure.message : 'The invitation could not be sent.')
    } finally {
      setInviting(false)
    }
  }

  return (
    <div className="page"><div className="page-heading"><div><span className="eyebrow">Shop configuration</span><h2>Settings</h2></div><button className="primary" onClick={() => void save()} disabled={saving || shopRole !== 'owner'}><Save size={17} />{saving ? 'Savingâ€¦' : 'Save Settings'}</button></div>
      {saved && <div className="alert success" role="status">Shop settings saved.</div>}
      {error && <div className="alert error" role="alert">{error}</div>}
      {shopRole !== 'owner' && <div className="alert error" role="status">Only the administrator can update settings.</div>}
      <section className="settings-grid">
        <article className="panel"><h3>Shop Details</h3><label>Shop Name<input disabled={shopRole !== 'owner'} value={settings.shopName} onChange={(e) => setSettings({ ...settings, shopName: e.target.value })} /></label><label>Contact Details<input disabled={shopRole !== 'owner'} value={settings.contact} onChange={(e) => setSettings({ ...settings, contact: e.target.value })} /></label><label>Address<textarea disabled={shopRole !== 'owner'} rows={3} value={settings.address} onChange={(e) => setSettings({ ...settings, address: e.target.value })} /></label></article>
        <article className="panel"><h3>Delivery & Cutting</h3><label>Default Delivery Duration (days)<input disabled={shopRole !== 'owner'} type="number" min="1" value={settings.defaultDeliveryDays} onChange={(e) => setSettings({ ...settings, defaultDeliveryDays: Number(e.target.value) })} /></label><label>Default Cutting Duration Before Delivery (days)<input disabled={shopRole !== 'owner'} type="number" min="0" value={settings.defaultCuttingDays} onChange={(e) => setSettings({ ...settings, defaultCuttingDays: Number(e.target.value) })} /></label><label>Measurement Preference<select disabled={shopRole !== 'owner'} value={settings.measurementUnit} onChange={(e) => setSettings({ ...settings, measurementUnit: e.target.value as 'Inches' | 'Centimeters' })}><option>Inches</option><option>Centimeters</option></select></label></article>
        <AdvancedSettings />
        {shopRole === 'owner' && <article className="panel"><h3>Invite a shop member</h3><p>Invited users must confirm their email and set a password. Role permissions are enforced by the database.</p>{inviteError && <div className="alert error" role="alert">{inviteError}</div>}{inviteSent && <div className="alert success" role="status">Invitation sent. Ask them to check their email and finish setup.</div>}<form className="invite-form" onSubmit={(event) => void sendInvitation(event)}><label>Email address<input type="email" autoComplete="email" value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} placeholder="name@example.com" required /></label><label>Role<select value={inviteRole} onChange={(event) => setInviteRole(event.target.value as 'owner' | 'staff')}><option value="staff">Staff</option><option value="owner">Owner</option></select></label><button className="primary" type="submit" disabled={inviting || !inviteEmail.trim()}><UserPlus size={17} />{inviting ? 'Sending inviteâ€¦' : 'Send Invitation'}</button></form></article>}
      </section>
    </div>
  )
}


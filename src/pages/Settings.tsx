import { useState } from 'react'
import { Save, Download, ShieldCheck, Database } from 'lucide-react'
import { useApp } from '../context/AppContext'
import type { SupabaseConnectionCheck } from '../services/supabase/client'
import { saveShopSettings } from '../services/supabase/adminApi'

export default function Settings() {
  const { settings, setSettings } = useApp()
  const [saved, setSaved] = useState(false)
  const [connectionCheck, setConnectionCheck] = useState<SupabaseConnectionCheck | null>(null)
  const [checkingConnection, setCheckingConnection] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')

  async function saveSettings() {
    setSaving(true)
    setSaved(false)
    setSaveError('')
    try {
      const savedSettings = await saveShopSettings(settings)
      setSettings(savedSettings)
      setSaved(true)
    } catch (reason) {
      setSaveError(reason instanceof Error ? reason.message : 'Could not save shop settings.')
    } finally {
      setSaving(false)
    }
  }

  async function checkConnection() {
    setCheckingConnection(true)
    try {
      const { verifySupabaseConnection } = await import('../services/supabase/client')
      setConnectionCheck(await verifySupabaseConnection())
    } catch (reason) {
      setConnectionCheck({
        status: 'connection-error',
        message: reason instanceof Error ? reason.message : 'Could not load the Supabase connection check.',
        checkedAt: new Date().toISOString(),
      })
    } finally {
      setCheckingConnection(false)
    }
  }

  return (
    <div className="page"><div className="page-heading"><div><span className="eyebrow">Shop configuration</span><h2>Settings</h2></div><button className="primary" onClick={() => { void saveSettings() }} disabled={saving}><Save size={17} />{saving ? 'Saving…' : 'Save Settings'}</button></div>
      {saved && <div className="alert success" role="status">Settings saved to Supabase.</div>}
      {saveError && <div className="alert error" role="alert">{saveError}</div>}
      <section className="settings-grid">
        <article className="panel">
          <h3>Supabase Connection</h3>
          <p>Run a read-only check against the configured Supabase project and garments table.</p>
          <button className="secondary" type="button" onClick={() => { void checkConnection() }} disabled={checkingConnection}>
            <Database size={17} />{checkingConnection ? 'Checking connection…' : 'Check Supabase Connection'}
          </button>
          {connectionCheck && (
            <p className="backend-note" role="status" aria-live="polite">
              <ShieldCheck size={18} />
              <span><strong>{connectionCheck.status.replaceAll('-', ' ')}</strong> · {connectionCheck.message} Checked {new Date(connectionCheck.checkedAt).toLocaleTimeString()}.</span>
            </p>
          )}
        </article>
        <article className="panel"><h3>Shop Details</h3><label>Shop Name<input value={settings.shopName} onChange={(e) => setSettings({ ...settings, shopName: e.target.value })} /></label><label>Contact Details<input value={settings.contact} onChange={(e) => setSettings({ ...settings, contact: e.target.value })} /></label><label>Address<textarea rows={3} value={settings.address} onChange={(e) => setSettings({ ...settings, address: e.target.value })} /></label></article>
        <article className="panel"><h3>Delivery & Preferences</h3><label>Default Delivery Duration (days)<input type="number" min="1" value={settings.defaultDeliveryDays} onChange={(e) => setSettings({ ...settings, defaultDeliveryDays: Number(e.target.value) })} /></label><label>Measurement Preference<select value={settings.measurementUnit} onChange={(e) => setSettings({ ...settings, measurementUnit: e.target.value as 'Inches' | 'Centimeters' })}><option>Inches</option><option>Centimeters</option></select></label></article>
        <article className="panel"><h3>Garment Categories & Charges</h3><p>Categories are configured centrally. Current default charges are provisional demo values, editable per booking, and must be replaced with the approved shop price list.</p><div className="backend-note"><ShieldCheck size={18} /><span>Permanent catalogue editing requires future backend integration.</span></div></article>
        <article className="panel"><h3>Admin & Backup</h3><p>Admin profile, password change and database backup require backend authentication and storage.</p><button className="secondary" disabled><Download size={17} />Export Data (Backend Required)</button></article>
      </section>
    </div>
  )
}

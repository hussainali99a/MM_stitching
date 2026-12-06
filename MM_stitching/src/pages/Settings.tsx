import { useState } from 'react'
import { Save, Download, ShieldCheck } from 'lucide-react'
import { useApp } from '../context/AppContext'

export default function Settings() {
  const { settings, setSettings } = useApp()
  const [saved, setSaved] = useState(false)
  return (
    <div className="page"><div className="page-heading"><div><span className="eyebrow">Shop configuration</span><h2>Settings</h2></div><button className="primary" onClick={() => setSaved(true)}><Save size={17} />Save Settings</button></div>
      {saved && <div className="alert success">Temporary frontend settings saved for this session.</div>}
      <section className="settings-grid">
        <article className="panel"><h3>Shop Details</h3><label>Shop Name<input value={settings.shopName} onChange={(e) => setSettings({ ...settings, shopName: e.target.value })} /></label><label>Contact Details<input value={settings.contact} onChange={(e) => setSettings({ ...settings, contact: e.target.value })} /></label><label>Address<textarea rows={3} value={settings.address} onChange={(e) => setSettings({ ...settings, address: e.target.value })} /></label></article>
        <article className="panel"><h3>Delivery & Cutting</h3><label>Default Delivery Duration (days)<input type="number" min="1" value={settings.defaultDeliveryDays} onChange={(e) => setSettings({ ...settings, defaultDeliveryDays: Number(e.target.value) })} /></label><label>Default Cutting Duration Before Delivery (days)<input type="number" min="0" value={settings.defaultCuttingDays} onChange={(e) => setSettings({ ...settings, defaultCuttingDays: Number(e.target.value) })} /></label><label>Measurement Preference<select value={settings.measurementUnit} onChange={(e) => setSettings({ ...settings, measurementUnit: e.target.value as 'Inches' | 'Centimeters' })}><option>Inches</option><option>Centimeters</option></select></label></article>
        <article className="panel"><h3>Garment Categories & Charges</h3><p>Garment categories and default stitching charges are configured centrally and editable in each booking.</p><div className="backend-note"><ShieldCheck size={18} /><span>Permanent categories require backend implementation.</span></div></article>
        <article className="panel"><h3>Admin & Backup</h3><p>Admin profile, password change and database backup require backend authentication and storage.</p><button className="secondary" disabled><Download size={17} />Export Data (Backend Required)</button></article>
      </section>
    </div>
  )
}

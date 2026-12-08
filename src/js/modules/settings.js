import { appState } from '../app.js'
import { notify } from '../components/notifications.js'

export function renderSettings(shell) {
  let settings = structuredClone(appState.settings)

  function render() {
    shell('/settings', `<div class="page">
      <div class="page-heading"><div><span class="eyebrow">Configuration</span><h2>Settings</h2></div></div>
      <div class="settings-grid">
        <section class="panel"><h3>Shop information</h3><label>Shop name<input id="shop-name" value="${settings.shopName}"></label><label>Contact<input id="shop-contact" value="${settings.contact}"></label><label>Address<textarea id="shop-address" rows="3">${settings.address}</textarea></label></section>
        <section class="panel"><h3>Delivery defaults</h3><label>Default delivery days<select id="delivery-days">${[7,10,15,20,30].map((days) => `<option value="${days}" ${settings.defaultDeliveryDays === days ? 'selected' : ''}>${days} calendar days</option>`).join('')}</select></label><label>Default measurement unit<select id="measurement-unit"><option ${settings.measurementUnit === 'Inches' ? 'selected' : ''}>Inches</option><option ${settings.measurementUnit === 'Centimeters' ? 'selected' : ''}>Centimeters</option></select></label><div class="backend-note">Cutting date is automatically delivery date minus 3 calendar days.</div></section>
        <section class="panel"><h3>Garment catalogue</h3><p>Demonstration catalogue — prices are placeholders until the approved price list is supplied.</p><div class="table-wrap"><table><thead><tr><th>Garment</th><th>Placeholder price</th></tr></thead><tbody>${appState.catalogue.map((item) => `<tr><td>${item.name}</td><td><div class="currency-input"><span>₹</span><input type="number" min="0" data-catalogue-price="${item.id}" value="${item.charge}"></div></td></tr>`).join('')}</tbody></table></div></section>
        <section class="panel"><h3>Staff accounts</h3><p>This prototype has no authentication backend.</p><div class="staff-row"><div class="avatar">AD</div><div><strong>Shop Admin</strong><span class="cell-sub">Admin · Active</span></div><span class="status green">UI prototype</span></div><button class="secondary" data-action="add-staff" disabled>+ Add Staff</button></section>
      </div>
      <div class="booking-actions"><button class="primary" data-action="save-settings">Save Settings</button></div>
    </div>`)
  }

  render()
  document.addEventListener('click', (event) => {
    const action = event.target.closest('[data-action="save-settings"]')
    if (!action) return
    settings.shopName = document.querySelector('#shop-name')?.value.trim() || settings.shopName
    settings.contact = document.querySelector('#shop-contact')?.value.trim() || ''
    settings.address = document.querySelector('#shop-address')?.value.trim() || ''
    settings.defaultDeliveryDays = Number(document.querySelector('#delivery-days')?.value) || 15
    settings.measurementUnit = document.querySelector('#measurement-unit')?.value || 'Inches'
    document.querySelectorAll('[data-catalogue-price]').forEach((input) => {
      const item = appState.catalogue.find((catalogueItem) => catalogueItem.id === input.dataset.cataloguePrice)
      if (item) item.charge = Math.max(0, Number(input.value) || 0)
    })
    appState.settings = structuredClone(settings)
    notify('Settings saved for this session.')
  })
}

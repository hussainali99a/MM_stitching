import { appState } from '../app.js'
import { formatDate } from '../utils/dates.js'
import { icon } from '../components/sidebar.js'

export function renderMeasurements(shell) {
  let customerId = appState.customers[0]?.id || ''
  let garmentId = appState.catalogue.find((item) => item.id === 'kurta')?.id
  let unit = 'Inches'

  function render() {
    const customer = appState.customers.find((item) => item.id === customerId)
    const garment = appState.catalogue.find((item) => item.id === garmentId)
    const versions = appState.measurements.filter((item) => (!customerId || item.customerId === customerId) && (!garmentId || item.garmentTypeId === garmentId))
    shell('/measurements', `<div class="page">
      <div class="page-heading"><div><span class="eyebrow">Measurement studio</span><h2>Measurements</h2></div><button class="primary" data-route="/booking">+ New Measurement Booking</button></div>
      <div class="filter-row"><div class="search-box">${icon('search', 17)}<select id="measurement-customer"><option value="">All customers</option>${appState.customers.map((item) => `<option value="${item.id}" ${customerId === item.id ? 'selected' : ''}>${item.firstName} ${item.surname}</option>`).join('')}</select></div><select id="measurement-garment"><option value="">All garments</option>${appState.catalogue.map((item) => `<option value="${item.id}" ${garmentId === item.id ? 'selected' : ''}>${item.name}</option>`).join('')}</select></div>
      <div class="measurement-layout">
        <section class="panel"><div class="panel-header"><div><span class="eyebrow">${customer ? `${customer.firstName} ${customer.surname}` : 'Customer history'}</span><h3>${garment?.name || 'All Garments'} Measurements</h3></div><select id="measurement-unit"><option ${unit === 'Inches' ? 'selected' : ''}>Inches</option><option ${unit === 'Centimeters' ? 'selected' : ''}>Centimeters</option></select></div>
        ${versions.length ? `<div class="measurement-history-grid">${versions.map((version) => `<article class="history-card"><div class="history-card-head"><div><strong>${version.garmentName}</strong><span>${formatDate(version.createdAt)} · ${version.unit}</span></div><span class="status gray">${version.mode}</span></div><div class="mini-fields">${version.fields.map((field) => `<div><span>${field.label}</span><strong>${field.value || '—'} ${version.unit === 'Inches' ? 'in' : 'cm'}</strong></div>`).join('')}</div><button class="text-button" data-action="reuse-measurement" data-id="${version.id}">Reuse in booking</button></article>`).join('')}</div>` : '<div class="empty-state"><h3>No measurement history</h3><p>Select a customer or garment to view saved measurements.</p></div>'}
        </section>
        ${garmentId === 'kurta' ? kurtaDiagram() : ''}
      </div>
    </div>`)
  }

  function kurtaDiagram() {
    return `<section class="panel diagram-panel"><div class="panel-header"><div><span class="eyebrow">Sample</span><h3>Kurta Measurement Diagram</h3></div></div><div class="kurta-diagram"><svg viewBox="0 0 220 300" role="img" aria-label="Kurta measurement diagram"><path d="M78 42L110 28L142 42L176 61L158 92L145 82L145 260L75 260L75 82L62 92L44 61Z" fill="#faf8f1" stroke="#6f624b" stroke-width="2"/><path d="M110 29V260M92 43L110 64L128 43" fill="none" stroke="#a48c5c" stroke-width="2"/><g stroke="#b58a45" stroke-width="1.5"><path d="M190 31V260"/><path d="M78 112H142"/><path d="M81 166H139"/><path d="M78 245H142"/><path d="M78 82H142"/><path d="M51 69L69 94"/><path d="M97 38Q110 49 123 38"/></g></svg><ol class="diagram-legend">${['Length','Chest','Stomach','Daman','Shoulder','Sleeve Length','Sleeve Monde','Cuff','Neck'].map((label,i) => `<li><span>${i+1}</span>${label}</li>`).join('')}</ol></div></section>`
  }

  render()
  document.querySelector('#measurement-customer')?.addEventListener('change', (event) => { customerId = event.target.value; render() })
  document.querySelector('#measurement-garment')?.addEventListener('change', (event) => { garmentId = event.target.value; render() })
  document.querySelector('#measurement-unit')?.addEventListener('change', (event) => { unit = event.target.value })
  document.addEventListener('click', (event) => {
    const action = event.target.closest('[data-action="reuse-measurement"]')
    if (!action) return
    const version = appState.measurements.find((item) => item.id === action.dataset.id)
    if (version) {
      history.pushState({}, '', `/booking?customer=${version.customerId}&measurement=${version.id}`)
      window.dispatchEvent(new PopStateEvent('popstate'))
    }
  })
}

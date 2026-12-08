import { appState } from '../app.js'
import { addDays, kolkataToday, cuttingDate, formatDate } from '../utils/dates.js'
import { icon } from '../components/sidebar.js'
import { notify } from '../components/notifications.js'

function garmentIllustration(id) {
  const paths = {
    trouser: 'M27 14L53 14L56 76L43 76L40 39L37 76L24 76Z',
    pant: 'M28 14L52 14L54 76L42 76L40 39L38 76L26 76Z',
  }
  const path = paths[id] || 'M28 17L40 11L52 17L63 24L56 38L51 32L51 73L29 73L29 32L24 38L17 24Z'
  return `<svg class="garment-svg" viewBox="0 0 80 84" role="img" aria-label="Garment illustration"><path d="${path}" fill="#f4f0e6" stroke="#7a6a50" stroke-width="1.8" stroke-linejoin="round"/><path d="M40 12L40 73" fill="none" stroke="#9b865d" stroke-width="1.2"/></svg>`
}

function kurtaDiagram() {
  return `<div class="kurta-diagram"><svg viewBox="0 0 220 300" role="img" aria-label="Kurta measurement diagram">
    <path d="M78 42L110 28L142 42L176 61L158 92L145 82L145 260L75 260L75 82L62 92L44 61Z" fill="#faf8f1" stroke="#6f624b" stroke-width="2"/>
    <g stroke="#b58a45" stroke-width="1.5"><path d="M190 31V260"/><path d="M78 112H142"/><path d="M81 166H139"/><path d="M78 245H142"/><path d="M78 82H142"/><path d="M51 69L69 94"/><path d="M97 38Q110 49 123 38"/></g>
    <g fill="#b58a45" font-size="8" text-anchor="middle"><circle cx="190" cy="145" r="7"/><circle cx="110" cy="112" r="7"/><circle cx="110" cy="166" r="7"/><circle cx="110" cy="245" r="7"/><circle cx="110" cy="82" r="7"/><circle cx="59" cy="81" r="7"/><circle cx="64" cy="90" r="7"/><circle cx="49" cy="68" r="7"/><circle cx="110" cy="39" r="7"/></g>
  </svg><ol class="diagram-legend">${['Length','Chest','Stomach','Daman','Shoulder','Sleeve Length','Sleeve Monde','Cuff','Neck'].map((label, i) => `<li><span>${i + 1}</span>${label}</li>`).join('')}</ol></div>`
}

export function renderBooking(shell) {
  const params = new URLSearchParams(location.search)
  const today = kolkataToday()
  let customerId = params.get('customer') || ''
  let search = ''
  let selected = []
  let advance = ''
  let unit = appState.settings.measurementUnit || 'Inches'
  let deliveryDate = addDays(today, appState.settings.defaultDeliveryDays || 15)

  const existing = appState.customers.find((customer) => customer.id === customerId)
  let firstName = existing?.firstName || ''
  let surname = existing?.surname || ''
  let mobile = existing?.mobile || ''
  let address = existing?.address || ''

  const measurementId = params.get('measurement')
  if (measurementId) {
    const version = appState.measurements.find((item) => item.id === measurementId)
    if (version) selected.push(makeDraft(version.garmentTypeId, structuredClone(version)))
  }

  function makeDraft(typeId, version = null) {
    const type = appState.catalogue.find((item) => item.id === typeId)
    return {
      uid: `g${Date.now()}${Math.random().toString(16).slice(2)}`,
      garmentTypeId: type.id,
      name: type.name,
      charge: type.charge,
      quantity: 1,
      unit: version?.unit || unit,
      mode: version?.mode || 'Normal',
      fitting: 'Medium Fit',
      buttonOption: type.buttons?.[0],
      instructions: '',
      fields: type.fields.map((label) => {
        const existingField = version?.fields.find((field) => field.label === label)
        return { key: label, label, value: existingField?.value || '' }
      }),
      expanded: true,
    }
  }

  function render() {
    const results = search.trim() ? appState.customers.filter((customer) =>
      `${customer.firstName} ${customer.surname}`.toLowerCase().includes(search.toLowerCase()) || customer.mobile.includes(search)) : []
    const total = selected.reduce((sum, garment) => sum + garment.quantity * garment.charge, 0)
    const advanceNumber = Number(advance) || 0
    const balance = Math.max(0, total - advanceNumber)
    const paymentStatus = balance === 0 && total > 0 ? 'Paid' : advanceNumber > 0 ? 'Partial' : 'Unpaid'

    shell('/booking', `<div class="page">
      <div class="page-heading"><div><span class="eyebrow">Continuous workflow</span><h2>New Customer / Booking</h2></div><span class="status amber">Draft</span></div>
      <section class="booking-section">
        <div class="section-heading"><span>1</span><div><h3>Customer information</h3><p>Search an existing customer or enter a new one.</p></div></div>
        <div class="customer-search">${icon('search', 17)}<input id="customer-search" value="${search}" placeholder="Search existing customer by name or mobile"></div>
        ${search ? `<div class="search-results">${results.length ? results.map((customer) => `<button type="button" data-action="select-customer" data-id="${customer.id}"><div class="initial-avatar">${customer.firstName.charAt(0)}</div><div><strong>${customer.firstName} ${customer.surname}</strong><span>${customer.mobile}</span></div></button>`).join('') : '<span class="search-empty">No matching customer. Continue by entering details below.</span>'}</div>` : ''}
        <div class="form-grid four">
          <label>First name *<input id="first-name" value="${firstName}" required></label>
          <label>Surname *<input id="surname" value="${surname}" required></label>
          <label>Mobile number *<input id="mobile" value="${mobile}" inputmode="tel" required></label>
          <label>Address<input id="address" value="${address}"></label>
          <label>Booking date<input type="date" value="${today}" disabled></label>
          <label>Expected delivery date *<input id="delivery-date" type="date" value="${deliveryDate}" min="${today}"></label>
          <label>Cutting date<input type="text" value="${formatDate(cuttingDate(deliveryDate))}" disabled></label>
          <label>Measurement unit<select id="default-unit"><option ${unit === 'Inches' ? 'selected' : ''}>Inches</option><option ${unit === 'Centimeters' ? 'selected' : ''}>Centimeters</option></select></label>
        </div>
      </section>

      <section class="booking-section">
        <div class="section-heading"><span>2</span><div><h3>Garment catalogue</h3><p>Select one or more garments. Placeholder prices require later confirmation.</p></div></div>
        <div class="garment-grid">${appState.catalogue.map((type) => {
          const isSelected = selected.some((garment) => garment.garmentTypeId === type.id)
          return `<button type="button" class="garment-card ${isSelected ? 'selected' : ''}" data-action="toggle-garment" data-id="${type.id}">${isSelected ? '<span class="garment-check">✓</span>' : ''}${garmentIllustration(type.id)}<strong>${type.name}</strong><span class="garment-price">₹${type.charge}*</span></button>`
        }).join('')}</div>
      </section>

      <section class="booking-section">
        <div class="section-heading"><span>3</span><div><h3>Garment measurements</h3><p>Each garment has independent measurements and instructions.</p></div></div>
        ${selected.length ? `<div class="measurement-layout"><div class="measurement-list">${selected.map((garment, index) => measurementCard(garment, index)).join('')}</div>${selected.some((garment) => garment.garmentTypeId === 'kurta') ? kurtaDiagram() : ''}</div>` : '<div class="empty-inline">Select garments from the catalogue to add measurement fields.</div>'}
      </section>

      <section class="booking-section">
        <div class="section-heading"><span>4</span><div><h3>Payment summary</h3><p>Old order prices remain tied to this booking.</p></div></div>
        <div class="billing-layout"><div class="order-summary">${selected.length ? selected.map((garment) => `<div class="summary-line"><div><strong>${garment.name}</strong><span>Qty ${garment.quantity} × ₹${garment.charge}</span></div><strong>₹${garment.quantity * garment.charge}</strong></div>`).join('') : '<div class="empty-inline">No garments selected.</div>'}</div>
        <div class="payment-summary"><div><span>Order total</span><strong>₹${total}</strong></div><label>Advance paid<div class="currency-input"><span>₹</span><input id="advance" type="number" min="0" max="${total}" value="${advance}" placeholder="0"></div></label><div><span>Balance</span><strong>₹${balance}</strong></div><div><span>Payment status</span><span class="status ${paymentStatus === 'Paid' ? 'green' : paymentStatus === 'Partial' ? 'amber' : 'gray'}">${paymentStatus}</span></div></div></div>
      </section>
      <div class="booking-actions"><button class="secondary" data-action="clear-draft">Clear draft</button><button class="primary" data-action="save-booking">Save Booking</button></div>
    </div>`)

    bindBookingEvents(render)
  }

  function measurementCard(garment, index) {
    return `<article class="measurement-card"><div class="measurement-header"><div class="measurement-title">${garmentIllustration(garment.garmentTypeId)}<div><strong>${garment.name}</strong><span>${garment.mode} · ${garment.unit}</span></div></div><button class="icon-button" data-action="remove-garment" data-index="${index}" aria-label="Remove ${garment.name}">×</button></div><div class="measurement-body">
      <div class="form-grid three"><label>Quantity<input type="number" min="1" max="20" data-field="quantity" data-index="${index}" value="${garment.quantity}"></label><label>Garment unit<select data-field="unit" data-index="${index}"><option ${garment.unit === 'Inches' ? 'selected' : ''}>Inches</option><option ${garment.unit === 'Centimeters' ? 'selected' : ''}>Centimeters</option></select></label><label>Stitching price ₹<input type="number" min="0" data-field="charge" data-index="${index}" value="${garment.charge}"></label></div>
      <fieldset class="option-set"><legend>Measurement mode</legend><button type="button" class="option ${garment.mode === 'Normal' ? 'active' : ''}" data-field="mode" data-index="${index}" data-value="Normal">Normal</button><button type="button" class="option ${garment.mode === 'Sample' ? 'active' : ''}" data-field="mode" data-index="${index}" data-value="Sample">Sample</button></fieldset>
      <fieldset class="option-set"><legend>Fitting preference</legend>${['Slim Fit','Medium Fit','Loose Fit'].map((fit) => `<button type="button" class="option ${garment.fitting === fit ? 'active' : ''}" data-field="fitting" data-index="${index}" data-value="${fit}">${fit}</button>`).join('')}</fieldset>
      ${garment.buttonOption ? `<fieldset class="option-set"><legend>Button selection</legend>${appState.catalogue.find((item) => item.id === garment.garmentTypeId).buttons.map((button) => `<button type="button" class="option ${garment.buttonOption === button ? 'active' : ''}" data-field="button" data-index="${index}" data-value="${button}">${button}</button>`).join('')}</fieldset>` : ''}
      <div class="measurement-fields">${garment.fields.map((field, fieldIndex) => `<label>${field.label}<div class="unit-input"><input type="number" step="0.1" data-field="measurement" data-index="${index}" data-field-index="${fieldIndex}" value="${field.value}"><span>${garment.unit === 'Inches' ? 'in' : 'cm'}</span></div></label>`).join('')}</div>
      <label class="wide-field">Special tailoring instructions<textarea rows="3" data-field="instructions" data-index="${index}" placeholder="Pockets, lining, button style, collar or other instructions">${garment.instructions}</textarea></label>
    </div></article>`
  }

  function bindBookingEvents(renderView) {
    document.querySelector('#customer-search')?.addEventListener('input', (event) => { search = event.target.value; renderView() })
    document.querySelector('#first-name')?.addEventListener('input', (event) => { firstName = event.target.value })
    document.querySelector('#surname')?.addEventListener('input', (event) => { surname = event.target.value })
    document.querySelector('#mobile')?.addEventListener('input', (event) => { mobile = event.target.value })
    document.querySelector('#address')?.addEventListener('input', (event) => { address = event.target.value })
    document.querySelector('#delivery-date')?.addEventListener('change', (event) => { deliveryDate = event.target.value; renderView() })
    document.querySelector('#default-unit')?.addEventListener('change', (event) => { unit = event.target.value })
    document.querySelector('#advance')?.addEventListener('input', (event) => { advance = event.target.value; renderView() })
  }

  document.addEventListener('click', function bookingHandler(event) {
    const action = event.target.closest('[data-action]')
    if (!action) return
    if (action.dataset.action === 'select-customer') {
      const customer = appState.customers.find((item) => item.id === action.dataset.id)
      if (customer) {
        customerId = customer.id; firstName = customer.firstName; surname = customer.surname; mobile = customer.mobile; address = customer.address || ''; search = ''
      }
      render()
    } else if (action.dataset.action === 'toggle-garment') {
      const index = selected.findIndex((garment) => garment.garmentTypeId === action.dataset.id)
      if (index >= 0) selected.splice(index, 1)
      else selected.push(makeDraft(action.dataset.id))
      render()
    } else if (action.dataset.action === 'remove-garment') {
      selected.splice(Number(action.dataset.index), 1); render()
    } else if (action.dataset.action === 'clear-draft') {
      selected = []; advance = ''; customerId = ''; firstName = ''; surname = ''; mobile = ''; address = ''; render()
    } else if (action.dataset.action === 'save-booking') {
      saveBooking()
    } else if (['mode','fitting','button'].includes(action.dataset.field)) {
      const garment = selected[Number(action.dataset.index)]
      if (action.dataset.field === 'mode') garment.mode = action.dataset.value
      if (action.dataset.field === 'fitting') garment.fitting = action.dataset.value
      if (action.dataset.field === 'button') garment.buttonOption = action.dataset.value
      render()
    }
  })

  document.addEventListener('input', function bookingInputHandler(event) {
    const field = event.target.dataset.field
    if (!field) return
    const index = Number(event.target.dataset.index)
    const garment = selected[index]
    if (!garment) return
    if (field === 'quantity') garment.quantity = Math.max(1, Number(event.target.value) || 1)
    if (field === 'charge') garment.charge = Math.max(0, Number(event.target.value) || 0)
    if (field === 'instructions') garment.instructions = event.target.value
    if (field === 'measurement') garment.fields[Number(event.target.dataset.fieldIndex)].value = event.target.value === '' ? '' : Number(event.target.value)
  })
  document.addEventListener('change', function bookingChangeHandler(event) {
    if (event.target.dataset.field !== 'unit') return
    const garment = selected[Number(event.target.dataset.index)]
    if (garment) { garment.unit = event.target.value; render() }
  })

  function saveBooking() {
    if (!firstName.trim() || !surname.trim() || !/^\d{10}$/.test(mobile.trim())) {
      notify('Enter a valid customer name and 10-digit mobile number.', 'error')
      return
    }
    if (!selected.length) {
      notify('Select at least one garment.', 'error')
      return
    }
    let customer = appState.customers.find((item) => item.id === customerId)
    if (!customer) {
      customer = { id: `c${Date.now()}`, firstName: firstName.trim(), surname: surname.trim(), mobile: mobile.trim(), address: address.trim() }
      appState.customers.unshift(customer)
    }
    const total = selected.reduce((sum, garment) => sum + garment.quantity * garment.charge, 0)
    const advanceNumber = Number(advance) || 0
    const balance = Math.max(0, total - advanceNumber)
    const status = balance === 0 ? 'Paid' : advanceNumber > 0 ? 'Partial' : 'Unpaid'
    const order = {
      id: `o${Date.now()}`, slipNumber: `MMS-${1028 + appState.orders.length + 1}`, customerId: customer.id,
      bookingDate: today, deliveryDate, status: 'Pending',
      garments: selected.map((garment) => ({ ...structuredClone(garment), cuttingStatus: 'Pending', id: `g${Date.now()}${Math.random().toString(16).slice(2)}` })),
      payment: { total, advance: advanceNumber, balance, status },
    }
    appState.orders.unshift(order)
    appState.measurements.unshift(...selected.map((garment) => ({
      id: `m${Date.now()}${Math.random().toString(16).slice(2)}`, customerId: customer.id,
      garmentTypeId: garment.garmentTypeId, garmentName: garment.name, mode: garment.mode, unit: garment.unit,
      fields: structuredClone(garment.fields), createdAt: today,
    })))
    notify(`Booking ${order.slipNumber} saved for ${customer.firstName}.`)
    history.pushState({}, '', '/orders')
    window.dispatchEvent(new PopStateEvent('popstate'))
  }

  render()
}

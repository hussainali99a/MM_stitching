import fs from 'node:fs';

const changes = new Map();

function patch(file, before, after) {
  const path = 'src/pages/' + file;
  const source = changes.get(path) ?? fs.readFileSync(path, 'utf8').replace(/\r\n/g, '\n');

  if (!source.includes(before)) {
    throw new Error('Expected code not found in ' + file + ': ' + before);
  }

  changes.set(path, source.replace(before, after));
}

// 1. Prevent duplicate booking submissions.
patch('Booking.tsx',
  'const idempotencyKey = useRef<string | null>(null)',
  'const submissionLock = useRef(false)\n  const idempotencyKey = useRef<string | null>(null)'
);

patch('Booking.tsx',
  'async function submitOrder(event: FormEvent) {\n    event.preventDefault()',
  'async function submitOrder(event: FormEvent) {\n    event.preventDefault()\n    if (submissionLock.current || submitting) return'
);

patch('Booking.tsx',
  'const bookingIdempotencyKey = idempotencyKey.current',
  'submissionLock.current = true\n      const bookingIdempotencyKey = idempotencyKey.current'
);

patch('Booking.tsx',
  "setErrors([saveError instanceof Error ? saveError.message : 'Order could not be saved.'])",
  "submissionLock.current = false\n      setErrors([saveError instanceof Error ? saveError.message : 'Order could not be saved.'])"
);

patch('Booking.tsx',
  'form="booking-form" className="primary"',
  'form="booking-form" className="primary" disabled={submitting || feedback.startsWith("Order ")}'
);

patch('Booking.tsx',
  'async function saveMeasurementDrafts() {',
  'async function saveMeasurementDrafts() {\n    if (submitting || submissionLock.current) return'
);

// 2. Prevent stale measurement version references.
patch('Booking.tsx',
  'setSelected(selected.map((item) => item.id === id ? { ...item, ...patch } : item))',
  `setSelected(current => current.map(item => {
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
    }))`
);

// 3. Prevent measurements crossing between customers.
patch('Booking.tsx',
  "function selectCustomer(id: string) {\n    setCustomerId(id)",
  `function selectCustomer(id: string) {
    if (id !== customerId) {
      setSelected([])
      setFeedback('')
      setErrors([])
    }
    setCustomerId(id)`
);

// 4. Apply configured measurement unit.
patch('Booking.tsx',
  'makeGarment(typeId)])',
  '({...makeGarment(typeId), unit: settings.measurementUnit})])'
);

patch('Booking.tsx',
  'makeGarment(selected[selected.length - 1].garmentTypeId)])',
  '({...makeGarment(selected[selected.length - 1].garmentTypeId), unit: settings.measurementUnit})])'
);

// 5. Reuse the selected historical order.
patch('Booking.tsx',
  ".filter((order) => order.customerId === customerId)",
  ".filter((order) => order.customerId === customerId && (!params.get('order') || order.id === params.get('order')))"
);

patch('CustomerProfile.tsx',
  '&reuse=1`',
  '&reuse=1&order=${order.id}`'
);

patch('CustomerProfile.tsx',
  'title="View previous order"',
  'title="View previous order" onClick={() => navigate(`/orders?slip=${encodeURIComponent(order.slipNumber)}`)}'
);

patch('Orders.tsx',
  "import { useApp }",
  "import { useSearchParams } from 'react-router-dom'\nimport { useApp }"
);

patch('Orders.tsx',
  "const [query, setQuery] = useState('')",
  "const [params] = useSearchParams()\n  const [query, setQuery] = useState(params.get('slip') || '')"
);

// 6. Validate booking and delivery dates.
patch('Booking.tsx',
  "if (!deliveryDate) issues.push('Delivery date is required.')",
  `if (!bookingDate) issues.push('Booking date is required.')
    if (!deliveryDate) issues.push('Delivery date is required.')
    if (deliveryDate && bookingDate && deliveryDate < bookingDate)
      issues.push('Delivery cannot be before booking.')
    if (trialDate && (trialDate < bookingDate || trialDate > deliveryDate))
      issues.push('Trial date must be between booking and delivery.')`
);

patch('Booking.tsx',
  'const cuttingDate = addDays(deliveryDate, -settings.defaultCuttingDays)',
  "const cuttingDate = deliveryDate ? addDays(deliveryDate, -settings.defaultCuttingDays) : ''"
);

patch('Booking.tsx',
  'setDeliveryDate(addDays(e.target.value, settings.defaultDeliveryDays))',
  "setDeliveryDate(e.target.value ? addDays(e.target.value, settings.defaultDeliveryDays) : '')"
);

patch('Booking.tsx',
  'if (!e.target.checked) setDeliveryDate(addDays(bookingDate, settings.defaultDeliveryDays))',
  "if (!e.target.checked) setDeliveryDate(bookingDate ? addDays(bookingDate, settings.defaultDeliveryDays) : '')"
);

patch('Orders.tsx',
  'const next = e.target.value; const date',
  "const next = e.target.value; if (!next || next < order.bookingDate || (order.trialDate && next < order.trialDate)) { setSaveError('Enter a valid delivery date.'); return } const date"
);

// 7. Correct active cutting and delivery statistics.
patch('CuttingSchedule.tsx',
  "task.order.status !== 'Cancelled'",
  "!['Cancelled', 'Delivered'].includes(task.order.status)"
);

patch('Dashboard.tsx',
  'const allTasks = orders.flatMap',
  'const allTasks = active.flatMap'
);

patch('Dashboard.tsx',
  "order.deliveryDate === today && order.status !== 'Cancelled'",
  "order.deliveryDate === today && !['Cancelled', 'Delivered'].includes(order.status)"
);

patch('Dashboard.tsx',
  "order.deliveryDate >= today && order.deliveryDate <= addDays(today, 7) && order.status !== 'Cancelled'",
  "order.deliveryDate >= today && order.deliveryDate <= addDays(today, 7) && !['Cancelled', 'Delivered'].includes(order.status)"
);

// Validate all patches before writing.
const backupDir = 'backups/workflow-' + Date.now();
fs.mkdirSync(backupDir, { recursive: true });

for (const [file, source] of changes) {
  fs.copyFileSync(file, backupDir + '/' + file.split('/').pop());
  fs.writeFileSync(file, source, 'utf8');
  console.log('Updated: ' + file);
}

console.log('Backup: ' + backupDir);
console.log('Workflow fixes applied successfully.');





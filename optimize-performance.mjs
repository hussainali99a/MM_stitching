import fs from 'node:fs'

const files = [
  'src/pages/Customers.tsx',
  'src/pages/Orders.tsx'
]

const backup = `backups/performance-${Date.now()}`
const staged = new Map()

function replaceRequired(source, oldText, newText) {
  if (!source.includes(oldText)) {
    throw new Error(`Expected source not found: ${oldText}`)
  }
  return source.replace(oldText, newText)
}

for (const file of files) {
  let source = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n')

  if (source.includes('const PAGE_SIZE = 50')) {
    throw new Error(`Pagination already installed: ${file}`)
  }

  if (file.endsWith('Customers.tsx')) {
    source = replaceRequired(
      source,
      "const { customers, orders } = useApp()",
      `const { customers, orders } = useApp()
  const ordersByCustomer = useMemo(() => {
    const map = new Map<string, typeof orders>()
    for (const order of orders) {
      const existing = map.get(order.customerId)
      if (existing) existing.push(order)
      else map.set(order.customerId, [order])
    }
    return map
  }, [orders])`
    )

    source = source.replaceAll(
      'orders.filter((order) => order.customerId === customer.id)',
      '(ordersByCustomer.get(customer.id) ?? [])'
    )

    source = replaceRequired(
      source,
      '[customers, orders, query, field]',
      '[customers, ordersByCustomer, query, field]'
    )
  }

  if (file.endsWith('Orders.tsx')) {
    const marker = '  const filtered = useMemo('

    source = replaceRequired(
      source,
      marker,
      `  const customersById = useMemo(
    () => new Map(customers.map(customer => [customer.id, customer])),
    [customers]
  )

${marker}`
    )

    source = source.replaceAll(
      'customers.find((item) => item.id === order.customerId)',
      'customersById.get(order.customerId)'
    )
  }

  const returnMarker = '  return (\n    <div className="page">'

  source = replaceRequired(
    source,
    returnMarker,
    `  const PAGE_SIZE = 50
  const [page, setPage] = useState(1)
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const visibleRows = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  )

${returnMarker}`
  )

  source = replaceRequired(
    source,
    '{filtered.map(',
    '{visibleRows.map('
  )

  source = replaceRequired(
    source,
    '</tbody></table></div>',
    `</tbody></table></div>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
          padding: '16px 0'
        }}>
          <span>
            {filtered.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1}
            {' - '}
            {Math.min(currentPage * PAGE_SIZE, filtered.length)}
            {' of '}
            {filtered.length.toLocaleString('en-IN')} records
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button className="secondary"
              disabled={currentPage <= 1}
              onClick={() => setPage(currentPage - 1)}>
              Previous
            </button>
            <span>{currentPage} / {totalPages}</span>
            <button className="secondary"
              disabled={currentPage >= totalPages}
              onClick={() => setPage(currentPage + 1)}>
              Next
            </button>
          </div>
        </div>`
  )

  source = source.replaceAll(
    'onChange={(e) => setQuery(e.target.value)}',
    'onChange={(e) => { setQuery(e.target.value); setPage(1) }}'
  )

  for (const setter of ['setField', 'setStatus', 'setDeliveryDate']) {
    source = source.replaceAll(
      `onChange={(e) => ${setter}(e.target.value)}`,
      `onChange={(e) => { ${setter}(e.target.value); setPage(1) }}`
    )
  }

  staged.set(file, source)
}

fs.mkdirSync(backup, { recursive: true })

for (const [file, source] of staged) {
  fs.copyFileSync(file, `${backup}/${file.split('/').at(-1)}`)
  fs.writeFileSync(file, source)
  console.log(`Optimized: ${file}`)
}

console.log(`Backup: ${backup}`)
console.log('PERFORMANCE PATCH APPLIED')

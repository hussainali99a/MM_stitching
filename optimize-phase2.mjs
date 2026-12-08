import fs from 'node:fs'

const backup = `backups/performance-phase2-${Date.now()}`
const originals = new Map()
const updates = new Map()

function edit(file, transform) {
  const original = fs.readFileSync(file, 'utf8')
  originals.set(file, original)
  updates.set(file, transform(original.replace(/\r\n/g, '\n')))
}

function replace(source, before, after) {
  if (!source.includes(before)) {
    throw new Error(`Source mismatch: ${before}`)
  }
  return source.replace(before, after)
}

// BOOKING SEARCH OPTIMIZATION

edit('src/pages/Booking.tsx', source => {
  source = replace(
    source,
    'import { useMemo,',
    'import { useDeferredValue, useMemo,'
  )

  source = replace(
    source,
    '  const customerResults = useMemo(() => {',
    `  const deferredSearch = useDeferredValue(search)

  const customerSearchIndex = useMemo(() => {
    const ordersByCustomer = new Map<string, string[]>()

    for (const order of orders) {
      const values = ordersByCustomer.get(order.customerId) ?? []
      values.push(order.slipNumber, order.billBookNumber)
      ordersByCustomer.set(order.customerId, values)
    }

    return customers.map(customer => ({
      customer,
      searchable: [
        customer.firstName,
        customer.surname,
        customer.mobile,
        String(customer.serialNumber),
        customer.id,
        ...(ordersByCustomer.get(customer.id) ?? []),
      ].join(' ').toLowerCase(),
    }))
  }, [customers, orders])

  const customerResults = useMemo(() => {`
  )

  const start = source.indexOf(
    '  const customerResults = useMemo(() => {'
  )

  const end = source.indexOf(
    '  }, [search, customers, orders])',
    start
  )

  if (end < 0) {
    throw new Error('Booking search boundary not found.')
  }

  source = source.slice(0, start) + `  const customerResults = useMemo(() => {
    const term = deferredSearch.trim().toLowerCase()
    if (!term) return []

    return customerSearchIndex
      .filter(entry => entry.searchable.includes(term))
      .map(entry => entry.customer)
  }, [deferredSearch, customerSearchIndex])` +
    source.slice(end + '  }, [search, customers, orders])'.length)

  return source
})

// MEASUREMENT HISTORY OPTIMIZATION

edit('src/pages/Measurements.tsx', source => {
  source = replace(
    source,
    "import { useState } from 'react'",
    "import { useDeferredValue, useMemo, useState } from 'react'"
  )

  source = replace(
    source,
    '  const filtered = measurementVersions.filter((item) => {',
    `  const [page, setPage] = useState(1)
  const deferredQuery = useDeferredValue(query)

  const customersById = useMemo(
    () => new Map(customers.map(customer => [customer.id, customer])),
    [customers]
  )

  const filtered = useMemo(() => measurementVersions.filter((item) => {`
  )

  source = source.replaceAll(
    'customers.find((entry) => entry.id === item.customerId)',
    'customersById.get(item.customerId)'
  )

  source = source.replaceAll(
    'customers.find((entry) => entry.id === version.customerId)',
    'customersById.get(version.customerId)'
  )

  source = replace(
    source,
    `.toLowerCase().includes(query.toLowerCase())
  })`,
    `.toLowerCase().includes(deferredQuery.toLowerCase())
  }), [measurementVersions, customersById, deferredQuery])

  const totalPages = Math.max(1, Math.ceil(filtered.length / 30))
  const currentPage = Math.min(page, totalPages)
  const visible = filtered.slice(
    (currentPage - 1) * 30,
    currentPage * 30
  )`
  )

  source = replace(
    source,
    '{filtered.map((version)',
    '{visible.map((version)'
  )

  source = replace(
    source,
    'onChange={(e) => setQuery(e.target.value)}',
    'onChange={(e) => { setQuery(e.target.value); setPage(1) }}'
  )

  source = replace(
    source,
    '      </section>',
    `        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
          paddingTop: 16
        }}>
          <span>{filtered.length.toLocaleString('en-IN')} measurement versions</span>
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
        </div>
      </section>`
  )

  return source
})

// CUTTING SCHEDULE OPTIMIZATION

edit('src/pages/CuttingSchedule.tsx', source => {
  source = replace(
    source,
    '  const tasks = useMemo(',
    `  const customersById = useMemo(
    () => new Map(customers.map(customer => [customer.id, customer])),
    [customers]
  )

  const [page, setPage] = useState(1)

  const tasks = useMemo(`
  )

  source = replace(
    source,
    'customers.find((item) => item.id === order.customerId)',
    'customersById.get(order.customerId)'
  )

  source = replace(
    source,
    '[orders, customers])',
    '[orders, customersById])'
  )

  source = replace(
    source,
    '  const scheduledToday =',
    `  const totalPages = Math.max(1, Math.ceil(visible.length / 50))
  const currentPage = Math.min(page, totalPages)
  const visibleRows = visible.slice(
    (currentPage - 1) * 50,
    currentPage * 50
  )

  const scheduledToday =`
  )

  source = replace(
    source,
    '{visible.map((task)',
    '{visibleRows.map((task)'
  )

  source = replace(
    source,
    'onChange={(e) => setDate(e.target.value)}',
    'onChange={(e) => { setDate(e.target.value); setPage(1) }}'
  )

  source = replace(
    source,
    '        {visible.length === 0',
    `        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
          paddingTop: 16
        }}>
          <span>{visible.length.toLocaleString('en-IN')} cutting tasks</span>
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
        </div>
        {visible.length === 0`
  )

  return source
})

// DASHBOARD CUSTOMER LOOKUP OPTIMIZATION

edit('src/pages/Dashboard.tsx', source => {
  source = "import { useMemo } from 'react'\n" + source

  source = replace(
    source,
    '  const customerName = (customerId: string) => {',
    `  const customersById = useMemo(
    () => new Map(customers.map(customer => [customer.id, customer])),
    [customers]
  )

  const customerName = (customerId: string) => {`
  )

  source = replace(
    source,
    'customers.find((item) => item.id === customerId)',
    'customersById.get(customerId)'
  )

  return source
})

// BACKUP AND APPLY

fs.mkdirSync(backup, { recursive: true })

for (const [file, original] of originals) {
  fs.writeFileSync(
    `${backup}/${file.split('/').at(-1)}`,
    original
  )
}

for (const [file, source] of updates) {
  fs.writeFileSync(file, source)
  console.log(`OPTIMIZED: ${file}`)
}

fs.writeFileSync(
  'performance-phase2-backup.txt',
  backup
)

console.log(`BACKUP: ${backup}`)
console.log('SOURCE PATCH COMPLETE')

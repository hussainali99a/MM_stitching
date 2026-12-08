import fs from 'node:fs'

const file = 'src/pages/Customers.tsx'
const original = fs.readFileSync(file, 'utf8')
let source = original.replace(/\r\n/g, '\n')

function replace(before, after) {
  if (!source.includes(before)) {
    throw new Error(`Source mismatch: ${before}`)
  }
  source = source.replace(before, after)
}

replace(
  "import { useMemo, useState } from 'react'",
  "import { useEffect, useMemo, useState } from 'react'"
)

source = `import { getSupabaseClient } from '../lib/supabase'\n` + source

replace(
  'const { customers, orders } = useApp()',
  'const { customers, orders, shopId } = useApp()'
)

const start = source.indexOf('  const filtered = useMemo(')
const end = source.indexOf('\n  return (', start)

if (start < 0 || end < 0) {
  throw new Error('Customer pagination boundaries not found.')
}

source = source.slice(0, start) + `
  const PAGE_SIZE = 50
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [loadingPage, setLoadingPage] = useState(true)
  const [pageError, setPageError] = useState('')
  const [customerIds, setCustomerIds] = useState<string[]>([])

  const customersById = useMemo(
    () => new Map(customers.map(customer => [customer.id, customer])),
    [customers]
  )

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const currentPage = page

  const visibleRows = useMemo(
    () => customerIds.flatMap(id => {
      const customer = customersById.get(id)
      return customer ? [customer] : []
    }),
    [customerIds, customersById]
  )

  useEffect(() => {
    if (!shopId) return

    let cancelled = false
    const controller = new AbortController()

    setLoadingPage(true)
    setPageError('')
    setCustomerIds([])

    const timer = setTimeout(async () => {
      try {
        const client = getSupabaseClient()

        const { data, error } = await client
          .rpc('search_customers_page_v2' as never, {
            p_shop_id: shopId,
            p_search: query.trim(),
            p_field: field,
            p_limit: PAGE_SIZE,
            p_offset: (page - 1) * PAGE_SIZE,
          } as never)
          .abortSignal(controller.signal)

        if (cancelled) return
        if (error) throw error

        const rows = (data ?? []) as unknown as {
          customer_id: string
          total_records: number | string
        }[]

        if (rows.length === 0 && page > 1) {
          setPage(1)
          return
        }

        setCustomerIds(rows.map(row => row.customer_id))
        setTotal(Number(rows[0]?.total_records ?? 0))

      } catch (error) {
        if (!cancelled) {
          setPageError(
            error instanceof Error
              ? error.message
              : String((error as { message?: string })?.message
                  ?? 'Unable to load customers.')
          )
          setTotal(0)
        }
      } finally {
        if (!cancelled) setLoadingPage(false)
      }
    }, query.trim() ? 300 : 0)

    return () => {
      cancelled = true
      clearTimeout(timer)
      controller.abort()
    }
  }, [shopId, query, field, page, customers])

` + source.slice(end)

source = source.replaceAll('filtered.length', 'total')

replace(
  '{total === 0 && <div className="empty-state">',
  `{loadingPage && <p role="status">Loading customers...</p>}
        {pageError && <p role="alert">{pageError}</p>}
        {!loadingPage && !pageError && total === 0 && <div className="empty-state">`
)

replace(
  'disabled={currentPage <= 1}',
  'disabled={loadingPage || currentPage <= 1}'
)

replace(
  'disabled={currentPage >= totalPages}',
  'disabled={loadingPage || currentPage >= totalPages}'
)

const backup = 'backups/server-pagination-' + Date.now()

fs.mkdirSync(backup, { recursive: true })
fs.writeFileSync(backup + '/Customers.tsx', original)
fs.writeFileSync('server-pagination-backup.txt', backup)
fs.writeFileSync(file, source)

console.log('SERVER PAGINATION INTEGRATED')
console.log('Backup:', backup)

import fs from 'node:fs'

const file = 'src/pages/Orders.tsx'
const original = fs.readFileSync(file, 'utf8')
let source = original.replace(/\r\n/g, '\n')

function replace(before, after) {
  if (!source.includes(before)) {
    throw new Error('Source mismatch: ' + before)
  }
  source = source.replace(before, after)
}

replace(
  "import { useMemo, useRef, useState, type FormEvent } from 'react'",
  "import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'"
)

source = "import { getSupabaseClient } from '../lib/supabase'\n" + source

replace(
  'const { customers, orders, settings, updateOrder, recordPayment } = useApp()',
  'const { customers, orders, settings, shopId, updateOrder, recordPayment } = useApp()'
)

const filterStart = source.indexOf('  const filtered = useMemo(')
const filterEnd = source.indexOf('  async function saveOrder(', filterStart)

if (filterStart < 0 || filterEnd < 0) {
  throw new Error('Order filter boundaries not found.')
}

source =
  source.slice(0, filterStart) +
  source.slice(filterEnd)

const pageStart = source.indexOf('  const PAGE_SIZE = 50')
const pageEnd = source.indexOf('\n  return (', pageStart)

if (pageStart < 0 || pageEnd < 0) {
  throw new Error('Pagination boundaries not found.')
}

source = source.slice(0, pageStart) + `
  const PAGE_SIZE = 50

  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [orderIds, setOrderIds] = useState<string[]>([])
  const [loadingPage, setLoadingPage] = useState(true)
  const [pageError, setPageError] = useState('')

  const ordersById = useMemo(
    () => new Map(orders.map(order => [order.id, order])),
    [orders]
  )

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const currentPage = page

  const visibleRows = useMemo(
    () => orderIds.flatMap(id => {
      const order = ordersById.get(id)
      return order ? [order] : []
    }),
    [orderIds, ordersById]
  )

  useEffect(() => {
    if (!shopId) return

    let cancelled = false
    const controller = new AbortController()

    setLoadingPage(true)
    setPageError('')
    setOrderIds([])

    const timer = setTimeout(async () => {
      try {
        const client = getSupabaseClient()

        const { data, error } = await client
          .rpc('search_orders_page' as never, {
            p_shop_id: shopId,
            p_search: query.trim(),
            p_status: status,
            p_delivery_date: deliveryDate || null,
            p_limit: PAGE_SIZE,
            p_offset: (page - 1) * PAGE_SIZE,
          } as never)
          .abortSignal(controller.signal)

        if (cancelled) return
        if (error) throw error

        const rows = (data ?? []) as unknown as {
          order_id: string
          total_records: number | string
        }[]

        if (rows.length === 0 && page > 1) {
          setPage(1)
          return
        }

        setOrderIds(rows.map(row => row.order_id))
        setTotal(Number(rows[0]?.total_records ?? 0))

      } catch (error) {
        if (!cancelled) {
          setOrderIds([])
          setTotal(0)
          setPageError(
            error instanceof Error
              ? error.message
              : String((error as { message?: string })?.message
                  ?? 'Unable to load orders.')
          )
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
  }, [shopId, query, status, deliveryDate, page, orders])

` + source.slice(pageEnd)

source = source.replaceAll('filtered.length', 'total')

replace(
  '{total === 0 && <div className="empty-state">',
  `{loadingPage && <p role="status">Loading orders...</p>}
        {pageError && <div className="alert error" role="alert">{pageError}</div>}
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

const backup = 'backups/order-pagination-' + Date.now()

fs.mkdirSync(backup, { recursive: true })
fs.writeFileSync(backup + '/Orders.tsx', original)
fs.writeFileSync('order-pagination-backup.txt', backup)
fs.writeFileSync(file, source)

console.log('ORDER PAGINATION INTEGRATED')
console.log('Backup:', backup)

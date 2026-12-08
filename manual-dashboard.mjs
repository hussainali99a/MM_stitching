import { createClient } from '@supabase/supabase-js'
import { performance } from 'node:perf_hooks'

const url = process.env.VITE_SUPABASE_URL
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (url !== 'https://emykwzshmgbkptvvdpfn.supabase.co') {
  throw new Error('Aborted: Not connected to the test database.')
}

const client = createClient(url, key, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
})

const { error: loginError } =
  await client.auth.signInWithPassword({
    email: process.env.TEST_EMAIL,
    password: process.env.TEST_PASSWORD,
  })

if (loginError) throw loginError

const shopId = 'aba919b8-7791-4773-8a56-51fe14d244c3'

const today = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}).format(new Date())

try {
  const results = []

  for (let i = 0; i < 5; i++) {
    const start = performance.now()

    const [summary, preview] = await Promise.all([
      client.rpc('get_dashboard_summary', {
        p_shop_id: shopId,
        p_today: today,
      }),
      client.rpc('get_dashboard_preview', {
        p_shop_id: shopId,
        p_today: today,
      }),
    ])

    if (summary.error) throw summary.error
    if (preview.error) throw preview.error

    results.push({
      run: i + 1,
      milliseconds: Math.round(performance.now() - start),
      customers: summary.data.total_customers,
      activeOrders: summary.data.active_orders,
      responseBytes: Buffer.byteLength(
        JSON.stringify([summary.data, preview.data])
      ),
    })
  }

  console.table(results)

  console.log('AUTHENTICATED DASHBOARD TEST PASSED')
} finally {
  await client.auth.signOut()
}

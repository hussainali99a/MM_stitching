import { createClient } from '@supabase/supabase-js'
import assert from 'node:assert/strict'
import { performance } from 'node:perf_hooks'

const url = process.env.TEST_SUPABASE_URL

assert.equal(url, 'https://emykwzshmgbkptvvdpfn.supabase.co')

const key = process.env.TEST_SUPABASE_KEY

assert.ok(key?.startsWith('sb_publishable_'), 'Use the publishable key only')

const client = createClient(url, key, {
  auth: {
    persistSession: false,
    autoRefreshToken: false
  }
})

async function check(label, request) {
  const start = performance.now()
  const result = await request
  if (result.error) {
    throw new Error(`${label}: ${result.error.message}`)
  }
  console.log(`PASS: ${label} (${Math.round(performance.now() - start)} ms)`)
  return result.data
}

try {
  const auth = await check('Authentication',
    client.auth.signInWithPassword({
      email: process.env.TEST_EMAIL,
      password: process.env.TEST_PASSWORD
    })
  )

  const membership = await check('Owner membership',
    client.from('shop_memberships')
      .select('shop_id,role,is_active')
      .eq('user_id', auth.user.id)
      .eq('is_active', true)
      .single()
  )

  assert.equal(membership.role, 'owner')

  const shopId = membership.shop_id

  const shop = await check('Shop connectivity',
    client.from('shops')
      .select('id,name')
      .eq('id', shopId)
      .single()
  )

  assert.equal(shop.name, 'MM STITCHING LOAD TEST')

  const tables = [
    'customers',
    'bookings',
    'booking_items',
    'invoices',
    'payments',
    'measurement_profiles',
    'measurement_versions',
    'measurement_values',
    'booking_measurement_snapshots',
    'garment_customizations',
    'shop_settings'
  ]

  for (const table of tables) {
    await check(table,
      client.from(table)
        .select('*')
        .eq('shop_id', shopId)
        .limit(1)
    )
  }

  console.log('\nALL CONNECTIVITY CHECKS PASSED')
  console.log('Shop ID:', shopId)

} catch (error) {
  console.error('\nTEST FAILED:', error.message)
  process.exitCode = 1
} finally {
  await client.auth.signOut()
}

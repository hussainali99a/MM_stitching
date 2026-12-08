import { createClient } from '@supabase/supabase-js'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
import { performance } from 'node:perf_hooks'

const URL = 'https://emykwzshmgbkptvvdpfn.supabase.co'
const SHOP = 'aba919b8-7791-4773-8a56-51fe14d244c3'
const TOTAL = 87
const CONCURRENCY = 10

const client = createClient(URL, process.env.TEST_SUPABASE_KEY, {
  auth: {
    persistSession: false,
    autoRefreshToken: false
  }
})

const runId = Date.now().toString(36)
const results = []
const failures = []
const durations = []
let next = 0

function check(result) {
  if (result.error) throw new Error(result.error.message)
  return result.data
}

async function createCustomer(index) {
  const start = performance.now()

  const payload = {
    p_shop_id: SHOP,
    p_customer_id: null,
    p_first_name: `LoadTest-${runId}`,
    p_surname: `Customer-${index + 1}`,
    p_mobile: `000${String(Date.now() % 100000).padStart(5, '0')}${String(index).padStart(2, '0')}`,
    p_address: 'Synthetic test record',
    p_booking_date: new Date().toISOString().slice(0, 10),
    p_delivery_date: null,
    p_trial_date: null,
    p_is_urgent: false,
    p_items: [{
      garment_type_id: 'kurta',
      garment_name: 'Kurta',
      quantity: 1,
      unit_price: 650,
      measurement_mode: 'Normal',
      measurement_unit: 'Inches',
      fitting: 'Medium Fit',
      instructions: 'Automated load test',
      button_option: 'Normal Button',
      measurement_version_id: null,
      measurements: [],
      customizations: null
    }],
    p_discount_amount: 50,
    p_advance_amount: 200,
    p_idempotency_key: randomUUID()
  }

  try {
    const data = check(
      await client.rpc('create_booking_with_customer', payload)
    )

    assert.ok(data?.[0]?.booking_id)

    const duration = Math.round(performance.now() - start)

    results.push({ ...data[0], payload })
    durations.push(duration)

    console.log(
      `PASS ${index + 1}/${TOTAL}: MM-${data[0].slip_number} (${duration} ms)`
    )
  } catch (error) {
    failures.push({ index, message: error.message })
    console.error(`FAIL ${index + 1}: ${error.message}`)
  }
}

async function worker() {
  while (next < TOTAL) {
    const index = next++
    await createCustomer(index)
  }
}

try {
  check(await client.auth.signInWithPassword({
    email: process.env.TEST_EMAIL,
    password: process.env.TEST_PASSWORD
  }))

  const shop = check(await client.from('shops')
    .select('id,name')
    .eq('id', SHOP)
    .single())

  assert.equal(shop.name, 'MM STITCHING LOAD TEST')

  console.log('\nTEST DATABASE VERIFIED')
  console.log('Starting customer creation...\n')

  const started = performance.now()

  await Promise.all(
    Array.from({ length: CONCURRENCY }, () => worker())
  )

  const elapsed = performance.now() - started

  console.log('\n===== LOAD TEST REPORT =====')
  console.log('Attempted:', TOTAL)
  console.log('Successful:', results.length)
  console.log('Failed:', failures.length)
  console.log('Concurrent workers:', CONCURRENCY)
  console.log('Elapsed seconds:', (elapsed / 1000).toFixed(2))

  if (durations.length) {
    durations.sort((a, b) => a - b)

    console.log('Minimum ms:', durations[0])
    console.log('Maximum ms:', durations.at(-1))
    console.log('Average ms:', Math.round(
      durations.reduce((a, b) => a + b, 0) / durations.length
    ))
    console.log('P95 ms:', durations[
      Math.ceil(durations.length * 0.95) - 1
    ])
  }

  assert.equal(failures.length, 0)
  assert.equal(results.length, TOTAL)

  const slips = new Set(results.map(r => r.slip_number))
  assert.equal(slips.size, TOTAL)
  console.log('PASS: No duplicate slip numbers')

  const customerIds = results.map(r => r.customer_id)
  const bookingIds = results.map(r => r.booking_id)

  const customers = check(await client.from('customers')
    .select('id')
    .eq('shop_id', SHOP)
    .in('id', customerIds))

  assert.equal(customers.length, TOTAL)
  console.log('PASS: All customers persisted')

  const bookings = check(await client.from('bookings')
    .select('id,total_amount,booking_date,delivery_date')
    .eq('shop_id', SHOP)
    .in('id', bookingIds))

  assert.equal(bookings.length, TOTAL)

  for (const booking of bookings) {
    assert.equal(Number(booking.total_amount), 600)

    const days = (
      Date.parse(booking.delivery_date) -
      Date.parse(booking.booking_date)
    ) / 86400000

    assert.equal(days, 15)
  }

  console.log('PASS: Booking totals and delivery dates')

  const invoices = check(await client.from('invoices')
    .select('*')
    .eq('shop_id', SHOP)
    .in('booking_id', bookingIds))

  assert.equal(invoices.length, TOTAL)

  for (const invoice of invoices) {
    assert.equal(Number(invoice.total_amount), 600)
    assert.equal(Number(invoice.discount_amount), 50)
  }

  console.log('PASS: Invoice totals and discounts')

  const payments = check(await client.from('payments')
    .select('invoice_id,amount')
    .eq('shop_id', SHOP)
    .in('invoice_id', invoices.map(i => i.id)))

  assert.equal(payments.length, TOTAL)

  for (const payment of payments) {
    assert.equal(Number(payment.amount), 200)
  }

  console.log('PASS: Advance payments')

  const original = results[0]

  const replay = check(await client.rpc(
    'create_booking_with_customer',
    original.payload
  ))

  assert.equal(replay[0].booking_id, original.booking_id)

  console.log('PASS: Duplicate submission protection')
  console.log('\nALL LOAD TEST ASSERTIONS PASSED')

} catch (error) {
  console.error('\nTEST FAILED:', error.message)
  process.exitCode = 1
} finally {
  await client.auth.signOut()
}






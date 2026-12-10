import assert from 'node:assert/strict'
import test from 'node:test'
import { addDays, cuttingDateForDelivery } from '../src/utils/dates.ts'
import { calculateBalance, calculateSubtotal } from '../src/utils/money.ts'

test('delivery dates add calendar days across month, year and leap-day boundaries', () => {
  assert.equal(addDays('2026-12-20', 15), '2027-01-04')
  assert.equal(addDays('2028-02-20', 15), '2028-03-06')
})

test('cutting dates are calculated three calendar days before delivery', () => {
  assert.equal(cuttingDateForDelivery('2026-12-20'), '2026-12-17')
  assert.equal(cuttingDateForDelivery('2027-01-02'), '2026-12-30')
})

test('order totals use rounded currency cents and garment quantities', () => {
  assert.equal(calculateSubtotal([
    { quantity: 2, unitPrice: 125.255 },
    { quantity: 1, unitPrice: 40 },
  ]), 290.52)
  assert.equal(calculateBalance(290.52, 10.02, 100.25), 180.25)
})

test('order totals reject invalid quantities and non-finite amounts', () => {
  assert.throws(() => calculateSubtotal([{ quantity: 0, unitPrice: 20 }]), /positive whole number/)
  assert.throws(() => calculateSubtotal([{ quantity: 1, unitPrice: Number.NaN }]), /finite number/)
  assert.throws(() => calculateBalance(20, Number.POSITIVE_INFINITY, 0), /finite number/)
})

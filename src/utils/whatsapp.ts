import { baseRate, customizationLines, cents } from './customizationCharges'
import type { Customer, Order } from '../types'

function money(value: number): string {
  return `₹${value.toLocaleString('en-IN', {
    maximumFractionDigits: 2,
  })}`
}

export function normalizeWhatsAppNumber(
  mobile: string
): string | null {
  let number = mobile.replace(/[\s()+-]/g, '')

  if (/^0[6-9]\d{9}$/.test(number)) {
    number = number.slice(1)
  }

  if (/^[6-9]\d{9}$/.test(number)) {
    number = `91${number}`
  }

  if (!/^91[6-9]\d{9}$/.test(number)) {
    return null
  }

  return number
}

export function createWhatsAppReceipt(
  order: Order,
  customer: Customer
): string {
  const payment = order.payment

const methods = [...new Set(
    payment.history
      .filter(record => record.amount > 0)
      .map(record => record.method)
      .filter(Boolean)
  )]

  const paymentMethod = methods.length
    ? methods.join(', ')
    : payment.advance > 0
      ? 'Not recorded'
      : 'Unpaid'

  const delivery = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(`${order.deliveryDate}T00:00:00Z`))

  return [
    '*MM STITCHING ART*',
    `*RECEIPT - SLIP #${order.slipNumber.replace(/^MM-/i, '').padStart(4, '0')}*`,
    '━━━━━━━━━━━━━━━━━━━━',
    `Customer: ${customer.firstName} ${customer.surname}`.trim(),
    `Delivery: ${delivery} ${order.deliveryDate.slice(0, 4)}`,
    '━━━━━━━━━━━━━━━━━━━━',
    '*ITEM DETAILS*',
    ...order.garments.flatMap((garment, index) => {
      const quantity = garment.quantity
      const base = baseRate(garment)
      const extras = customizationLines(garment)

      return [
        `*${index + 1}. ${garment.name}*`,
        `Stitching: ${quantity} × ${money(base)} = ${money(cents(base) * quantity / 100)}`,
        ...extras.map(line =>
          `${line.name}: ${quantity} × ${money(line.rate)} = ${money(cents(line.rate) * quantity / 100)}`
        ),
        `Item Total: ${money(cents(garment.charge) * quantity / 100)}`,
        '',
      ]
    }),
    '━━━━━━━━━━━━━━━━━━━━',
    `Subtotal: ${money(order.garments.reduce((sum, garment) => sum + cents(garment.charge) * garment.quantity, 0) / 100)}`,
    `Customization charges included: ${money(order.garments.reduce((sum, garment) => sum + customizationLines(garment).reduce((total, line) => total + cents(line.rate) * garment.quantity, 0), 0) / 100)}`,
    `Discount: ${money(payment.discount)}`,

    `*Total Amount: ${money(payment.total)}*`,
    `Paid Amount: ${money(payment.advance)}`,
    `*Balance Due: ${money(payment.balance)}*`,
    `Payment: ${paymentMethod}`,
    `Payment Status: ${payment.balance <= 0 ? 'Paid' : payment.advance > 0 ? 'Partially Paid' : 'Pending'}`,
    '━━━━━━━━━━━━━━━━━━━━',
    'Thank you for choosing',
    '*MM STITCHING ART*',
  ].join('\n')
}

export function createWhatsAppUrl(
  mobile: string,
  message: string
): string | null {
  const number = normalizeWhatsAppNumber(mobile)

  if (!number) return null

  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`
}

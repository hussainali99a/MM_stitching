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

  const items = order.garments
    .map(garment => `${garment.name} x ${garment.quantity}`)
    .join(', ')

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
    '',
    `*Receipt - Slip #${order.slipNumber.replace(/^MM-/i, '').padStart(4, '0')}*`,
    '',
    `Customer: ${customer.firstName} ${customer.surname}`.trim(),
    '',
    `Items: ${items}`,
    '',
    `Extra charges: ${money(0)}`,
    '',
    `Discount: ${money(payment.discount)}`,
    '',
    `Tax: ${money(0)}`,
    '',
    `Delivery: ${delivery}`,
    '',
    `*Total: ${money(payment.total)}*`,
    '',
    `Paid: ${money(payment.advance)}`,
    '',
    `*Balance: ${money(payment.balance)}*`,
    '',
    `Payment: ${paymentMethod}`,
    '',
    'Thank you for choosing MM STITCHING ART.',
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

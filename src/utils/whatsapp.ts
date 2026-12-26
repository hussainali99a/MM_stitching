import type { Customer, Order } from '../types'

export function normalizeWhatsAppNumber(mobile: string): string | null {
  let number = mobile.replace(/[\s()+-]/g, '')
  if (/^0[6-9]\d{9}$/.test(number)) number = number.slice(1)
  if (/^[6-9]\d{9}$/.test(number)) number = `91${number}`
  return /^91[6-9]\d{9}$/.test(number) ? number : null
}

export function createWhatsAppBookingMessage(
  customer: Pick<Customer, 'firstName' | 'surname' | 'mobile'>,
  order: Pick<Order, 'manualSlipNumber' | 'slipNumber' | 'garments'> | undefined,
  shop: { shopName: string; contact: string; address: string },
): string {
  const shopName = shop.shopName.trim() || 'MM Stitching Art'
  const customerName = `${customer.firstName} ${customer.surname}`.trim()
  const garments = order?.garments.map(garment =>
    garment.quantity > 1 ? `- ${garment.name} x ${garment.quantity}` : `- ${garment.name}`
  ) ?? []
  const lines = [
    `*${shopName.toUpperCase()}*`,
    '*BOOKING CONFIRMATION*',
    '',
    `Dear ${customerName || 'Customer'},`,
    'Your stitching booking is confirmed. Please find the details below:',
    '',
    '*BOOKING DETAILS*',
    `Customer: ${customerName || 'Not provided'}`,
    ...(order ? [`Slip No.: ${order.manualSlipNumber?.trim() || order.slipNumber}`] : []),
    `Mobile: ${customer.mobile || 'Not provided'}`,
    '',
    '*GARMENTS*',
    ...(garments.length ? garments : ['To be confirmed']),
  ]
  if (shop.contact.trim() || shop.address.trim()) {
    lines.push('', '*CONTACT & ADDRESS*')
    if (shop.contact.trim()) lines.push(`Phone: ${shop.contact.trim()}`)
    if (shop.address.trim()) lines.push(`Address: ${shop.address.trim()}`)
  }
  lines.push('', 'We look forward to serving you.', shopName)
  return lines.join('\n')
}

export function createWhatsAppUrl(mobile: string, message: string): string | null {
  const number = normalizeWhatsAppNumber(mobile)
  return number ? `https://wa.me/${number}?text=${encodeURIComponent(message)}` : null
}

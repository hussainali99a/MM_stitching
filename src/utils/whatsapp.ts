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
  const garments = order?.garments.map(garment =>
    garment.quantity > 1 ? `• ${garment.name} × ${garment.quantity}` : `• ${garment.name}`
  ) ?? []
  const lines = [
    `*${shopName.toUpperCase()}*`,
    '*CUSTOMER BOOKING*',
    '',
    '*CUSTOMER DETAILS*',
    `Customer Name: ${customer.firstName} ${customer.surname}`.trim(),
    ...(order ? [`Slip Number: ${order.manualSlipNumber?.trim() || order.slipNumber}`] : []),
    `Customer Mobile: ${customer.mobile || 'Not provided'}`,
    '',
    '*SELECTED GARMENTS*',
    ...(garments.length ? garments : ['Garments to be confirmed']),
    '',
    '*THANK YOU FOR CHOOSING US!*',
    `Thank you for trusting ${shopName} with your stitching. We look forward to serving you again!`,
  ]
  if (shop.contact.trim() || shop.address.trim()) {
    lines.push('', '*CONTACT & LOCATION*')
    if (shop.contact.trim()) lines.push(`Contact: ${shop.contact.trim()}`)
    if (shop.address.trim()) lines.push(`Address: ${shop.address.trim()}`)
  }
  return lines.join('\n')
}

export function createWhatsAppUrl(mobile: string, message: string): string | null {
  const number = normalizeWhatsAppNumber(mobile)
  return number ? `https://wa.me/${number}?text=${encodeURIComponent(message)}` : null
}

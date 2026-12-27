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
  // Keep this argument for the existing callers. This customer receipt has
  // fixed business information, independent of editable shop settings.
  void shop

  const customerName = `${customer.firstName} ${customer.surname}`.trim()
  const slipNumber = order?.manualSlipNumber?.trim() || order?.slipNumber || ''
  const garmentsByName = new Map<string, number>()

  for (const garment of order?.garments ?? []) {
    const name = garment.name.trim()
    if (!name || garment.quantity <= 0) continue
    garmentsByName.set(name, (garmentsByName.get(name) ?? 0) + garment.quantity)
  }

  const garments = [...garmentsByName.entries()]
    .map(([name, quantity]) => `${name} ${quantity}`)
    .join(', ')

  return [
    '✨ **MM STITCHING ART** ✨',
    "*Men's Clothing & Tailoring*",
    '',
    "**All Types of Men's Clothes Made Here**",
    '',
    'Stitching • Embroidery • Makkhi Work',
    '',
    '━━━━━━━━━━━━━━',
    '',
    '🧾 **CUSTOMER RECEIPT**',
    '',
    `Name: ${customerName}`,
    `Slip No.: ${slipNumber}`,
    `Mobile No.: ${customer.mobile.trim()}`,
    '',
    `Costumer cloths - ${garments}`,
    '',
    '━━━━━━━━━━━━━━',
    '',
    '✂️ **WHAT WE MAKE**',
    '',
    "We Stitch All Types of Men's Clothes, Just the Way You Like!",
    '',
    '• kurta,kali kurta, saya, trouser, pant, shirt, Safari suit, phatani suit, sherwani, jodhpuri,2&3 piece suiting and much more',
    '',
    '**Your Choice, Your Design, Our Stitching!**',
    '',
    '━━━━━━━━━━━━━━',
    '',
    '📞 **CONTACT US**',
    '',
    'Abool Hasan: 7000823507',
    'Murtaza Hasan: 9399152892',
    '',
    '📍 **VISIT US**',
    '',
    'Shop No. 3, Jumerati Road, Ali Ganj, Bhopal.',
    '',
    '━━━━━━━━━━━━━━',
    '',
    '❤️ **Thank You for Choosing Us and Trusting Us!**',
    '',
    '*We Look Forward to Serving You Again.*',
    '',
    '**MM STITCHING ART**',
  ].join('\n')
}

export function createWhatsAppUrl(mobile: string, message: string): string | null {
  const number = normalizeWhatsAppNumber(mobile)
  return number ? `https://wa.me/${number}?text=${encodeURIComponent(message)}` : null
}

import fs from 'node:fs'

const file = 'src/utils/whatsapp.ts'
let source = fs.readFileSync(file, 'utf8')

const start = source.indexOf('  return [')
const end = source.indexOf("].join('\\n')", start)

if (start < 0 || end < 0) {
  throw new Error('Receipt formatting section not found.')
}

const receipt = [
  "  return [",
  "    '*MM STITCHING ART*',",
  "    `*RECEIPT - SLIP #${order.slipNumber.replace(/^MM-/i, '').padStart(4, '0')}*`,",
  "    '━━━━━━━━━━━━━━━━━━━━',",
  "    `Customer: ${customer.firstName} ${customer.surname}`.trim(),",
  "    `Delivery: ${delivery} ${order.deliveryDate.slice(0, 4)}`,",
  "    '━━━━━━━━━━━━━━━━━━━━',",
  "    '*ITEM DETAILS*',",
  "    ...order.garments.map((garment, index) =>",
  "      `${index + 1}. ${garment.name} × ${garment.quantity}`",
  "    ),",
  "    '━━━━━━━━━━━━━━━━━━━━',",
  "    `Extra Charges: ${money(0)}`,",
  "    `Discount: ${money(payment.discount)}`,",
  "    `Tax: ${money(0)}`,",
  "    `*Total Amount: ${money(payment.total)}*`,",
  "    `Paid Amount: ${money(payment.advance)}`,",
  "    `*Balance Due: ${money(payment.balance)}*`,",
  "    `Payment: ${paymentMethod}`,",
  "    '━━━━━━━━━━━━━━━━━━━━',",
  "    'Thank you for choosing',",
  "    '*MM STITCHING ART*',",
  "  ].join('\\n')"
].join('\n')

source = source.slice(0, start)
  + receipt
  + source.slice(end + "].join('\\n')".length)

source = source.replace(
  /  const items = order\.garments[\s\S]*?\.join\(', '\)\s*/,
  ''
)

fs.writeFileSync(file, source)

console.log('WHATSAPP RECEIPT FORMATTING UPDATED')

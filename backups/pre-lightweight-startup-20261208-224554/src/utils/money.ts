function toCents(amount: number): number {
  if (!Number.isFinite(amount)) throw new Error('Amount must be a finite number.')
  const cents = Math.round((amount + Number.EPSILON) * 100)
  if (!Number.isSafeInteger(cents)) throw new Error('Amount exceeds the supported range.')
  return cents
}

export function calculateSubtotal(items: Array<{ quantity: number; unitPrice: number }>): number {
  const cents = items.reduce((total, item) => {
    if (!Number.isInteger(item.quantity) || item.quantity < 1) {
      throw new Error('Quantity must be a positive whole number.')
    }
    const lineCents = toCents(item.unitPrice) * item.quantity
    if (!Number.isSafeInteger(lineCents) || !Number.isSafeInteger(total + lineCents)) {
      throw new Error('Order total exceeds the supported range.')
    }
    return total + lineCents
  }, 0)
  return cents / 100
}

export function calculateBalance(total: number, discount: number, paid: number): number {
  const balanceCents = toCents(total) - toCents(discount) - toCents(paid)
  return balanceCents / 100
}

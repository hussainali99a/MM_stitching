type Customization = { makkhi: boolean; embroidery: boolean; cuff?: boolean; woolMakkhi?: boolean; makkhiCharge?: number; embroideryCharge?: number; cuffCharge?: number; additionalCharge?: number }
export function customizationLines(g: Customization): { name: string; rate: number }[] {
  return [
    ...(g.makkhi || g.woolMakkhi ? [{ name: g.woolMakkhi ? 'Wool Makkhi' : 'Makkhi', rate: g.makkhiCharge ?? 0 }] : []),
    ...(g.embroidery ? [{ name: 'Embroidery', rate: g.embroideryCharge ?? 0 }] : []),
    ...(g.cuff ? [{ name: 'Cuff', rate: g.cuffCharge ?? 0 }] : []),
    ...((g.additionalCharge ?? 0) !== 0 ? [{ name: 'Additional charges', rate: g.additionalCharge ?? 0 }] : []),
  ]
}
export const cents = (n: number) => Math.round((n + Number.EPSILON) * 100)
export const customizationCents = (g: Customization) => customizationLines(g).reduce((s, l) => s + cents(l.rate), 0)
export const combinedRate = (g: Customization & { charge: number }) => (cents(g.charge) + customizationCents(g)) / 100
export const baseRate = (g: Customization & { charge: number }) => (cents(g.charge) - customizationCents(g)) / 100

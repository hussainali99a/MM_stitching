const garmentImages = [
  '2piece', '3piece', 'coatpant', 'elastic-trouser', 'jodhpuri', 'kali-kurta',
  'kurta', 'nada-pajama', 'nehru', 'other', 'pant', 'pathani', 'perhan',
  'safari', 'saya', 'sherwani', 'shirt', 'trouser',
] as const

const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '')

export function getGarmentImage(id: string, name: string): string {
  const exact = garmentImages.find(key => normalize(key) === normalize(id))
  if (exact) return `/garments/${exact}.webp`

  const text = normalize(`${id} ${name}`)
  const rules: [RegExp, typeof garmentImages[number]][] = [
    [/3piece|threepiece/, '3piece'], [/2piece|twopiece/, '2piece'],
    [/sherwani/, 'sherwani'], [/jodhpuri|bandhgala/, 'jodhpuri'],
    [/nehru|waistcoat/, 'nehru'], [/pathani/, 'pathani'], [/safari/, 'safari'],
    [/coatpant|coat|blazer/, 'coatpant'], [/kalikurta/, 'kali-kurta'],
    [/saya|saaya/, 'saya'], [/perhan|pehran|pheran/, 'perhan'],
    [/pajama|pyjama|paijama|pajma/, 'nada-pajama'], [/elastic|jogger/, 'elastic-trouser'],
    [/kurta|kurtah/, 'kurta'], [/trouser/, 'trouser'], [/pant/, 'pant'],
    [/shirt/, 'shirt'], [/suit/, '2piece'],
  ]
  return `/garments/${rules.find(([pattern]) => pattern.test(text))?.[1] ?? 'other'}.webp`
}

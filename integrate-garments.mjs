import fs from 'node:fs'

const file = 'src/pages/Booking.tsx'
const original = fs.readFileSync(file, 'utf8')
let source = original.replace(/\r\n/g, '\n')

function replace(before, after) {
  if (!source.includes(before)) {
    throw new Error('Source mismatch: ' + before)
  }
  source = source.replace(before, after)
}

source =
  "import { useGarmentCategories } from '../config/useGarmentCategories'\n" +
  "import type { GarmentType } from '../types'\n" +
  source

replace(
  'function makeGarment(typeId: string): DraftGarment {',
  'function makeGarment(typeId: string, categories: GarmentType[]): DraftGarment {'
)

replace(
  'const type = GARMENTS.find((item) => item.id === typeId)!',
  `const type = categories.find((item) => item.id === typeId)
  if (!type) throw new Error('Garment category is unavailable.')`
)

const component = /export default function Booking\(\)\s*\{/

if (!component.test(source)) {
  throw new Error('Booking component not found.')
}

source = source.replace(component, match => match + `
  const {
    garments: activeGarments,
    loading: garmentsLoading,
    error: garmentsError
  } = useGarmentCategories()
`)

replace(
  'makeGarment(typeId),',
  'makeGarment(typeId, activeGarments),'
)

replace(
  'makeGarment(selected[selected.length - 1].garmentTypeId),',
  'makeGarment(selected[selected.length - 1].garmentTypeId, activeGarments),'
)

replace(
  '<div className="garment-grid">{GARMENTS.map((type) => {',
  `<>{garmentsLoading && <p role="status">Loading garments...</p>}
          {garmentsError && <p role="alert">{garmentsError}</p>}
          {!garmentsLoading && !garmentsError && activeGarments.length === 0 &&
            <p>No active garment categories. Configure them in Settings.</p>}
          </><div className="garment-grid">{activeGarments.map((type) => {`
)

replace(
  'selected.length > 0 && <button type="button" className="secondary add-garment-button"',
  'selected.length > 0 && activeGarments.some(type => type.id === selected[selected.length - 1].garmentTypeId) && <button type="button" className="secondary add-garment-button"'
)

const backup = 'backups/dynamic-garments-' + Date.now()

fs.mkdirSync(backup, { recursive: true })
fs.writeFileSync(backup + '/Booking.tsx', original)
fs.writeFileSync('dynamic-garments-backup.txt', backup)
fs.writeFileSync(file, source)

console.log('DYNAMIC GARMENT CONFIGURATION INTEGRATED')

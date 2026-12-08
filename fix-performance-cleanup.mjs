import fs from 'node:fs'
import path from 'node:path'

const backup = `backups/performance-cleanup-${Date.now()}`

const ordersFile = 'src/pages/Orders.tsx'

const original = fs.readFileSync(ordersFile, 'utf8')

const oldDependency =
  '[orders, customers, query, status, deliveryDate]'

const newDependency =
  '[orders, customersById, query, status, deliveryDate]'

if (!original.includes(oldDependency) &&
    !original.includes(newDependency)) {
  throw new Error('Expected Orders dependency array not found.')
}

const scripts = [
  ['test-connectivity.mjs', 'manual-connectivity.mjs'],
  ['test-load.mjs', 'manual-load.mjs'],
  ['test-load-10-passed.mjs', 'manual-load-10-passed.mjs'],
  ['test-load-100-passed.mjs', 'manual-load-100-passed.mjs'],
  [
    'test-load-before-concurrency-fix.mjs',
    'manual-load-before-concurrency-fix.mjs'
  ]
]

for (const [oldName, newName] of scripts) {
  if (fs.existsSync(oldName) && fs.existsSync(newName)) {
    throw new Error(`Destination already exists: ${newName}`)
  }
}

fs.mkdirSync(backup, { recursive: true })

fs.copyFileSync(
  ordersFile,
  path.join(backup, 'Orders.tsx')
)

fs.writeFileSync(
  ordersFile,
  original.replace(oldDependency, newDependency)
)

console.log('PASS: React Hook dependencies corrected')

for (const [oldName, newName] of scripts) {
  if (fs.existsSync(oldName)) {
    fs.renameSync(oldName, newName)
    console.log(`PASS: ${oldName} -> ${newName}`)
  }
}

console.log(`Backup: ${backup}`)
console.log('ALL CLEANUP FIXES APPLIED')

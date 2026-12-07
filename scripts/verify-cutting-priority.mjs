import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = fileURLToPath(new URL('../', import.meta.url))
const tempOutput = await mkdtemp(join(tmpdir(), 'mm-stitching-cutting-'))
const require = createRequire(import.meta.url)
let cutting
let dates
try {
  execFileSync(process.execPath, [
    join(projectRoot, 'node_modules/typescript/bin/tsc'),
    '--ignoreConfig', '--target', 'ES2022', '--module', 'CommonJS', '--rootDir', join(projectRoot, 'src/utils'),
    '--outDir', tempOutput,
    join(projectRoot, 'src/utils/cutting.ts'), join(projectRoot, 'src/utils/dates.ts'),
  ], { cwd: projectRoot, stdio: 'inherit' })
  cutting = require(join(tempOutput, 'cutting.js'))
  dates = require(join(tempOutput, 'dates.js'))
} finally {
  await rm(tempOutput, { recursive: true, force: true })
}
const today = '2026-12-07'
const tasks = [
  { id: 'later-overdue', state: 'Overdue', cuttingDate: '2026-12-06', bookingDate: '2026-12-01', slipNumber: 'MM-2' },
  { id: 'today', state: 'Today', cuttingDate: today, bookingDate: '2026-12-01', slipNumber: 'MM-3' },
  { id: 'older-overdue', state: 'Overdue', cuttingDate: '2026-12-04', bookingDate: '2026-12-02', slipNumber: 'MM-1' },
  { id: 'upcoming', state: 'Upcoming', cuttingDate: '2026-12-10', bookingDate: '2026-12-01', slipNumber: 'MM-4' },
  { id: 'completed', state: 'Completed', cuttingDate: '2026-12-03', bookingDate: '2026-12-01', slipNumber: 'MM-5' },
]

assert.deepEqual(tasks.sort(cutting.compareCuttingPriority).map((task) => task.id), [
  'older-overdue', 'later-overdue', 'today', 'upcoming', 'completed',
])
assert.equal(cutting.cuttingTaskState('2026-12-06', 'Pending', today), 'Overdue')
assert.equal(cutting.cuttingTaskState(today, 'Pending', today), 'Today')
assert.equal(cutting.cuttingTaskState(today, 'Completed', today), 'Completed')
assert.equal(dates.cuttingDateForDelivery('2026-12-10'), today)
assert.equal(dates.addDays('2026-12-25', 15), '2027-01-09')

console.log('Cutting priority and date checks passed.')

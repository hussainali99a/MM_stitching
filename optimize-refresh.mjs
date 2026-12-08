import fs from 'node:fs'
import { spawnSync } from 'node:child_process'

const file = 'src/context/AppProvider.tsx'
const original = fs.readFileSync(file, 'utf8')
let source = original.replace(/\r\n/g, '\n')

const backup = `backups/incremental-updates-${Date.now()}`

function replaceRequired(oldText, newText) {
  if (!source.includes(oldText)) {
    throw new Error(`Expected source not found: ${oldText}`)
  }

  source = source.replace(oldText, newText)
}

replaceRequired(
`    await updateBookingRecord(shopId, orderId, changes)
    await reload()
  }, [shopId, reload])`,
`    await updateBookingRecord(shopId, orderId, changes)
    setBusinessData(current => {
      if (!current || current.shopId !== shopId) return current

      return {
        ...current,
        orders: current.orders.map(order =>
          order.id === orderId
            ? { ...order, ...changes }
            : order
        ),
      }
    })
  }, [shopId])`
)

replaceRequired(
`    await updateCuttingStatusRecord(shopId, garmentId, status)
    await reload()
  }, [shopId, orders, reload])`,
`    await updateCuttingStatusRecord(shopId, garmentId, status)
    setBusinessData(current => {
      if (!current || current.shopId !== shopId) return current

      return {
        ...current,
        orders: current.orders.map(order =>
          order.id === orderId
            ? {
                ...order,
                garments: order.garments.map(garment =>
                  garment.id === garmentId
                    ? { ...garment, cuttingStatus: status }
                    : garment
                ),
              }
            : order
        ),
      }
    })
  }, [shopId, orders])`
)

fs.mkdirSync(backup, { recursive: true })
fs.writeFileSync(`${backup}/AppProvider.tsx`, original)

try {
  fs.writeFileSync(file, source)

  for (const args of [
    ['run', 'build'],
    ['run', 'lint'],
    ['test']
  ]) {
    const result = spawnSync('npm', args, {
      shell: true,
      stdio: 'inherit'
    })

    if (result.status !== 0) {
      throw new Error(`Validation failed: npm ${args.join(' ')}`)
    }
  }

  console.log('\nINCREMENTAL UPDATE PATCH PASSED')
  console.log(`Backup: ${backup}`)

} catch (error) {
  fs.writeFileSync(file, original)
  console.error('PATCH ROLLED BACK:', error.message)
  process.exitCode = 1
}

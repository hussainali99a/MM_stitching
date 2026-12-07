import { readFile } from 'node:fs/promises'
import { createInterface } from 'node:readline/promises'
import { stdin, stdout } from 'node:process'

const apiBase = process.env.ADMIN_API_BASE || 'http://localhost:5173/functions/v1/admin-api'
const localOrigin = new URL(apiBase).origin

async function getPublishableKey() {
  if (process.env.VITE_SUPABASE_PUBLISHABLE_KEY) return process.env.VITE_SUPABASE_PUBLISHABLE_KEY
  const envText = await readFile(new URL('../.env.local', import.meta.url), 'utf8')
  const match = envText.match(/^\s*VITE_SUPABASE_PUBLISHABLE_KEY\s*=\s*(.+)\s*$/m)
  if (!match) throw new Error('VITE_SUPABASE_PUBLISHABLE_KEY is missing from .env.local.')
  return match[1].trim().replace(/^['"]|['"]$/g, '')
}

function promptHidden(message) {
  return new Promise((resolve, reject) => {
    if (!stdin.isTTY || typeof stdin.setRawMode !== 'function') {
      reject(new Error('Run this provisioning command from an interactive terminal.'))
      return
    }

    stdout.write(message)
    let value = ''
    const onData = (chunk) => {
      for (const character of chunk.toString('utf8')) {
        if (character === '\u0003') {
          stdin.setRawMode(false)
          stdin.pause()
          stdin.off('data', onData)
          stdout.write('\n')
          reject(new Error('Provisioning cancelled.'))
          return
        }
        if (character === '\r' || character === '\n') {
          stdin.setRawMode(false)
          stdin.pause()
          stdin.off('data', onData)
          stdout.write('\n')
          resolve(value)
          return
        }
        if (character === '\u007f' || character === '\b') {
          value = value.slice(0, -1)
          continue
        }
        value += character
      }
    }

    stdin.setRawMode(true)
    stdin.resume()
    stdin.on('data', onData)
  })
}

let readline

try {
  const bootstrapToken = await promptHidden('One-time bootstrap token: ')
  readline = createInterface({ input: stdin, output: stdout })
  const username = (await readline.question('Admin username: ')).trim()
  const displayName = (await readline.question('Display name: ')).trim()
  readline.close()
  readline = undefined
  const password = await promptHidden('Admin password (12+ characters): ')
  const confirmation = await promptHidden('Confirm password: ')
  if (password !== confirmation) throw new Error('Passwords do not match.')

  const response = await fetch(`${apiBase}/bootstrap`, {
    method: 'POST',
    headers: {
      apikey: await getPublishableKey(),
      'content-type': 'application/json',
      origin: localOrigin,
    },
    body: JSON.stringify({ bootstrapToken, username, displayName, password }),
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.message || `Admin provisioning failed (${response.status}).`)
  console.log(`Created initial admin account "${result.admin.username}". Remove ADMIN_BOOTSTRAP_TOKEN from the Edge Function secrets now.`)
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Admin provisioning failed.')
  process.exitCode = 1
} finally {
  readline?.close()
}

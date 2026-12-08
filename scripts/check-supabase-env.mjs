const required = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY']
const missing = required.filter((name) => !process.env[name]?.trim())

if (missing.length) {
  console.error(`Missing required Supabase environment variable(s): ${missing.join(', ')}`)
  process.exitCode = 1
} else {
  let validUrl = false
  try {
    const url = new URL(process.env.VITE_SUPABASE_URL)
    validUrl = url.protocol === 'https:' && url.hostname.endsWith('.supabase.co')
  } catch {
    validUrl = false
  }

  if (!validUrl) {
    console.error('VITE_SUPABASE_URL must be an HTTPS Supabase project URL.')
    process.exitCode = 1
  } else if (!process.env.VITE_SUPABASE_PUBLISHABLE_KEY.startsWith('sb_publishable_')) {
    console.error('VITE_SUPABASE_PUBLISHABLE_KEY must be a Supabase publishable key.')
    process.exitCode = 1
  } else {
    console.log('Supabase environment configuration is valid.')
  }
}

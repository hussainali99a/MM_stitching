import { createClient } from '@supabase/supabase-js'

const [ownerId, ...shopNameParts] = process.argv.slice(2)
const shopName = shopNameParts.join(' ').trim()
const url = process.env.SUPABASE_URL
const secretKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY

if (!ownerId || !shopName) {
  console.error('Usage: npm run db:provision-owner -- <auth-user-uuid> <shop-name>')
  process.exitCode = 1
} else if (!url || !secretKey) {
  console.error('Set SUPABASE_URL and SUPABASE_SECRET_KEY in the trusted admin shell.')
  process.exitCode = 1
} else {
  try {
    const client = createClient(url, secretKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const { data, error } = await client.rpc('provision_initial_shop', {
      p_owner_id: ownerId,
      p_shop_name: shopName,
    })

    if (error) {
      console.error(`Shop provisioning failed: ${error.message}`)
      process.exitCode = 1
    } else {
      console.log(`Initial shop provisioned: ${data}`)
    }
  } catch (error) {
    console.error(error instanceof Error ? `Shop provisioning failed: ${error.message}` : 'Shop provisioning failed.')
    process.exitCode = 1
  }
}

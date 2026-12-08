import { createClient } from 'npm:@supabase/supabase-js@2.120.0'

const corsHeaders = (origin: string) => ({
  'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Vary': 'Origin',
})

function jsonResponse(status: number, body: Record<string, string>, origin: string) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(origin),
      'Content-Type': 'application/json',
    },
  })
}

function getDefaultKey(variable: string): string | null {
  const raw = Deno.env.get(variable)
  if (!raw) return null

  const parsed: unknown = JSON.parse(raw)
  if (typeof parsed !== 'object' || parsed === null || !('default' in parsed)) return null
  return typeof parsed.default === 'string' ? parsed.default : null
}

Deno.serve(async (request) => {
  const configuredAppUrl = Deno.env.get('APP_URL')
  let appOrigin: string
  try {
    if (!configuredAppUrl) throw new Error('APP_URL is missing')
    const appUrl = new URL(configuredAppUrl)
    if (appUrl.protocol !== 'https:' && appUrl.hostname !== 'localhost' && appUrl.hostname !== '127.0.0.1') {
      throw new Error('APP_URL must use HTTPS')
    }
    appOrigin = appUrl.origin
  } catch {
    console.error('Invite admin has a missing or invalid APP_URL.')
    return new Response('Invitation service is not configured.', { status: 500 })
  }

  const requestOrigin = request.headers.get('origin')
  if (requestOrigin !== appOrigin) {
    return jsonResponse(403, { error: 'This application origin is not allowed.' }, appOrigin)
  }

  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders(appOrigin) })
  }
  if (request.method !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed.' }, appOrigin)
  }

  const authorization = request.headers.get('authorization')
  if (!authorization?.startsWith('Bearer ')) {
    return jsonResponse(401, { error: 'Sign in as an administrator to send an invitation.' }, appOrigin)
  }

  let emailValue: unknown
  let roleValue: unknown = 'owner'
  try {
    const body: unknown = await request.json()
    if (typeof body !== 'object' || body === null || !('email' in body)) {
      return jsonResponse(400, { error: 'An email address is required.' }, appOrigin)
    }
    emailValue = body.email
    if ('role' in body) roleValue = body.role
  } catch {
    return jsonResponse(400, { error: 'The request body must be valid JSON.' }, appOrigin)
  }

  if (typeof emailValue !== 'string' || (roleValue !== 'owner' && roleValue !== 'staff')) {
    return jsonResponse(400, { error: 'A valid email address and role are required.' }, appOrigin)
  }

  const email = emailValue.trim().toLowerCase()
  const redirectTo = new URL('/complete-invite', appOrigin).toString()

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const publishableKey = getDefaultKey('SUPABASE_PUBLISHABLE_KEYS') ?? Deno.env.get('SUPABASE_ANON_KEY')
    const secretKey = getDefaultKey('SUPABASE_SECRET_KEYS') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!supabaseUrl || !publishableKey || !secretKey) {
      console.error('Invite admin is missing a required Supabase environment variable.')
      return jsonResponse(500, { error: 'Invitation service is not configured.' }, appOrigin)
    }

    const userClient = createClient(supabaseUrl, publishableKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const token = authorization.slice('Bearer '.length)
    const { data: { user }, error: userError } = await userClient.auth.getUser(token)
    if (userError || !user) {
      return jsonResponse(401, { error: 'Your session is invalid or expired. Sign in again.' }, appOrigin)
    }

    const adminClient = createClient(supabaseUrl, secretKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const { data: membership, error: membershipError } = await adminClient
      .from('shop_memberships')
      .select('shop_id')
      .eq('user_id', user.id)
      .eq('role', 'owner')
      .eq('is_active', true)
      .limit(1)
      .maybeSingle()

    if (membershipError) {
      console.error('Could not verify the administrator membership.', membershipError.message)
      return jsonResponse(500, { error: 'Administrator access could not be verified.' }, appOrigin)
    }
    if (!membership) {
      return jsonResponse(403, { error: 'Only an active administrator can invite accounts.' }, appOrigin)
    }

    const { error: reservationError } = await adminClient.rpc('create_admin_invitation', {
      p_email: email,
      p_invited_by: user.id,
      p_role: roleValue,
    })
    if (reservationError) {
      const status = reservationError.code === '23505' ? 409 : reservationError.code === '42501' ? 403 : 500
      return jsonResponse(status, { error: reservationError.message }, appOrigin)
    }

    const { error: invitationError } = await adminClient.auth.admin.inviteUserByEmail(email, { redirectTo })
    if (invitationError) {
      const { error: cleanupError } = await adminClient.rpc('cancel_admin_invitation', {
        p_email: email,
        p_invited_by: user.id,
      })
      if (cleanupError) console.error('Could not clean up a failed admin invitation.', cleanupError.message)
      console.error('Supabase Auth could not send the admin invitation.', invitationError.message)
      return jsonResponse(502, { error: 'The invitation email could not be sent. Check Auth email settings and try again.' }, appOrigin)
    }

    return jsonResponse(200, { message: 'Administrator invitation sent.' }, appOrigin)
  } catch (error) {
    console.error('Unexpected error while sending an admin invitation.', error)
    return jsonResponse(500, { error: 'The invitation could not be completed. Check Edge Function logs.' }, appOrigin)
  }
})

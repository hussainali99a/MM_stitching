import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0'
import { argon2id } from 'npm:@noble/hashes@1.8.0/argon2'
import { bytesToHex, hexToBytes } from 'npm:@noble/hashes@1.8.0/utils'

const SESSION_COOKIE = 'mm_admin_session'
const SESSION_TTL_SECONDS = 8 * 60 * 60
const BOOTSTRAP_ADMIN_ID = '00000000-0000-4000-8000-000000000001'
const ARGON_OPTIONS = { m: 19_456, t: 2, p: 1, dkLen: 32 }
const encoder = new TextEncoder()

class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

interface AdminRecord {
  id: string
  username: string
  password_hash: string
  display_name: string | null
  is_active: boolean
}

interface SessionRecord {
  id: string
  admin_user_id: string
  expires_at: string
  revoked_at: string | null
}

function requiredEnv(name: string) {
  const value = Deno.env.get(name)
  if (!value) throw new Error(`Missing Edge Function secret: ${name}`)
  return value
}

function getClient() {
  return createClient(requiredEnv('SUPABASE_URL'), requiredEnv('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}

function allowedOrigins() {
  const configured = Deno.env.get('APP_ALLOWED_ORIGINS')
  if (configured) return new Set(configured.split(',').map((origin) => origin.trim()).filter(Boolean))
  return new Set(['http://localhost:5173', 'http://127.0.0.1:5173'])
}

function responseHeaders(origin: string | null) {
  const headers = new Headers({
    'Cache-Control': 'no-store',
    'Vary': 'Origin',
    'X-Content-Type-Options': 'nosniff',
  })
  if (origin && allowedOrigins().has(origin)) {
    headers.set('Access-Control-Allow-Origin', origin)
    headers.set('Access-Control-Allow-Credentials', 'true')
    headers.set('Access-Control-Allow-Headers', 'apikey, content-type, x-csrf-token')
    headers.set('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS')
  }
  return headers
}

function jsonResponse(body: unknown, status: number, origin: string | null, extraHeaders?: HeadersInit) {
  const headers = responseHeaders(origin)
  headers.set('Content-Type', 'application/json; charset=utf-8')
  if (extraHeaders) new Headers(extraHeaders).forEach((value, key) => headers.set(key, value))
  return new Response(JSON.stringify(body), { status, headers })
}

function noContentResponse(origin: string | null, extraHeaders?: HeadersInit) {
  const headers = responseHeaders(origin)
  if (extraHeaders) new Headers(extraHeaders).forEach((value, key) => headers.set(key, value))
  return new Response(null, { status: 204, headers })
}

function getRoute(request: Request) {
  const segments = new URL(request.url).pathname.split('/').filter(Boolean)
  const functionIndex = segments.indexOf('admin-api')
  return (functionIndex >= 0 ? segments.slice(functionIndex + 1) : segments.slice(-1)).join('/')
}

function getCookie(request: Request, name: string) {
  const cookies = request.headers.get('cookie')?.split(';') ?? []
  for (const cookie of cookies) {
    const separator = cookie.indexOf('=')
    if (separator < 0 || cookie.slice(0, separator).trim() !== name) continue
    return cookie.slice(separator + 1).trim()
  }
  return null
}

function bytesToBase64Url(bytes: Uint8Array) {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function randomToken(byteLength: number) {
  const bytes = new Uint8Array(byteLength)
  crypto.getRandomValues(bytes)
  return bytesToBase64Url(bytes)
}

async function sha256(value: string) {
  return bytesToHex(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value))))
}

async function csrfForToken(token: string) {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(requiredEnv('SUPABASE_SERVICE_ROLE_KEY')),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(token))
  return bytesToBase64Url(new Uint8Array(signature))
}

function equalSecret(left: string, right: string) {
  const leftBytes = encoder.encode(left)
  const rightBytes = encoder.encode(right)
  let difference = leftBytes.length ^ rightBytes.length
  const length = Math.max(leftBytes.length, rightBytes.length)
  for (let index = 0; index < length; index += 1) {
    difference |= (leftBytes[index] ?? 0) ^ (rightBytes[index] ?? 0)
  }
  return difference === 0
}

function getClientIp(request: Request) {
  return request.headers.get('x-real-ip')
    ?? request.headers.get('cf-connecting-ip')
    ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    ?? 'unknown'
}

async function hashIp(ip: string) {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(requiredEnv('SUPABASE_SERVICE_ROLE_KEY')),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(ip))
  return bytesToHex(new Uint8Array(signature))
}

async function audit(
  client: SupabaseClient,
  action: string,
  adminId: string | null,
  entityId: string | null = null,
  metadata: Record<string, unknown> = {},
) {
  const { error } = await client.from('audit_logs').insert({
    admin_user_id: adminId,
    action,
    entity_type: entityId ? 'customer' : null,
    entity_id: entityId,
    metadata,
  })
  if (error) throw new ApiError(500, 'The operation could not be fully confirmed because audit logging failed.')
}

async function auditCustomerMutation(client: SupabaseClient, action: string, adminId: string, customerId: string) {
  try {
    await audit(client, action, adminId, customerId)
  } catch {
    throw new ApiError(
      500,
      'Customer details may have been saved, but audit logging failed. Refresh the customer list before retrying.',
    )
  }
}

async function createSession(client: SupabaseClient, request: Request, admin: AdminRecord) {
  const token = randomToken(32)
  const ipHash = await hashIp(getClientIp(request))
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000).toISOString()
  const { error } = await client.from('admin_sessions').insert({
    admin_user_id: admin.id,
    token_hash: await sha256(token),
    expires_at: expiresAt,
    ip_hash: ipHash,
    user_agent: request.headers.get('user-agent')?.slice(0, 500) ?? null,
  })
  if (error) throw new ApiError(500, 'Could not create an admin session.')

  const origin = request.headers.get('origin')
  const secure = origin ? new URL(origin).protocol === 'https:' : new URL(request.url).protocol === 'https:'
  const cookie = `${SESSION_COOKIE}=${token}; Path=/functions/v1/admin-api; HttpOnly; SameSite=Strict; Max-Age=${SESSION_TTL_SECONDS}${secure ? '; Secure' : ''}`
  return { cookie, csrfToken: await csrfForToken(token), ipHash }
}

async function getSession(client: SupabaseClient, request: Request) {
  const token = getCookie(request, SESSION_COOKIE)
  if (!token || token.length > 200) return null

  const { data: session, error: sessionError } = await client
    .from('admin_sessions')
    .select('id, admin_user_id, expires_at, revoked_at')
    .eq('token_hash', await sha256(token))
    .maybeSingle()
  if (sessionError) throw new ApiError(500, 'Could not verify the admin session.')
  const record = session as SessionRecord | null
  if (!record || record.revoked_at || Date.parse(record.expires_at) <= Date.now()) return null

  const { data: admin, error: adminError } = await client
    .from('admin_users')
    .select('id, username, display_name, is_active')
    .eq('id', record.admin_user_id)
    .maybeSingle()
  if (adminError) throw new ApiError(500, 'Could not verify the admin account.')
  if (!admin || !admin.is_active) return null

  const { error: touchError } = await client
    .from('admin_sessions')
    .update({ last_used_at: new Date().toISOString() })
    .eq('id', record.id)
  if (touchError) throw new ApiError(500, 'Could not refresh the admin session.')

  return {
    session: record,
    token,
    admin: { id: admin.id, username: admin.username, displayName: admin.display_name },
  }
}

async function requireCsrf(request: Request, token: string) {
  const supplied = request.headers.get('x-csrf-token')
  if (!supplied || !equalSecret(supplied, await csrfForToken(token))) {
    throw new ApiError(403, 'The request could not be verified. Refresh the page and try again.')
  }
}

async function readJson(request: Request) {
  const contentLength = Number(request.headers.get('content-length') ?? 0)
  if (contentLength > 16_384) throw new ApiError(413, 'Request body is too large.')
  try {
    const body: unknown = await request.json()
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('Invalid object')
    return body as Record<string, unknown>
  } catch {
    throw new ApiError(400, 'Request body must be valid JSON.')
  }
}

function requiredString(body: Record<string, unknown>, key: string, maxLength: number) {
  const value = body[key]
  if (typeof value !== 'string' || value.length > maxLength) {
    throw new ApiError(400, `Invalid ${key}.`)
  }
  return value
}

function customerFields(body: Record<string, unknown>) {
  const firstName = requiredString(body, 'firstName', 100).trim()
  const surname = requiredString(body, 'surname', 100).trim()
  const mobile = requiredString(body, 'mobile', 10).trim()
  const address = requiredString(body, 'address', 2000).trim()
  if (!firstName || !surname) throw new ApiError(400, 'Enter the customer’s first name and surname.')
  if (!/^[6-9]\d{9}$/.test(mobile)) throw new ApiError(400, 'Enter a valid 10-digit Indian mobile number.')
  return { first_name: firstName, surname, mobile, address: address || null }
}

function customerWriteError(error: { code?: string | null }, operation: 'save' | 'update') {
  if (error.code === '23505') return new ApiError(409, 'A conflicting customer record already exists.')
  if (['23514', '22001', '22003', '22P02'].includes(error.code ?? '')) {
    return new ApiError(400, 'Could not save these details. Check the customer fields and try again.')
  }
  return new ApiError(500, `Could not ${operation} this customer. Please try again.`)
}

function publicAdmin(admin: AdminRecord) {
  return { id: admin.id, username: admin.username, displayName: admin.display_name }
}

async function recordLoginFailure(client: SupabaseClient, ipHash: string) {
  await audit(client, 'admin.login_failed', null, null, { ipHash })
}

async function login(client: SupabaseClient, request: Request, origin: string | null) {
  const body = await readJson(request)
  const username = requiredString(body, 'username', 100).trim()
  const password = requiredString(body, 'password', 1024)
  if (!username || !password) throw new ApiError(400, 'Enter a username and password.')

  const ipHash = await hashIp(getClientIp(request))
  const cutoff = new Date(Date.now() - 15 * 60 * 1000).toISOString()
  const { count, error: rateError } = await client
    .from('audit_logs')
    .select('id', { count: 'exact', head: true })
    .eq('action', 'admin.login_failed')
    .contains('metadata', { ipHash })
    .gte('created_at', cutoff)
  if (rateError) throw new ApiError(500, 'Could not verify login availability.')
  if ((count ?? 0) >= 8) throw new ApiError(429, 'Too many unsuccessful sign-in attempts. Try again in 15 minutes.')

  const { data, error } = await client
    .from('admin_users')
    .select('id, username, password_hash, display_name, is_active')
    .eq('username', username)
    .maybeSingle()
  if (error) throw new ApiError(500, 'Could not verify the admin account.')
  const admin = data as AdminRecord | null
  const dummyHash = `argon2id$v=19$m=${ARGON_OPTIONS.m},t=${ARGON_OPTIONS.t},p=${ARGON_OPTIONS.p}$${'7365637572652d64756d6d792d73616c74'}$${'00'.repeat(ARGON_OPTIONS.dkLen)}`
  const validPassword = await verifyPassword(password, admin?.password_hash ?? dummyHash)
  if (!admin || !admin.is_active || !validPassword) {
    await recordLoginFailure(client, ipHash)
    throw new ApiError(401, 'Invalid username or password.')
  }

  await audit(client, 'admin.login_succeeded', admin.id, null, { ipHash })
  const session = await createSession(client, request, admin)
  return jsonResponse({ admin: publicAdmin(admin), csrfToken: session.csrfToken }, 200, origin, {
    'Set-Cookie': session.cookie,
  })
}

async function verifyPassword(password: string, stored: string) {
  const match = /^argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([a-f0-9]+)\$([a-f0-9]+)$/.exec(stored)
  if (!match) {
    await argon2id(encoder.encode(password), encoder.encode('secure-dummy-salt'), ARGON_OPTIONS)
    return false
  }
  const [, memoryText, iterationsText, parallelismText, saltHex, hashHex] = match
  const memory = Number(memoryText)
  const iterations = Number(iterationsText)
  const parallelism = Number(parallelismText)
  if (saltHex.length !== 32 || hashHex.length !== ARGON_OPTIONS.dkLen * 2
    || memory < 8_192 || memory > 65_536 || iterations < 1 || iterations > 4 || parallelism !== 1) {
    await argon2id(encoder.encode(password), encoder.encode('secure-dummy-salt'), ARGON_OPTIONS)
    return false
  }
  const expected = hexToBytes(hashHex)
  const actual = argon2id(encoder.encode(password), hexToBytes(saltHex), {
    m: memory,
    t: iterations,
    p: parallelism,
    dkLen: expected.length,
  })
  return equalSecret(bytesToHex(actual), bytesToHex(expected))
}

async function bootstrap(client: SupabaseClient, request: Request, origin: string | null) {
  const bootstrapToken = requiredEnv('ADMIN_BOOTSTRAP_TOKEN')
  const body = await readJson(request)
  const suppliedToken = requiredString(body, 'bootstrapToken', 512)
  if (!equalSecret(suppliedToken, bootstrapToken)) throw new ApiError(403, 'Invalid bootstrap authorization.')

  const { count, error: countError } = await client
    .from('admin_users')
    .select('id', { count: 'exact', head: true })
  if (countError) throw new ApiError(500, 'Could not check admin provisioning status.')
  if ((count ?? 0) > 0) throw new ApiError(409, 'An admin account already exists; remove the bootstrap secret.')

  const username = requiredString(body, 'username', 100).trim()
  const password = requiredString(body, 'password', 1024)
  const displayName = requiredString(body, 'displayName', 100).trim()
  if (username.length < 3 || !/^[a-zA-Z0-9._-]+$/.test(username)) {
    throw new ApiError(400, 'Username must be 3–100 letters, numbers, dots, underscores or hyphens.')
  }
  if (password.length < 12) throw new ApiError(400, 'Admin password must contain at least 12 characters.')
  if (!displayName) throw new ApiError(400, 'Enter a display name.')

  const salt = new Uint8Array(16)
  crypto.getRandomValues(salt)
  const hash = argon2id(encoder.encode(password), salt, ARGON_OPTIONS)
  const passwordHash = `argon2id$v=19$m=${ARGON_OPTIONS.m},t=${ARGON_OPTIONS.t},p=${ARGON_OPTIONS.p}$${bytesToHex(salt)}$${bytesToHex(hash)}`
  const { data: admin, error } = await client
    .from('admin_users')
    .insert({ id: BOOTSTRAP_ADMIN_ID, username, password_hash: passwordHash, display_name: displayName })
    .select('id, username, display_name')
    .single()
  if (error) {
    if (error.code === '23505') throw new ApiError(409, 'An admin account already exists; remove the bootstrap secret.')
    throw new ApiError(500, 'Could not create the initial admin account.')
  }
  try {
    await audit(client, 'admin.initial_account_created', admin.id)
  } catch {
    throw new ApiError(500, 'The initial admin account was created, but audit logging failed. Remove the bootstrap secret and verify the account before retrying.')
  }
  return jsonResponse({ admin: { id: admin.id, username: admin.username, displayName: admin.display_name } }, 201, origin)
}

async function customerRoute(client: SupabaseClient, request: Request, path: string, adminId: string, origin: string) {
  if (path === 'customers' && request.method === 'GET') {
    const { data, error } = await client
      .from('customers')
      .select('id, first_name, surname, mobile, address')
      .eq('is_active', true)
      .order('first_name')
      .order('surname')
    if (error) throw new ApiError(500, 'Could not load customers.')
    return jsonResponse({ customers: data ?? [] }, 200, origin)
  }

  if (path === 'customers' && request.method === 'POST') {
    const fields = customerFields(await readJson(request))
    const { data, error } = await client.from('customers')
      .insert(fields)
      .select('id, first_name, surname, mobile, address')
      .single()
    if (error) throw customerWriteError(error, 'save')
    await auditCustomerMutation(client, 'customer.created', adminId, data.id)
    return jsonResponse({ customer: data }, 201, origin)
  }

  const match = /^customers\/([0-9a-f-]{36})$/.exec(path)
  if (!match) throw new ApiError(404, 'Endpoint not found.')
  const customerId = match[1]

  if (request.method === 'GET') {
    const { data, error } = await client.from('customers')
      .select('id, first_name, surname, mobile, address')
      .eq('id', customerId)
      .eq('is_active', true)
      .maybeSingle()
    if (error) throw new ApiError(500, 'Could not load this customer.')
    if (!data) throw new ApiError(404, 'Customer not found.')
    return jsonResponse({ customer: data }, 200, origin)
  }

  if (request.method === 'PATCH') {
    const fields = customerFields(await readJson(request))
    const { data, error } = await client.from('customers')
      .update(fields)
      .eq('id', customerId)
      .eq('is_active', true)
      .select('id, first_name, surname, mobile, address')
      .maybeSingle()
    if (error) throw customerWriteError(error, 'update')
    if (!data) throw new ApiError(404, 'Customer not found.')
    await auditCustomerMutation(client, 'customer.updated', adminId, data.id)
    return jsonResponse({ customer: data }, 200, origin)
  }

  throw new ApiError(405, 'Method not allowed.')
}

async function appDataRoute(client: SupabaseClient, origin: string) {
  const [customers, orders, measurements, settings] = await Promise.all([
    client.from('customers')
      .select('id, first_name, surname, mobile, address')
      .eq('is_active', true)
      .order('first_name')
      .order('surname'),
    client.from('orders').select(`
      id, customer_id, slip_number, booking_date, delivery_date, status,
      order_garments (
        id, order_id, quantity, unit_price, line_total, custom_garment_name,
        garments (slug, name),
        garment_instructions (button_option, fitting, special_instructions),
        cutting_tasks (status),
        measurement_profiles (
          id, garment_name_snapshot, measurement_mode, unit, created_at,
          measurement_values (field_key, field_label, value)
        )
      ),
      payments (amount)
    `).order('booking_date', { ascending: false }),
    client.from('measurement_profiles').select(`
      id, customer_id, garment_name_snapshot, measurement_mode, unit, created_at,
      customers (first_name, surname, mobile),
      garments (slug),
      measurement_values (field_key, field_label, value)
    `).order('created_at', { ascending: false }),
    client.from('app_settings').select('value').eq('key', 'shop').maybeSingle(),
  ])

  const failed = [customers.error, orders.error, measurements.error, settings.error].find(Boolean)
  if (failed) throw new ApiError(500, 'Could not load the shop data.')
  return jsonResponse({
    customers: customers.data ?? [],
    orders: orders.data ?? [],
    measurements: measurements.data ?? [],
    settings: settings.data?.value ?? {},
  }, 200, origin)
}

async function bookingRoute(client: SupabaseClient, request: Request, adminId: string, origin: string) {
  if (request.method !== 'POST') throw new ApiError(405, 'Method not allowed.')
  const body = await readJson(request)
  const customer = body.customer
  const booking = body.booking
  if (!customer || typeof customer !== 'object' || Array.isArray(customer)) {
    throw new ApiError(400, 'Customer details are required.')
  }
  if (!booking || typeof booking !== 'object' || Array.isArray(booking)) {
    throw new ApiError(400, 'Booking details are required.')
  }
  const customerInput = customerFields(customer as Record<string, unknown>)
  const bookingInput = booking as Record<string, unknown>
  if (typeof bookingInput.bookingDate !== 'string' || typeof bookingInput.deliveryDate !== 'string'
    || !/^\d{4}-\d{2}-\d{2}$/.test(bookingInput.bookingDate)
    || !/^\d{4}-\d{2}-\d{2}$/.test(bookingInput.deliveryDate)
    || bookingInput.deliveryDate < bookingInput.bookingDate) {
    throw new ApiError(400, 'Enter valid booking and delivery dates.')
  }
  if (!Array.isArray(bookingInput.garments) || bookingInput.garments.length < 1 || bookingInput.garments.length > 30) {
    throw new ApiError(400, 'Select between 1 and 30 garments.')
  }

  const { data, error } = await client.rpc('create_booking', {
    p_customer: { ...customerInput, firstName: customerInput.first_name },
    p_booking: bookingInput,
    p_admin_user_id: adminId,
  })
  if (error) {
    if (['23503', '23514', '22023', '22P02'].includes(error.code ?? '')) {
      throw new ApiError(400, 'The booking details are invalid. Check the customer, dates, garments, and measurements.')
    }
    console.error('Booking transaction failed', error)
    throw new ApiError(500, 'Could not save the booking. No booking data was saved; please try again.')
  }
  try {
    await audit(client, 'booking.created', adminId, data.orderId, { slipNumber: data.slipNumber })
  } catch (error) {
    console.error('Booking audit logging failed', error)
  }
  return jsonResponse({ booking: data }, 201, origin)
}

async function measurementRoute(client: SupabaseClient, request: Request, adminId: string, origin: string) {
  if (request.method !== 'POST') throw new ApiError(405, 'Method not allowed.')
  const body = await readJson(request)
  const customer = body.customer
  const version = body.version
  if (!customer || typeof customer !== 'object' || Array.isArray(customer)
    || !version || typeof version !== 'object' || Array.isArray(version)) {
    throw new ApiError(400, 'Customer and measurement details are required.')
  }
  const customerInput = customerFields(customer as Record<string, unknown>)
  const versionInput = version as Record<string, unknown>
  if (typeof versionInput.slug !== 'string' || typeof versionInput.name !== 'string'
    || !['Normal', 'Sample'].includes(String(versionInput.mode))
    || !['Inches', 'Centimeters'].includes(String(versionInput.unit))
    || !Array.isArray(versionInput.fields)) {
    throw new ApiError(400, 'Check the garment and measurement details.')
  }
  const { data, error } = await client.rpc('save_measurement_version', {
    p_customer: { ...customerInput, firstName: customerInput.first_name },
    p_version: versionInput,
  })
  if (error) {
    if (['23503', '23514', '22023', '22P02'].includes(error.code ?? '')) {
      throw new ApiError(400, 'The measurement details are invalid. Check the garment and values.')
    }
    console.error('Measurement save failed', error)
    throw new ApiError(500, 'Could not save this measurement version.')
  }
  try {
    await audit(client, 'measurement.created', adminId, data.measurementVersionId)
  } catch (auditError) {
    console.error('Measurement audit logging failed', auditError)
  }
  return jsonResponse({ measurementVersion: data }, 201, origin)
}

async function orderRoute(client: SupabaseClient, request: Request, path: string, adminId: string, origin: string) {
  const match = /^orders\/([0-9a-f-]{36})$/.exec(path)
  if (!match || request.method !== 'PATCH') throw new ApiError(404, 'Endpoint not found.')
  const body = await readJson(request)
  const updates: Record<string, string> = {}
  if (body.status !== undefined) {
    if (!['Pending', 'In Progress', 'Ready', 'Delivered', 'Cancelled'].includes(String(body.status))) {
      throw new ApiError(400, 'Invalid order status.')
    }
    updates.status = String(body.status)
  }
  if (body.deliveryDate !== undefined) {
    if (typeof body.deliveryDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(body.deliveryDate)) {
      throw new ApiError(400, 'Invalid delivery date.')
    }
    updates.delivery_date = body.deliveryDate
  }
  if (Object.keys(updates).length === 0) throw new ApiError(400, 'No order changes were supplied.')
  const { data, error } = await client.from('orders').update(updates)
    .eq('id', match[1]).select('id, status, delivery_date').maybeSingle()
  if (error) throw new ApiError(400, 'Could not update this order. Check the status and delivery date.')
  if (!data) throw new ApiError(404, 'Order not found.')
  await audit(client, 'order.updated', adminId, data.id, updates)
  return jsonResponse({ order: data }, 200, origin)
}

async function cuttingRoute(client: SupabaseClient, request: Request, path: string, adminId: string, origin: string) {
  const match = /^cutting\/([0-9a-f-]{36})$/.exec(path)
  if (!match || request.method !== 'PATCH') throw new ApiError(404, 'Endpoint not found.')
  const body = await readJson(request)
  if (typeof body.completed !== 'boolean') throw new ApiError(400, 'A cutting completion state is required.')
  const { data, error } = await client.from('cutting_tasks').update({
    status: body.completed ? 'Completed' : 'Pending',
    completed_at: body.completed ? new Date().toISOString() : null,
    completed_by_admin_id: body.completed ? adminId : null,
  }).eq('order_garment_id', match[1]).select('id, status').maybeSingle()
  if (error) throw new ApiError(500, 'Could not update this cutting task.')
  if (!data) throw new ApiError(404, 'Cutting task not found.')
  await audit(client, 'cutting.updated', adminId, match[1], { status: data.status })
  return jsonResponse({ cuttingTask: data }, 200, origin)
}

async function settingsRoute(client: SupabaseClient, request: Request, adminId: string, origin: string) {
  if (request.method !== 'PATCH') throw new ApiError(405, 'Method not allowed.')
  const body = await readJson(request)
  const shopName = requiredString(body, 'shopName', 150).trim()
  const contact = requiredString(body, 'contact', 100).trim()
  const address = requiredString(body, 'address', 2000).trim()
  const defaultDeliveryDays = Number(body.defaultDeliveryDays)
  const measurementUnit = body.measurementUnit
  if (!shopName || !Number.isInteger(defaultDeliveryDays) || defaultDeliveryDays < 1 || defaultDeliveryDays > 365
    || !['Inches', 'Centimeters'].includes(String(measurementUnit))) {
    throw new ApiError(400, 'Check the shop name, delivery duration, and measurement unit.')
  }
  const value = {
    shop_name: shopName,
    contact,
    address,
    default_delivery_days: defaultDeliveryDays,
    measurement_unit: measurementUnit,
  }
  const { error } = await client.from('app_settings').upsert({ key: 'shop', value }, { onConflict: 'key' })
  if (error) throw new ApiError(500, 'Could not save shop settings.')
  await audit(client, 'settings.updated', adminId)
  return jsonResponse({ settings: value }, 200, origin)
}

Deno.serve(async (request) => {
  const origin = request.headers.get('origin')
  const method = request.method.toUpperCase()
  const allowed = allowedOrigins()
  if (origin && !allowed.has(origin)) return jsonResponse({ message: 'Origin not allowed.' }, 403, null)
  if (!origin && ['POST', 'PATCH', 'DELETE'].includes(method)) {
    return jsonResponse({ message: 'Origin header is required.' }, 403, null)
  }
  if (method === 'OPTIONS') return noContentResponse(origin)

  try {
    const client = getClient()
    const path = getRoute(request)

    if (path === 'bootstrap' && method === 'POST') return await bootstrap(client, request, origin)
    if (path === 'login' && method === 'POST') return await login(client, request, origin)

    if (path === 'session' && method === 'GET') {
      const current = await getSession(client, request)
      if (!current) return jsonResponse({ admin: null, csrfToken: null }, 200, origin)
      return jsonResponse({
        admin: current.admin,
        csrfToken: await csrfForToken(current.token),
      }, 200, origin)
    }

    const current = await getSession(client, request)
    if (!current) throw new ApiError(401, 'Your admin session has expired. Sign in again.')
    if (['POST', 'PATCH', 'DELETE'].includes(method)) await requireCsrf(request, current.token)

    if (path === 'logout' && method === 'POST') {
      await audit(client, 'admin.logout', current.admin.id)
      const { error } = await client.from('admin_sessions')
        .update({ revoked_at: new Date().toISOString() })
        .eq('id', current.session.id)
      if (error) throw new ApiError(500, 'Could not end the admin session.')
      return noContentResponse(origin, {
        'Set-Cookie': `${SESSION_COOKIE}=; Path=/functions/v1/admin-api; HttpOnly; SameSite=Strict; Max-Age=0${new URL(origin ?? request.url).protocol === 'https:' ? '; Secure' : ''}`,
      })
    }

    if (path === 'app-data' && method === 'GET') return await appDataRoute(client, origin ?? '')
    if (path === 'bookings') return await bookingRoute(client, request, current.admin.id, origin ?? '')
    if (path === 'measurements') return await measurementRoute(client, request, current.admin.id, origin ?? '')
    if (path === 'settings') return await settingsRoute(client, request, current.admin.id, origin ?? '')
    if (path.startsWith('orders/')) return await orderRoute(client, request, path, current.admin.id, origin ?? '')
    if (path.startsWith('cutting/')) return await cuttingRoute(client, request, path, current.admin.id, origin ?? '')
    if (path === 'customers') return await customerRoute(client, request, path, current.admin.id, origin ?? '')
    if (path.startsWith('customers/')) return await customerRoute(client, request, path, current.admin.id, origin ?? '')
    throw new ApiError(404, 'Endpoint not found.')
  } catch (error) {
    if (error instanceof ApiError) return jsonResponse({ message: error.message }, error.status, origin)
    console.error('admin-api operation failed', error)
    return jsonResponse({ message: 'Unexpected server error. Please try again.' }, 500, origin)
  }
})

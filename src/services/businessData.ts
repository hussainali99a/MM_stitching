import { getSupabaseClient } from '../lib/supabase'
import type { Customer, Order, OrderGarment, OrderStatus, ShopSettings } from '../types'

export type ShopRole = 'owner' | 'staff'

interface MembershipRow {
  shop_id: string
  role: ShopRole
}

export interface CustomerUpdate {
  firstName: string
  surname: string
  mobile: string
}

export interface BookingInput extends Omit<CustomerUpdate, 'mobile'> {
  mobile: string | null
  customerId: string
  bookingDate: string
  deliveryDate: string
  manualSlipNumber: string
  measurementUnit: ShopSettings['measurementUnit']
  garments: OrderGarment[]
  description: string
  idempotencyKey: string
}

export interface BusinessData {
  customers: Customer[]
  orders: Order[]
  settings: ShopSettings
  shopName: string
  role: ShopRole
}

function throwOnError(error: { message: string; code?: string; hint?: string; details?: string } | null) {
  if (!error) return
  console.error('[Supabase] Business operation failed', { code: error.code, message: error.message, hint: error.hint })
  if (/does not exist|schema cache/i.test(error.message)) {
    throw new Error('The database is missing a required update. Please contact the shop administrator.')
  }
  if (error.code === '23505') {
    const databaseError = `${error.message} ${error.details ?? ''} ${error.hint ?? ''}`.toLowerCase()
    if (databaseError.includes('manual_slip') || databaseError.includes('order slip number is already used')) {
      throw new Error('This slip number is already assigned. To add another booking under the same slip, apply the latest database migrations and retry. If the customer is new, choose a different slip number.')
    }
    if (databaseError.includes('customers_shop_mobile') || databaseError.includes('mobile')) {
      throw new Error('This mobile number already belongs to a customer. Refresh the page and start the booking from that customer’s profile.')
    }
    throw new Error('A duplicate record was rejected by the database. Refresh the page and check the customer, slip number, and booking before retrying.')
  }
  if (error.code === '23503') throw new Error('A selected customer or related record is no longer available. Refresh the page and try again.')
  if (error.code === '42501') throw new Error('You do not have permission to perform this operation. Sign in again or contact the shop administrator.')
  throw new Error('The request could not be completed. Please try again; if the problem continues, contact the shop administrator.')
}

function enumValue<const T extends readonly string[]>(value: string, values: T, label: string): T[number] {
  if (!values.includes(value)) throw new Error(`Unexpected ${label} value returned by the database: ${value}`)
  return value
}

export async function getActiveMembership(userId: string): Promise<MembershipRow | null> {
  const { data, error } = await getSupabaseClient()
    .from('shop_memberships')
    .select('shop_id, role, created_at')
    .eq('user_id', userId)
    .eq('is_active', true)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle()
  throwOnError(error)
  if (!data) return null
  return { shop_id: data.shop_id, role: enumValue(data.role, ['owner', 'staff'] as const, 'shop role') }
}

export async function acceptAdminInvitation(): Promise<string | null> {
  const { data, error } = await getSupabaseClient().rpc('accept_admin_invitation')
  throwOnError(error)
  return data
}

export async function bootstrapInitialAdmin(): Promise<string | null> {
  const { data, error } = await getSupabaseClient().rpc('bootstrap_initial_admin')
  throwOnError(error)
  return data
}

const DATABASE_PAGE_SIZE = 1000

async function fetchAllRows<T>(query: (from: number, to: number) => PromiseLike<{
  data: T[] | null
  error: { message: string; code?: string; hint?: string } | null
}>): Promise<T[]> {
  const rows: T[] = []
  for (let offset = 0; ; offset += DATABASE_PAGE_SIZE) {
    const { data, error } = await query(offset, offset + DATABASE_PAGE_SIZE - 1)
    throwOnError(error)
    const page = data ?? []
    rows.push(...page)
    if (page.length < DATABASE_PAGE_SIZE) return rows
  }
}

export async function loadBusinessData(shopId: string, role: ShopRole): Promise<BusinessData> {
  const supabase = getSupabaseClient()
  const [customersResult, oldSlipsResult, bookingsResult, itemsResult, shopResult, settingsResult] = await Promise.all([
    fetchAllRows((from, to) => supabase.from('customers')
      .select('id, serial_number, first_name, surname, mobile')
      .eq('shop_id', shopId).order('surname').order('id', { ascending: true }).range(from, to)),
    fetchAllRows((from, to) => supabase.from('old_register_records')
      .select('customer_id, old_slip_number, created_at')
      .eq('shop_id', shopId).not('customer_id', 'is', null)
      .order('created_at', { ascending: false }).range(from, to)).catch(() => []),
    fetchAllRows((from, to) => supabase.from('bookings')
      .select('id, slip_number, manual_slip_number, customer_id, created_at, booking_date, delivery_date, status, notes')
      .eq('shop_id', shopId).order('booking_date', { ascending: false })
      .order('id', { ascending: true }).range(from, to)).catch(() => fetchAllRows((from, to) => supabase.from('bookings')
      .select('id, slip_number, customer_id, created_at, booking_date, delivery_date, status')
      .eq('shop_id', shopId).order('booking_date', { ascending: false })
      .order('id', { ascending: true }).range(from, to))),
    fetchAllRows((from, to) => supabase.from('booking_items')
      .select('id, booking_id, garment_type_id, garment_name, quantity, instructions')
      .eq('shop_id', shopId).order('id', { ascending: true }).range(from, to)),
    supabase.from('shops').select('name, contact, address').eq('id', shopId).single(),
    supabase.from('shop_settings').select('default_delivery_days, measurement_unit').eq('shop_id', shopId).single(),
  ])

  throwOnError(shopResult.error)
  throwOnError(settingsResult.error)
  if (!shopResult.data || !settingsResult.data) throw new Error('Shop details or settings are missing.')

  const oldSlipByCustomer = new Map<string, string>()
  for (const record of oldSlipsResult) {
    if (record.customer_id && !oldSlipByCustomer.has(record.customer_id)) oldSlipByCustomer.set(record.customer_id, record.old_slip_number)
  }
  const customers: Customer[] = customersResult.map(customer => ({
    id: customer.id,
    serialNumber: customer.serial_number,
    firstName: customer.first_name,
    surname: customer.surname,
    mobile: customer.mobile ?? '',
    oldSlipNumber: oldSlipByCustomer.get(customer.id),
  }))

  const itemsByBooking = new Map<string, OrderGarment[]>()
  for (const item of itemsResult) {
    const garments = itemsByBooking.get(item.booking_id) ?? []
    garments.push({
      id: item.id,
      garmentTypeId: item.garment_type_id,
      name: item.garment_name,
      quantity: item.quantity,
      instructions: item.instructions,
    })
    itemsByBooking.set(item.booking_id, garments)
  }

  const orders: Order[] = bookingsResult.map(booking => {
    const manualSlipNumber = (booking as { manual_slip_number?: string | null }).manual_slip_number ?? ''
    return {
      id: booking.id,
      slipNumber: manualSlipNumber.trim() || `MM-${booking.slip_number}`,
      manualSlipNumber,
      customerId: booking.customer_id,
      createdAt: booking.created_at,
      bookingDate: booking.booking_date,
      deliveryDate: booking.delivery_date,
      status: enumValue(booking.status, ['Pending', 'In Progress', 'Ready', 'Delivered', 'Cancelled'] as const, 'booking status') as OrderStatus,
      garments: itemsByBooking.get(booking.id) ?? [],
      description: (booking as { notes?: string | null }).notes ?? '',
    }
  })

  const shop = shopResult.data
  const dbSettings = settingsResult.data
  const settings: ShopSettings = {
    shopName: shop.name,
    contact: shop.contact ?? '',
    address: shop.address ?? '',
    defaultDeliveryDays: dbSettings.default_delivery_days,
    measurementUnit: enumValue(dbSettings.measurement_unit, ['Inches', 'Centimeters'] as const, 'measurement unit'),
  }
  return { customers, orders, settings, shopName: shop.name, role }
}

export async function updateCustomer(shopId: string, customerId: string, changes: CustomerUpdate): Promise<void> {
  const { data, error } = await getSupabaseClient()
    .from('customers')
    .update({
      first_name: changes.firstName.trim(),
      surname: changes.surname.trim(),
      mobile: changes.mobile.replace(/\D/g, '').slice(0, 10) || null,
    })
    .eq('shop_id', shopId)
    .eq('id', customerId)
    .select('id')
    .single()
  throwOnError(error)
  if (!data) throw new Error('Customer update did not affect a record.')
}

export async function updateBookingStatus(shopId: string, bookingId: string, status: OrderStatus): Promise<void> {
  const { data, error } = await getSupabaseClient()
    .from('bookings')
    .update({ status })
    .eq('shop_id', shopId)
    .eq('id', bookingId)
    .select('id')
    .single()
  throwOnError(error)
  if (!data) throw new Error('Booking status was not updated.')
}

export async function updateBookingGarments(shopId: string, bookingId: string, garments: OrderGarment[]): Promise<void> {
  const { error } = await getSupabaseClient().rpc('update_booking_garments' as never, {
    p_shop_id: shopId,
    p_booking_id: bookingId,
    p_items: garments.map(({ id, garmentTypeId, name, quantity, instructions }) => ({ id, garment_type_id: garmentTypeId, garment_name: name, quantity, instructions: instructions ?? '' })),
  } as never)
  throwOnError(error)
}

export async function createBooking(shopId: string, input: BookingInput): Promise<string> {
  const params = {
    p_shop_id: shopId,
    p_customer_id: input.customerId || null,
    p_first_name: input.firstName,
    p_surname: input.surname,
    p_mobile: input.mobile,
    p_address: null,
    p_booking_date: input.bookingDate,
    p_delivery_date: input.deliveryDate,
    p_manual_slip_number: input.manualSlipNumber.trim() || null,
    p_trial_date: null,
    p_is_urgent: false,
    p_items: input.garments.map(garment => ({
      garment_type_id: garment.garmentTypeId,
      garment_name: garment.name,
      quantity: garment.quantity,
      instructions: garment.instructions ?? '',
      unit_price: 0,
      measurement_mode: 'Normal',
      measurement_unit: input.measurementUnit,
      fitting: 'Medium Fit',
      button_option: null,
      measurement_version_id: null,
      measurements: [],
      customizations: null,
    })),
    p_discount_amount: 0,
    p_advance_amount: 0,
    p_idempotency_key: input.idempotencyKey,
  }
  const response = await getSupabaseClient().rpc('create_booking_with_customer', params as never)
  throwOnError(response.error)
  const booking = response.data?.[0]
  if (!booking) throw new Error('Booking was not returned by the database.')
  const { error: notesError } = await getSupabaseClient()
    .from('bookings')
    .update({ notes: input.description.trim() || null })
    .eq('shop_id', shopId)
    .eq('id', booking.booking_id)
  throwOnError(notesError)
  return `MM-${booking.slip_number}`
}

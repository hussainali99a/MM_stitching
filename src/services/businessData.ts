import { getSupabaseClient } from '../lib/supabase'
import type {
  CuttingStatus,
  Customer,
  MeasurementField,
  MeasurementMode,
  MeasurementUnit,
  MeasurementVersion,
  Order,
  OrderGarment,
  PaymentRecord,
  ShopSettings,
} from '../types'
import type { Json } from '../types/database'

export type ShopRole = 'owner' | 'staff'

interface MembershipRow {
  shop_id: string
  role: ShopRole
}

export interface MeasurementCustomerInput {
  customerId: string
  firstName: string
  surname: string
  mobile: string
}

export interface SharedMeasurementBookInput {
  mode: MeasurementMode
  unit: MeasurementUnit
  fields: MeasurementField[]
}

export interface CustomerUpdate {
  firstName: string
  surname: string
  mobile: string
}

export interface BookingInput extends MeasurementCustomerInput {
  bookingDate: string
  deliveryDate: string
  manualSlipNumber: string
  trialDate: string | null
  urgent: boolean
  garments: OrderGarment[]
  sharedMeasurements: SharedMeasurementBookInput
  discount: number
  advance: number
  idempotencyKey: string
}

export interface BusinessData {
  customers: Customer[]
  orders: Order[]
  measurementVersions: MeasurementVersion[]
  settings: ShopSettings
  shopName: string
  role: ShopRole
}

function throwOnError(error: { message: string; code?: string; hint?: string } | null) {
  if (!error) return

  console.error('[Supabase] Business operation failed', {
    code: error.code,
    message: error.message,
    hint: error.hint,
  })

  const message = error.message.toLowerCase()
  const missingSchema = /does not exist|schema cache/i.test(message)
  if (missingSchema) {
    throw new Error('The database is missing a required update. Please contact the shop administrator.')
  }
  if (error.code === '42702' || /ambiguous column|column reference .* ambiguous/i.test(message)) {
    throw new Error('This request was not saved because the database needs an update. Please retry after the administrator applies it.')
  }
  if (error.code === '23505') {
    throw new Error('A customer or booking with these details already exists. Check the existing records before retrying.')
  }
  if (error.code === '23503') {
    throw new Error('A selected customer or related record is no longer available. Refresh the page and try again.')
  }
  if (error.code === '42501') {
    throw new Error('You do not have permission to perform this operation. Sign in again or contact the shop administrator.')
  }
  throw new Error('The request could not be completed. Please try again; if the problem continues, contact the shop administrator.')
}

function enumValue<const T extends readonly string[]>(value: string, values: T, label: string): T[number] {
  if (!values.includes(value)) throw new Error(`Unexpected ${label} value returned by the database: ${value}`)
  return value
}

function parseMeasurementFields(value: Json | null | undefined): MeasurementField[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((field): MeasurementField[] => {
    if (typeof field !== 'object' || field === null || Array.isArray(field)) return []
    const key = field.key
    const label = field.label
    const fieldValue = field.value
    if (typeof key !== 'string' || typeof label !== 'string') return []
    return [{
      key,
      label,
      value: typeof fieldValue === 'number' ? fieldValue : '',
    }]
  })
}

function serializeMeasurementFields(fields: MeasurementField[]): Json {
  const json: Json[] = []
  for (const field of fields) {
    json.push({
      key: field.key,
      label: field.label,
      value: field.value === '' ? null : field.value,
    })
  }
  return json
}

function objectValue(value: Json | null | undefined): Record<string, Json | undefined> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {}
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
  return {
    shop_id: data.shop_id,
    role: enumValue(data.role, ['owner', 'staff'] as const, 'shop role'),
  }
}

export async function acceptAdminInvitation(): Promise<string | null> {
  const { data, error } = await getSupabaseClient().rpc('accept_admin_invitation')
  throwOnError(error)
  return data
}

export async function inviteMember(
  email: string,
  role: ShopRole
): Promise<void> {
  const { error } = await getSupabaseClient()
    .functions.invoke('invite-admin', {
      body: {
        email: email.trim().toLowerCase(),
        role,
      },
    })

  if (!error) return

  const context = (
    error as { context?: unknown }
  ).context

  if (context instanceof Response) {
    const status = context.status

    let message = ''

    try {
      const body = await context.clone().json()
      if (typeof body?.error === 'string') {
        message = body.error
      }
    } catch {
      // Use a safe fallback for non-JSON responses.
    }

    const knownMessages: Record<number, string> = {
      400: 'Enter a valid email address and role.',
      401: 'Your session has expired. Sign in again.',
      403: 'Invitation access denied. Check administrator permissions and application URL.',
      404: 'The invitation service is unavailable.',
      409: 'This email already has an account or pending invitation.',
      429: 'Too many requests. Please try again later.',
      500: 'The invitation service encountered a configuration or server error.',
      502: 'The invitation email could not be sent. Check email delivery settings.',
    }

    const safeMessages = [
      'An account already exists for this email address',
      'An invitation is already pending for this email address',
      'This application origin is not allowed.',
      'Your session is invalid or expired. Sign in again.',
      'Only an active administrator can invite accounts.',
      'Enter a valid email address',
      'Invitation role is invalid',
    ]

    throw new Error(
      `Invitation failed (${status}): ${
        safeMessages.includes(message)
          ? message
          : knownMessages[status] ??
            'The invitation service returned an unexpected response.'
      }`
    )
  }

  throw new Error(
    'Unable to reach the invitation service. Check your internet connection and application origin.'
  )
}

export async function bootstrapInitialAdmin(): Promise<string | null> {
  const { data, error } = await getSupabaseClient().rpc('bootstrap_initial_admin')
  throwOnError(error)
  return data
}


const DATABASE_PAGE_SIZE = 1000

async function fetchAllRows<T>(
  query: (from: number, to: number) => PromiseLike<{
    data: T[] | null
    error: { message: string; code?: string; hint?: string } | null
  }>,
): Promise<{ data: T[]; error: null }> {
  const rows: T[] = []
  let offset = 0

  while (true) {
    const result = await query(
      offset,
      offset + DATABASE_PAGE_SIZE - 1,
    )

    throwOnError(result.error)

    const page = result.data ?? []
    if (page.length === 0) break

    rows.push(...page)
    offset += page.length
  }

  return { data: rows, error: null }
}

export async function loadShopMetadata(shopId: string, role: ShopRole): Promise<BusinessData> {
  const supabase = getSupabaseClient()
  const [shop, settings] = await Promise.all([
    supabase.from('shops').select('name, contact, address').eq('id', shopId).single(),
    supabase.from('shop_settings').select('default_delivery_days, default_cutting_days, measurement_unit').eq('shop_id', shopId).single(),
  ])
  throwOnError(shop.error)
  throwOnError(settings.error)
  if (!shop.data || !settings.data) throw new Error('Shop details or settings are missing.')
  return { customers: [], orders: [], measurementVersions: [], role, shopName: shop.data.name,
    settings: { shopName: shop.data.name, contact: shop.data.contact ?? '', address: shop.data.address ?? '',
      defaultDeliveryDays: settings.data.default_delivery_days, defaultCuttingDays: settings.data.default_cutting_days,
      measurementUnit: enumValue(settings.data.measurement_unit, ['Inches', 'Centimeters'] as const, 'measurement unit') } }
}

export async function loadBusinessData(shopId: string, role: ShopRole): Promise<BusinessData> {
  const supabase = getSupabaseClient()
  const [
    customersResult,
    oldRegisterResult,
    bookingsResult,
    itemsResult,
    snapshotsResult,
    customizationsResult,
    invoicesResult,
    paymentsResult,
    versionsResult,
    profilesResult,
    categoriesResult,
    valuesResult,
    shopResult,
    settingsResult,
  ] = await Promise.all([
    fetchAllRows((from, to) => supabase.from('customers')
      .select('id, serial_number, first_name, surname, mobile')
      .eq('shop_id', shopId)
      .order('surname')
      .order('id', { ascending: true })
      .range(from, to)),
    fetchAllRows((from, to) => supabase.from('old_register_records')
      .select('customer_id, old_slip_number, created_at')
      .eq('shop_id', shopId)
      .not('customer_id', 'is', null)
      .order('created_at', { ascending: false })
      .range(from, to)).catch(() => ({ data: [], error: null })),
    fetchAllRows((from, to) => supabase.from('bookings')
      .select('id, slip_number, manual_slip_number, customer_id, created_at, booking_date, delivery_date, trial_date, cutting_date, status, total_amount')
      .eq('shop_id', shopId)
      .order('booking_date', { ascending: false })
      .order('id', { ascending: true })
      .range(from, to)).catch(() => fetchAllRows((from, to) => supabase.from('bookings')
      .select('id, slip_number, customer_id, created_at, booking_date, delivery_date, trial_date, cutting_date, status, total_amount')
      .eq('shop_id', shopId)
      .order('booking_date', { ascending: false })
      .order('id', { ascending: true })
      .range(from, to))),
    fetchAllRows((from, to) => supabase.from('booking_items')
      .select('id, booking_id, garment_type_id, garment_name, quantity, unit_price, measurement_mode, measurement_unit, measurement_override, fitting, instructions, button_option, cutting_status, cutting_scheduled')
      .eq('shop_id', shopId)
      .order('id', { ascending: true })
      .range(from, to)).catch(() => fetchAllRows((from, to) => supabase.from('booking_items')
      .select('id, booking_id, garment_type_id, garment_name, quantity, unit_price, measurement_mode, measurement_unit, measurement_override, fitting, instructions, button_option, cutting_status')
      .eq('shop_id', shopId)
      .order('id', { ascending: true })
      .range(from, to))),
    fetchAllRows((from, to) => supabase.from('booking_measurement_snapshots')
      .select('booking_item_id, measurement_version_id, snapshot')
      .eq('shop_id', shopId)
      .order('id', { ascending: true })
      .range(from, to)),
    fetchAllRows((from, to) => supabase.from('garment_customizations')
      .select('booking_item_id, details')
      .eq('shop_id', shopId)
      .order('id', { ascending: true })
      .range(from, to)),
    fetchAllRows((from, to) => supabase.from('invoices')
      .select('id, booking_id, bill_book_number, discount_amount, total_amount, paid_amount, balance_amount')
      .eq('shop_id', shopId)
      .order('id', { ascending: true })
      .range(from, to)),
    fetchAllRows((from, to) => supabase.from('payments')
      .select('id, invoice_id, amount, payment_method, reference, received_at')
      .eq('shop_id', shopId)
      .order('received_at')
      .order('id', { ascending: true })
      .range(from, to)),
    fetchAllRows((from, to) => supabase.from('measurement_versions')
      .select('id, measurement_profile_id, version_number, garment_name, measurement_mode, measurement_unit, created_at')
      .eq('shop_id', shopId)
      .order('created_at', { ascending: false })
      .order('id', { ascending: true })
      .range(from, to)),
    fetchAllRows((from, to) => supabase.from('measurement_profiles')
      .select('id, customer_id, garment_category_id')
      .eq('shop_id', shopId)
      .order('id', { ascending: true })
      .range(from, to)),
    fetchAllRows((from, to) => supabase.from('garment_categories')
      .select('id, garment_type_id')
      .eq('shop_id', shopId)
      .order('id', { ascending: true })
      .range(from, to)),
    fetchAllRows((from, to) => supabase.from('measurement_values')
      .select('measurement_version_id, field_key, field_label, value')
      .eq('shop_id', shopId)
      .order('id', { ascending: true })
      .range(from, to)),
    supabase.from('shops')
      .select('name, contact, address')
      .eq('id', shopId)
      .single(),
    supabase.from('shop_settings')
      .select('default_delivery_days, default_cutting_days, measurement_unit')
      .eq('shop_id', shopId)
      .single(),
  ])

  for (const result of [
    customersResult, bookingsResult, itemsResult, snapshotsResult, customizationsResult,
    invoicesResult, paymentsResult, versionsResult, profilesResult, categoriesResult, valuesResult,
    shopResult, settingsResult,
  ]) {
    throwOnError(result.error)
  }
  if (!shopResult.data || !settingsResult.data) {
    throw new Error('Shop details or settings are missing.')
  }

  const customers = customersResult.data ?? []
  const bookings = bookingsResult.data ?? []
  const items = itemsResult.data ?? []
  const snapshotByItem = new Map((snapshotsResult.data ?? []).map((row) => [row.booking_item_id, row]))
  const customizationByItem = new Map((customizationsResult.data ?? []).map((row) => [row.booking_item_id, row]))
  const itemsByBooking = new Map<string, OrderGarment[]>()

  for (const item of items) {
    const details = objectValue(customizationByItem.get(item.id)?.details)
    const snapshot = snapshotByItem.get(item.id)
    const garment: OrderGarment = {
      id: item.id,
      garmentTypeId: item.garment_type_id,
      name: item.garment_name,
      quantity: item.quantity,
      charge: Number(item.unit_price),
      mode: enumValue(item.measurement_mode, ['Normal', 'Sample'] as const, 'measurement mode'),
      unit: enumValue(item.measurement_unit, ['Inches', 'Centimeters'] as const, 'measurement unit'),
      fields: parseMeasurementFields(item.measurement_override ?? snapshot?.snapshot),
      fitting: enumValue(item.fitting, ['Slim Fit', 'Medium Fit', 'Loose Fit'] as const, 'fitting'),
      instructions: item.instructions,
      buttonOption: item.button_option
        ? enumValue(item.button_option, ['Normal Button', 'Fancy Button', 'Clip Button'] as const, 'button option')
        : undefined,
      makkhi: details.makkhi === true,
      cuff: details.cuff === true,
      woolMakkhi: details.woolMakkhi === true,
      makkhiCharge: typeof details.makkhiCharge === 'number' ? details.makkhiCharge : 0,
      embroideryCharge: typeof details.embroideryCharge === 'number' ? details.embroideryCharge : 0,
      cuffCharge: typeof details.cuffCharge === 'number' ? details.cuffCharge : 0,
      additionalCharge: typeof details.additionalCharge === 'number' ? details.additionalCharge : 0,
      embroidery: details.embroidery === true,
      customizationNotes: typeof details.notes === 'string' ? details.notes : '',
      cuttingStatus: enumValue(item.cutting_status, ['Pending', 'Completed'] as const, 'cutting status'),
      cuttingScheduled: (item as { cutting_scheduled?: boolean }).cutting_scheduled !== false,
      measurementVersionId: snapshot?.measurement_version_id ?? '',
    }
    const bookingItems = itemsByBooking.get(item.booking_id) ?? []
    bookingItems.push(garment)
    itemsByBooking.set(item.booking_id, bookingItems)
  }

  const oldSlipByCustomer = new Map<string, string>()
  for (const record of oldRegisterResult.data ?? []) {
    if (record.customer_id && !oldSlipByCustomer.has(record.customer_id)) {
      oldSlipByCustomer.set(record.customer_id, record.old_slip_number)
    }
  }

  const customerList: Customer[] = customers.map((customer) => ({
    id: customer.id,
    serialNumber: customer.serial_number,
    firstName: customer.first_name,
    surname: customer.surname,
    mobile: customer.mobile ?? '',
    oldSlipNumber: oldSlipByCustomer.get(customer.id),
  }))

  const invoices = invoicesResult.data ?? []
  const invoiceByBooking = new Map(invoices.map((invoice) => [invoice.booking_id, invoice]))
  const paymentsByInvoice = new Map<string, PaymentRecord[]>()
  for (const payment of paymentsResult.data ?? []) {
    const history = paymentsByInvoice.get(payment.invoice_id) ?? []
    history.push({
      id: payment.id,
      amount: Number(payment.amount),
      method: payment.payment_method,
      reference: payment.reference ?? '',
      receivedAt: payment.received_at,
    })
    paymentsByInvoice.set(payment.invoice_id, history)
  }

  const orderList: Order[] = bookings.map((booking) => {
    const invoice = invoiceByBooking.get(booking.id)
    const total = Number(invoice?.total_amount ?? booking.total_amount)
    const paid = Number(invoice?.paid_amount ?? 0)
    const balance = Number(invoice?.balance_amount ?? Math.max(0, total - paid))
    return {
      id: booking.id,
      invoiceId: invoice?.id ?? '',
      manualSlipNumber: (booking as { manual_slip_number?: string | null }).manual_slip_number ?? '',
      slipNumber: (booking as { manual_slip_number?: string | null }).manual_slip_number?.trim()
        || `MM-${booking.slip_number}`,
      billBookNumber: invoice ? String(invoice.bill_book_number) : '',
      customerId: booking.customer_id,
      createdAt: booking.created_at,
      bookingDate: booking.booking_date,
      deliveryDate: booking.delivery_date,
      trialDate: booking.trial_date,
      cuttingDate: booking.cutting_date ?? booking.delivery_date,
      status: enumValue(booking.status, ['Pending', 'In Progress', 'Ready', 'Delivered', 'Cancelled'] as const, 'order status'),
      garments: itemsByBooking.get(booking.id) ?? [],
      payment: {
        total,
        discount: Number(invoice?.discount_amount ?? 0),
        advance: paid,
        balance,
        status: balance <= 0 ? 'Paid' : paid > 0 ? 'Partial' : 'Pending',
        history: invoice ? paymentsByInvoice.get(invoice.id) ?? [] : [],
      },
    }
  })

  const profilesById = new Map((profilesResult.data ?? []).map((profile) => [profile.id, profile]))
  const valuesByVersion = new Map<string, MeasurementField[]>()
  for (const value of valuesResult.data ?? []) {
    const fields = valuesByVersion.get(value.measurement_version_id) ?? []
    fields.push({
      key: value.field_key,
      label: value.field_label,
      value: value.value === null ? '' : Number(value.value),
    })
    valuesByVersion.set(value.measurement_version_id, fields)
  }

  const garmentTypeByCategory = new Map((categoriesResult.data ?? []).map((category) => [category.id, category.garment_type_id]))
  const measurementVersionSets = new Map<string, MeasurementVersion>()
  for (const version of versionsResult.data ?? []) {
    const profile = profilesById.get(version.measurement_profile_id)
    if (!profile) throw new Error(`Measurement profile ${version.measurement_profile_id} is missing.`)
    const key = `${profile.customer_id}:${version.created_at}`
    const typeId = garmentTypeByCategory.get(profile.garment_category_id) ?? ''
    const bodyGroup = ['trouser', 'nada-pajama', 'elastic-trouser', 'pant'].includes(typeId) ? 'lower' : 'upper'
    const fields = (valuesByVersion.get(version.id) ?? []).map((field) => field.key.includes(':')
      ? field
      : { ...field, key: `${bodyGroup}:${field.key}`, label: `${bodyGroup === 'upper' ? 'Upper Body' : 'Lower Body'} · ${field.label}` })
    const existing = measurementVersionSets.get(key)
    if (!existing) {
      measurementVersionSets.set(key, {
        id: version.id,
        customerId: profile.customer_id,
        garmentTypeId: 'body-measurements',
        versionNumber: version.version_number,
        garmentName: 'Body Measurements',
        mode: enumValue(version.measurement_mode, ['Normal', 'Sample'] as const, 'measurement mode'),
        unit: enumValue(version.measurement_unit, ['Inches', 'Centimeters'] as const, 'measurement unit'),
        createdAt: version.created_at.slice(0, 10),
        fields,
      })
      continue
    }
    existing.versionNumber = Math.max(existing.versionNumber, version.version_number)
    for (const field of fields) {
      const existingField = existing.fields.find((candidate) => candidate.key === field.key)
      if (!existingField) existing.fields.push(field)
      else if (existingField.value === '' && field.value !== '') existingField.value = field.value
    }
  }
  const measurementVersions = [...measurementVersionSets.values()]
  const customerVersionCounts = new Map<string, number>()
  for (const version of measurementVersions) {
    customerVersionCounts.set(version.customerId, (customerVersionCounts.get(version.customerId) ?? 0) + 1)
  }
  const customerVersionIndexes = new Map<string, number>()
  for (const version of measurementVersions) {
    const index = customerVersionIndexes.get(version.customerId) ?? 0
    version.versionNumber = customerVersionCounts.get(version.customerId)! - index
    customerVersionIndexes.set(version.customerId, index + 1)
  }

  const shop = shopResult.data
  const settings = settingsResult.data
  return {
    customers: customerList,
    orders: orderList,
    measurementVersions,
    shopName: shop.name,
    role,
    settings: {
      shopName: shop.name,
      contact: shop.contact ?? '',
      address: shop.address ?? '',
      defaultDeliveryDays: settings.default_delivery_days,
      defaultCuttingDays: settings.default_cutting_days,
      measurementUnit: enumValue(settings.measurement_unit, ['Inches', 'Centimeters'] as const, 'measurement unit'),
    },
  }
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
    p_trial_date: input.trialDate || null,
    p_is_urgent: input.urgent,
    p_items: input.garments.map((garment) => {
      const customizations = garment.makkhi || garment.woolMakkhi || garment.embroidery || garment.cuff || garment.additionalCharge || garment.customizationNotes.trim()
        ? {
            makkhi: garment.makkhi,
            cuff: garment.cuff ?? false,
            woolMakkhi: garment.woolMakkhi ?? false,
            makkhiCharge: garment.makkhiCharge ?? 0,
            embroideryCharge: garment.embroideryCharge ?? 0,
            cuffCharge: garment.cuffCharge ?? 0,
            additionalCharge: garment.additionalCharge ?? 0,
            embroidery: garment.embroidery,
            notes: garment.customizationNotes,
          }
        : null
      return {
        garment_type_id: garment.garmentTypeId,
        garment_name: garment.name,
        quantity: garment.quantity,
        unit_price: garment.charge,
        measurement_mode: garment.mode,
        measurement_unit: garment.unit,
        fitting: garment.fitting,
        instructions: garment.instructions,
        button_option: garment.buttonOption ?? null,
        measurement_version_id: garment.measurementVersionId || null,
        measurements: serializeMeasurementFields(garment.fields),
        customizations,
      }
    }),
    p_discount_amount: input.discount,
    p_advance_amount: input.advance,
    p_idempotency_key: input.idempotencyKey,
  }
  let response = await getSupabaseClient().rpc('create_booking_with_customer', params as never)
  if (response.error && /could not find the function|function .* does not exist|schema cache/i.test(response.error.message)) {
    const legacyParams = { ...params } as Record<string, unknown>
    delete legacyParams.p_manual_slip_number
    response = await getSupabaseClient().rpc('create_booking_with_customer', legacyParams as never)
  }
  const { data, error } = response
  throwOnError(error)
  const booking = data?.[0]
  if (!booking) throw new Error('Booking was not returned by the database.')

  const newMeasurements = input.garments.filter((garment) => !garment.measurementVersionId)
  if (newMeasurements.length > 0) {
    if (!booking.customer_id) throw new Error('The booking was saved, but its customer could not be found to save measurements.')
    try {
      await saveMeasurementSet(shopId, {
        customerId: booking.customer_id,
        firstName: input.firstName,
        surname: input.surname,
        mobile: input.mobile,
      }, newMeasurements, input.sharedMeasurements)
    } catch (measurementError) {
      const detail = measurementError instanceof Error ? ` ${measurementError.message}` : ''
      throw new Error(`Order ${booking.slip_number} was saved, but its new measurements could not be saved to Measurement History.${detail}`)
    }
  }

  return `MM-${booking.slip_number}`
}

export async function saveMeasurementSet(
  shopId: string,
  customer: MeasurementCustomerInput,
  garments: OrderGarment[],
  sharedMeasurements?: SharedMeasurementBookInput,
): Promise<string[]> {
  const sharedFields = new Map<string, { key: string; label: string; value: number | '' }>()
  if (sharedMeasurements) {
    for (const field of sharedMeasurements.fields) sharedFields.set(field.key, { ...field })
  } else for (const garment of garments) {
    const group = ['trouser', 'nada-pajama', 'elastic-trouser', 'pant'].includes(garment.garmentTypeId)
      ? 'lower'
      : 'upper'
    for (const field of garment.fields) {
      const key = `${group}:${field.key}`
      const existing = sharedFields.get(key)
      sharedFields.set(key, {
        key,
        label: `${group === 'upper' ? 'Upper Body' : 'Lower Body'} · ${field.label}`,
        value: existing?.value !== undefined && existing.value !== '' ? existing.value : field.value,
      })
    }
  }
  const { data, error } = await getSupabaseClient().rpc('save_measurement_set', {
    p_shop_id: shopId,
    p_customer_id: customer.customerId || null,
    p_first_name: customer.firstName,
    p_surname: customer.surname,
    p_mobile: customer.mobile,
    p_address: null,
    p_versions: [{
      garment_type_id: garments[0]?.garmentTypeId,
      garment_name: 'Body Measurements',
      measurement_mode: sharedMeasurements?.mode ?? garments[0]?.mode ?? 'Normal',
      measurement_unit: sharedMeasurements?.unit ?? garments[0]?.unit ?? 'Inches',
      fields: [...sharedFields.values()],
    }],
  })
  throwOnError(error)
  const versionIds = data?.[0]?.version_ids
  if (!versionIds) throw new Error('Measurement versions were not returned by the database.')
  const bodyVersionId = versionIds[0]
  if (!bodyVersionId) throw new Error('The shared body measurement version was not returned by the database.')
  return garments.map(() => bodyVersionId)
}

export async function recordPayment(
  shopId: string,
  invoiceId: string,
  amount: number,
  method: string,
  reference: string,
  idempotencyKey: string,
): Promise<void> {
  const { data, error } = await getSupabaseClient().rpc('record_payment', {
    p_shop_id: shopId,
    p_invoice_id: invoiceId,
    p_amount: amount,
    p_payment_method: method,
    p_reference: reference || null,
    p_idempotency_key: idempotencyKey,
  })
  throwOnError(error)
  if (!data?.[0]?.payment_id) throw new Error('Payment was not returned by the database.')
}

export async function updateBooking(
  shopId: string,
  bookingId: string,
  changes: Partial<Pick<Order, 'status' | 'deliveryDate' | 'trialDate' | 'cuttingDate'>>,
): Promise<void> {
  const result = await getSupabaseClient()
    .from('bookings')
    .update({
      ...(changes.status !== undefined ? { status: changes.status } : {}),
      ...(changes.deliveryDate !== undefined ? { delivery_date: changes.deliveryDate } : {}),
      ...(changes.trialDate !== undefined ? { trial_date: changes.trialDate } : {}),
      ...(changes.cuttingDate !== undefined ? { cutting_date: changes.cuttingDate } : {}),
    })
    .eq('shop_id', shopId)
    .eq('id', bookingId)
    .select('id')
    .single()
  throwOnError(result.error)
  if (!result.data) throw new Error('Booking update did not affect a record.')
}

export async function updateOrderMeasurements(
  shopId: string,
  bookingId: string,
  garments: OrderGarment[],
): Promise<void> {
  for (const garment of garments) {
    const { data, error } = await getSupabaseClient()
      .from('booking_items')
      .update({
        measurement_mode: garment.mode,
        measurement_unit: garment.unit,
        measurement_override: serializeMeasurementFields(garment.fields),
      })
      .eq('shop_id', shopId)
      .eq('booking_id', bookingId)
      .eq('id', garment.id)
      .select('id')
      .single()
    throwOnError(error)
    if (!data) throw new Error(`Measurements for ${garment.name} could not be updated.`)
  }
}

export async function updateCuttingSchedule(
  shopId: string,
  bookingId: string,
  scheduled: boolean,
  cuttingDate: string,
): Promise<void> {
  const rpcResult = await getSupabaseClient().rpc('update_cutting_schedule' as never, {
    p_shop_id: shopId,
    p_booking_id: bookingId,
    p_scheduled: scheduled,
    p_cutting_date: cuttingDate,
  } as never)

  if (!rpcResult.error) return
  if (!/could not find the function|function .* does not exist|schema cache/i.test(rpcResult.error.message)) {
    if (rpcResult.error.code === '42501') {
      throw new Error('Cutting schedule access was denied. Apply the database migration and verify this account has an active shop membership.')
    }
    throwOnError(rpcResult.error)
  }

  const bookingResult = await getSupabaseClient()
    .from('bookings')
    .update({ cutting_date: cuttingDate })
    .eq('shop_id', shopId)
    .eq('id', bookingId)
    .select('id')
    .single()
  throwOnError(bookingResult.error)

  const itemsResult = await getSupabaseClient()
    .from('booking_items')
    .update({ cutting_scheduled: scheduled })
    .eq('shop_id', shopId)
    .eq('booking_id', bookingId)
  if (itemsResult.error?.code === '42703') {
    throw new Error('The cutting schedule migration has not been applied. Ask the administrator to deploy it.')
  }
  throwOnError(itemsResult.error)
}

export async function updateCuttingStatus(
  shopId: string,
  bookingItemId: string,
  status: CuttingStatus,
): Promise<void> {
  const result = await getSupabaseClient()
    .from('booking_items')
    .update({ cutting_status: status })
    .eq('shop_id', shopId)
    .eq('id', bookingItemId)
    .select('id')
    .single()
  throwOnError(result.error)
  if (!result.data) throw new Error('Cutting update did not affect a record.')
}

export async function saveShopSettings(shopId: string, settings: ShopSettings): Promise<void> {
  const { error } = await getSupabaseClient().rpc('update_shop_settings', {
    p_shop_id: shopId,
    p_name: settings.shopName,
    p_contact: settings.contact || null,
    p_address: settings.address || null,
    p_default_delivery_days: settings.defaultDeliveryDays,
    p_default_cutting_days: settings.defaultCuttingDays,
    p_measurement_unit: settings.measurementUnit,
  })
  throwOnError(error)
}


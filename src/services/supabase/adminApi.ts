import type { Customer, MeasurementField, MeasurementVersion, Order, ShopSettings } from '../../types'

const API_BASE = '/functions/v1/admin-api'
let csrfToken: string | null = null

interface ApiErrorBody {
  message?: string
}

interface AdminUser {
  id: string
  username: string
  displayName: string | null
}

interface CustomerRecord {
  id: string
  first_name: string
  surname: string
  mobile: string
  address: string | null
}

interface CustomerInput {
  firstName: string
  surname: string
  mobile: string
  address: string
}

export interface BookingInput {
  customer: { firstName: string; surname: string; mobile: string; address: string }
  booking: {
    bookingDate: string
    deliveryDate: string
    advance: number
    paymentMethod: string
    garments: Array<{
      slug: string
      garmentTypeId?: string
      name: string
      customName: string
      quantity: number
      charge: number
      mode: 'Normal' | 'Sample'
      unit: 'Inches' | 'Centimeters'
      fields: MeasurementField[]
      fitting: string
      instructions: string
      buttonOption?: string
      measurementVersionId?: string
    }>
  }
}

type Relation<T> = T | T[] | null

interface RawMeasurement {
  id: string
  customer_id: string
  garment_name_snapshot: string
  measurement_mode: 'Normal' | 'Sample'
  unit: 'Inches' | 'Centimetres'
  created_at: string
  garments: Relation<{ slug: string }>
  measurement_values: Array<{ field_key: string; field_label: string; value: number | null }>
}

interface RawOrderGarment {
  id: string
  quantity: number
  unit_price: number
  custom_garment_name: string | null
  garments: Relation<{ slug: string; name: string }>
  garment_instructions: Relation<{ button_option: string | null; fitting: string; special_instructions: string | null }>
  cutting_tasks: Relation<{ status: 'Pending' | 'Completed' }>
  measurement_profiles: Relation<{
    id: string
    garment_name_snapshot: string
    measurement_mode: 'Normal' | 'Sample'
    unit: 'Inches' | 'Centimetres'
    measurement_values: Array<{ field_key: string; field_label: string; value: number | null }>
  }>
}

interface RawOrder {
  id: string
  customer_id: string
  slip_number: string
  booking_date: string
  delivery_date: string
  status: Order['status']
  order_garments: RawOrderGarment[]
  payments: Array<{ amount: number }>
}

interface AppDataResponse {
  customers: CustomerRecord[]
  orders: RawOrder[]
  measurements: RawMeasurement[]
  settings: {
    shop_name?: string
    contact?: string
    address?: string
    default_delivery_days?: number
    measurement_unit?: 'Inches' | 'Centimeters'
  }
}

const slugToTypeId: Record<string, string> = {
  kurta: 'kurta', saya: 'saya', trouser: 'trouser', pant: 'pant', shirt: 'shirt',
  'safari-suit': 'safari', 'pathani-suit': 'pathani', sherwani: 'sherwani',
  'coat-pant': 'coatpant', '2-piece-suit': '2piece', '3-piece-suit': '3piece',
  perhan: 'perhan', 'nehru-jacket': 'nehru', 'other-garments': 'other',
}

const typeIdToSlug = Object.fromEntries(Object.entries(slugToTypeId).map(([slug, typeId]) => [typeId, slug]))

function relation<T>(value: Relation<T>): T | null {
  return Array.isArray(value) ? value[0] ?? null : value
}

function mapFields(values: Array<{ field_key: string; field_label: string; value: number | null }> = []): MeasurementField[] {
  return values.map((field) => ({ key: field.field_key, label: field.field_label, value: field.value ?? '' }))
}

function mapMeasurements(records: RawMeasurement[]): MeasurementVersion[] {
  return records.map((record) => {
    const garment = relation(record.garments)
    return {
      id: record.id,
      customerId: record.customer_id,
      garmentTypeId: slugToTypeId[garment?.slug ?? ''] ?? 'other',
      garmentName: record.garment_name_snapshot,
      mode: record.measurement_mode,
      unit: record.unit === 'Centimetres' ? 'Centimeters' : 'Inches',
      fields: mapFields(record.measurement_values),
      createdAt: record.created_at.slice(0, 10),
    }
  })
}

function mapOrders(records: RawOrder[]): Order[] {
  return records.map((record) => {
    const garments = record.order_garments.map((line) => {
      const garment = relation(line.garments)
      const instructions = relation(line.garment_instructions)
      const cutting = relation(line.cutting_tasks)
      const measurements = relation(line.measurement_profiles)
      const typeId = slugToTypeId[garment?.slug ?? ''] ?? 'other'
      return {
        id: line.id,
        garmentTypeId: typeId,
        name: line.custom_garment_name || measurements?.garment_name_snapshot || garment?.name || 'Garment',
        quantity: line.quantity,
        charge: Number(line.unit_price),
        mode: measurements?.measurement_mode ?? 'Normal',
        unit: measurements?.unit === 'Centimetres' ? 'Centimeters' as const : 'Inches' as const,
        fields: mapFields(measurements?.measurement_values),
        fitting: (instructions?.fitting ?? 'Medium Fit') as 'Slim Fit' | 'Medium Fit' | 'Loose Fit',
        instructions: instructions?.special_instructions ?? '',
        ...(instructions?.button_option ? { buttonOption: instructions.button_option as 'Normal Button' | 'Fancy Button' | 'Clip Button' } : {}),
        cuttingStatus: cutting?.status ?? 'Pending',
        measurementVersionId: measurements?.id ?? '',
      }
    })
    const total = garments.reduce((sum, garment) => sum + garment.quantity * garment.charge, 0)
    const advance = record.payments.reduce((sum, payment) => sum + Number(payment.amount), 0)
    return {
      id: record.id,
      slipNumber: record.slip_number,
      customerId: record.customer_id,
      bookingDate: record.booking_date,
      deliveryDate: record.delivery_date,
      status: record.status,
      garments,
      payment: {
        total,
        advance,
        balance: Math.max(0, total - advance),
        status: advance >= total && total > 0 ? 'Paid' : advance > 0 ? 'Partial' : 'Pending',
      },
    }
  })
}

function getPublishableKey() {
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
  if (!key) throw new Error('VITE_SUPABASE_PUBLISHABLE_KEY is not configured.')
  return key
}

async function readError(response: Response) {
  const body: unknown = await response.json().catch(() => null)
  const message = body && typeof body === 'object' && 'message' in body
    ? (body as ApiErrorBody).message
    : undefined
  return new Error(message || `Supabase request failed (${response.status}).`)
}

async function request<T>(
  path: string,
  options: { method?: 'GET' | 'POST' | 'PATCH'; body?: unknown; csrf?: boolean } = {},
): Promise<T> {
  const headers = new Headers({ apikey: getPublishableKey() })
  if (options.body !== undefined) headers.set('Content-Type', 'application/json')
  if (options.csrf && csrfToken) headers.set('x-csrf-token', csrfToken)

  const response = await fetch(`${API_BASE}/${path}`, {
    method: options.method ?? 'GET',
    credentials: 'include',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  })

  if (!response.ok) throw await readError(response)
  if (response.status === 204) return undefined as T
  return await response.json() as T
}

function mapCustomer(record: CustomerRecord): Customer {
  return {
    id: record.id,
    firstName: record.first_name,
    surname: record.surname,
    mobile: record.mobile,
    ...(record.address ? { address: record.address } : {}),
  }
}

export async function getAdminSession() {
  const result = await request<{ admin: AdminUser | null; csrfToken: string | null }>('session')
  csrfToken = result.csrfToken
  return result.admin
}

export async function signIn(username: string, password: string) {
  const result = await request<{ admin: AdminUser; csrfToken: string }>('login', {
    method: 'POST',
    body: { username, password },
  })
  csrfToken = result.csrfToken
  return result.admin
}

export async function signOut() {
  await request<void>('logout', { method: 'POST', body: {}, csrf: true })
  csrfToken = null
}

export async function listCustomers(): Promise<Customer[]> {
  const result = await request<{ customers: CustomerRecord[] }>('customers')
  return result.customers.map(mapCustomer)
}

export async function getCustomer(customerId: string): Promise<Customer> {
  const result = await request<{ customer: CustomerRecord }>(`customers/${encodeURIComponent(customerId)}`)
  return mapCustomer(result.customer)
}

export async function createCustomer(input: CustomerInput): Promise<Customer> {
  const result = await request<{ customer: CustomerRecord }>('customers', {
    method: 'POST',
    body: input,
    csrf: true,
  })
  return mapCustomer(result.customer)
}

export async function updateCustomer(customerId: string, input: CustomerInput): Promise<Customer> {
  const result = await request<{ customer: CustomerRecord }>(`customers/${encodeURIComponent(customerId)}`, {
    method: 'PATCH',
    body: input,
    csrf: true,
  })
  return mapCustomer(result.customer)
}

export async function getAppData() {
  const result = await request<AppDataResponse>('app-data')
  return {
    customers: result.customers.map(mapCustomer),
    orders: mapOrders(result.orders),
    measurementVersions: mapMeasurements(result.measurements),
    settings: {
      shopName: result.settings.shop_name ?? 'M.M Stitching',
      contact: result.settings.contact ?? '',
      address: result.settings.address ?? '',
      defaultDeliveryDays: result.settings.default_delivery_days ?? 15,
      measurementUnit: result.settings.measurement_unit ?? 'Inches',
    } satisfies ShopSettings,
  }
}

export async function createBooking(input: BookingInput) {
  return request<{ booking: { customerId: string; orderId: string; slipNumber: string } }>('bookings', {
    method: 'POST',
    body: input,
    csrf: true,
  })
}

export async function saveMeasurementVersion(input: {
  customer: { firstName: string; surname: string; mobile: string; address: string }
  version: BookingInput['booking']['garments'][number]
}) {
  const slug = input.version.slug || typeIdToSlug[input.version.garmentTypeId ?? ''] || 'other-garments'
  return request<{ measurementVersion: { customerId: string; measurementVersionId: string } }>('measurements', {
    method: 'POST',
    body: { ...input, version: { ...input.version, slug } },
    csrf: true,
  })
}

export async function updateOrder(orderId: string, patch: { status?: Order['status']; deliveryDate?: string }) {
  return request<{ order: { id: string; status: Order['status']; delivery_date: string } }>(`orders/${encodeURIComponent(orderId)}`, {
    method: 'PATCH', body: patch, csrf: true,
  })
}

export async function updateCuttingTask(orderGarmentId: string, completed: boolean) {
  return request<{ cuttingTask: { id: string; status: 'Pending' | 'Completed' } }>(`cutting/${encodeURIComponent(orderGarmentId)}`, {
    method: 'PATCH', body: { completed }, csrf: true,
  })
}

export async function saveShopSettings(settings: ShopSettings) {
  const result = await request<{ settings: AppDataResponse['settings'] }>('settings', {
    method: 'PATCH', body: settings, csrf: true,
  })
  return {
    shopName: result.settings.shop_name ?? settings.shopName,
    contact: result.settings.contact ?? settings.contact,
    address: result.settings.address ?? settings.address,
    defaultDeliveryDays: result.settings.default_delivery_days ?? settings.defaultDeliveryDays,
    measurementUnit: result.settings.measurement_unit ?? settings.measurementUnit,
  } satisfies ShopSettings
}

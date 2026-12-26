import { createContext, useContext, type Dispatch, type SetStateAction } from 'react'
import type { Customer, MeasurementVersion, Order, OrderGarment, ShopSettings } from '../types'
import type { BookingInput, CustomerUpdate, MeasurementCustomerInput, SharedMeasurementBookInput, ShopRole } from '../services/businessData'

export interface AppContextValue {
  customers: Customer[]
  orders: Order[]
  measurementVersions: MeasurementVersion[]
  settings: ShopSettings
  setSettings: Dispatch<SetStateAction<ShopSettings>>
  shopId: string | null
  shopRole: ShopRole | null
  loading: boolean
  error: string | null
  refreshVersion: number
  reload: () => Promise<void>
  saveBooking: (input: BookingInput) => Promise<string>
  saveMeasurements: (customer: MeasurementCustomerInput, garments: OrderGarment[], sharedMeasurements?: SharedMeasurementBookInput) => Promise<string[]>
  updateCustomer: (customerId: string, changes: CustomerUpdate) => Promise<void>
  recordPayment: (invoiceId: string, amount: number, method: string, reference: string, idempotencyKey: string) => Promise<void>
  updateOrder: (orderId: string, changes: Partial<Pick<Order, 'status' | 'deliveryDate' | 'trialDate' | 'cuttingDate'>>) => Promise<void>
  updateOrderMeasurements: (orderId: string, garments: OrderGarment[]) => Promise<void>
  updateCuttingStatus: (orderId: string, garmentId: string, status: OrderGarment['cuttingStatus']) => Promise<void>
  updateCuttingSchedule: (orderId: string, scheduled: boolean, cuttingDate: string) => Promise<void>
  saveShopSettings: (settings: ShopSettings) => Promise<void>
}

export const defaultSettings: ShopSettings = {
  shopName: '',
  contact: '',
  address: '',
  defaultDeliveryDays: 15,
  defaultCuttingDays: 3,
  measurementUnit: 'Inches',
}

export const AppContext = createContext<AppContextValue | null>(null)

export function useApp() {
  const context = useContext(AppContext)
  if (!context) throw new Error('useApp must be used inside AppProvider')
  return context
}

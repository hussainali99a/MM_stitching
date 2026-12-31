import { createContext, useContext } from 'react'
import type { Customer, Order, OrderGarment, OrderStatus, ShopSettings } from '../types'
import type { BookingInput, CustomerUpdate, ShopRole } from '../services/businessData'

export interface AppContextValue {
  customers: Customer[]
  orders: Order[]
  settings: ShopSettings
  shopId: string | null
  shopRole: ShopRole | null
  loading: boolean
  error: string | null
  refreshVersion: number
  reload: () => Promise<void>
  saveBooking: (input: BookingInput) => Promise<string>
  updateCustomer: (customerId: string, changes: CustomerUpdate) => Promise<void>
  updateBookingStatus: (bookingId: string, status: OrderStatus) => Promise<void>
  updateBookingGarments: (bookingId: string, garments: OrderGarment[]) => Promise<void>
}

export const defaultSettings: ShopSettings = {
  shopName: '', contact: '', address: '', defaultDeliveryDays: 15, measurementUnit: 'Inches',
}

export const AppContext = createContext<AppContextValue | null>(null)

export function useApp() {
  const context = useContext(AppContext)
  if (!context) throw new Error('useApp must be used inside AppProvider')
  return context
}

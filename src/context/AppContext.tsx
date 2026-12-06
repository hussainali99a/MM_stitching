import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import type { Customer, Order, ShopSettings, MeasurementVersion } from '../types'
import { addDays, kolkataToday } from '../utils/dates'

const today = kolkataToday()

const initialCustomers: Customer[] = [
  { id: 'c1', firstName: 'Rahul', surname: 'Sharma', mobile: '9876543210', address: 'Camp, Pune' },
  { id: 'c2', firstName: 'Aamir', surname: 'Khan', mobile: '9822012345', address: 'Shivaji Nagar' },
  { id: 'c3', firstName: 'Vikas', surname: 'Patil', mobile: '9765432108', address: 'Deccan' },
]

const initialOrders: Order[] = [
  {
    id: 'o1', slipNumber: 'MM-1001', customerId: 'c1', bookingDate: addDays(today, -12),
    deliveryDate: today, cuttingDate: addDays(today, -3), status: 'In Progress',
    garments: [{ id: 'g1', garmentTypeId: 'kurta', name: 'Kurta', quantity: 2, charge: 650, mode: 'Normal', unit: 'Inches',
      fields: [{ key: 'Length', label: 'Length', value: 42 }, { key: 'Chest', label: 'Chest', value: 38 }, { key: 'Shoulder', label: 'Shoulder', value: 18 }],
      fitting: 'Medium Fit', instructions: 'Mandarin collar, two pockets', cuttingStatus: 'Pending', measurementVersionId: 'm1' }],
    payment: { total: 1300, advance: 500, balance: 800, status: 'Partial' },
  },
  {
    id: 'o2', slipNumber: 'MM-1002', customerId: 'c2', bookingDate: addDays(today, -8),
    deliveryDate: addDays(today, 2), cuttingDate: addDays(today, -1), status: 'Pending',
    garments: [{ id: 'g2', garmentTypeId: 'pathani', name: 'Pathani Suit', quantity: 1, charge: 1400, mode: 'Normal', unit: 'Inches',
      fields: [{ key: 'Length', label: 'Length', value: 44 }, { key: 'Chest', label: 'Chest', value: 40 }],
      fitting: 'Loose Fit', instructions: 'Normal button, side pockets', buttonOption: 'Normal Button', cuttingStatus: 'Pending', measurementVersionId: 'm2' }],
    payment: { total: 1400, advance: 400, balance: 1000, status: 'Partial' },
  },
  {
    id: 'o3', slipNumber: 'MM-1003', customerId: 'c3', bookingDate: addDays(today, -20),
    deliveryDate: addDays(today, -5), cuttingDate: addDays(today, -8), status: 'Ready',
    garments: [{ id: 'g3', garmentTypeId: 'shirt', name: 'Shirt', quantity: 3, charge: 650, mode: 'Normal', unit: 'Inches',
      fields: [{ key: 'Length', label: 'Length', value: 30 }, { key: 'Chest', label: 'Chest', value: 39 }],
      fitting: 'Slim Fit', instructions: 'French cuff', cuttingStatus: 'Completed', measurementVersionId: 'm3' }],
    payment: { total: 1950, advance: 1950, balance: 0, status: 'Paid' },
  },
]

interface AppContextValue {
  customers: Customer[]
  setCustomers: React.Dispatch<React.SetStateAction<Customer[]>>
  orders: Order[]
  setOrders: React.Dispatch<React.SetStateAction<Order[]>>
  measurementVersions: MeasurementVersion[]
  setMeasurementVersions: React.Dispatch<React.SetStateAction<MeasurementVersion[]>>
  settings: ShopSettings
  setSettings: React.Dispatch<React.SetStateAction<ShopSettings>>
}

const AppContext = createContext<AppContextValue | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [customers, setCustomers] = useState(initialCustomers)
  const [orders, setOrders] = useState(initialOrders)
  const [measurementVersions, setMeasurementVersions] = useState<MeasurementVersion[]>([])
  const [settings, setSettings] = useState<ShopSettings>({
    shopName: 'M.M Stitching',
    contact: '+91 98765 43210',
    address: 'Main Market',
    defaultDeliveryDays: 15,
    defaultCuttingDays: 3,
    measurementUnit: 'Inches',
  })
  const value = useMemo(() => ({ customers, setCustomers, orders, setOrders, measurementVersions, setMeasurementVersions, settings, setSettings }),
    [customers, orders, measurementVersions, settings])
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const context = useContext(AppContext)
  if (!context) throw new Error('useApp must be used inside AppProvider')
  return context
}

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Customer, Order, ShopSettings, MeasurementVersion } from '../types'
import { getAppData } from '../services/supabase/adminApi'
import { useAuth } from './authState'

interface AppContextValue {
  customers: Customer[]
  setCustomers: React.Dispatch<React.SetStateAction<Customer[]>>
  orders: Order[]
  setOrders: React.Dispatch<React.SetStateAction<Order[]>>
  measurementVersions: MeasurementVersion[]
  setMeasurementVersions: React.Dispatch<React.SetStateAction<MeasurementVersion[]>>
  settings: ShopSettings
  setSettings: React.Dispatch<React.SetStateAction<ShopSettings>>
  dataLoading: boolean
  dataError: string
  refreshData: () => Promise<void>
}

const initialSettings: ShopSettings = {
  shopName: 'M.M Stitching',
  contact: '',
  address: '',
  defaultDeliveryDays: 15,
  measurementUnit: 'Inches',
}

const AppContext = createContext<AppContextValue | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const { admin, loading: authLoading } = useAuth()
  const [customers, setCustomers] = useState<Customer[]>([])
  const [orders, setOrders] = useState<Order[]>([])
  const [measurementVersions, setMeasurementVersions] = useState<MeasurementVersion[]>([])
  const [settings, setSettings] = useState<ShopSettings>(initialSettings)
  const [dataLoading, setDataLoading] = useState(false)
  const [dataError, setDataError] = useState('')

  const refreshData = useCallback(async () => {
    if (!admin) return
    setDataLoading(true)
    setDataError('')
    try {
      const data = await getAppData()
      setCustomers(data.customers)
      setOrders(data.orders)
      setMeasurementVersions(data.measurementVersions)
      setSettings(data.settings)
    } catch (reason) {
      setDataError(reason instanceof Error ? reason.message : 'Could not load data from Supabase.')
      throw reason
    } finally {
      setDataLoading(false)
    }
  }, [admin])

  useEffect(() => {
    if (authLoading) return
    if (!admin) {
      setCustomers([])
      setOrders([])
      setMeasurementVersions([])
      setSettings(initialSettings)
      setDataError('')
      return
    }
    void refreshData().catch(() => undefined)
  }, [admin, authLoading, refreshData])

  const value = useMemo(() => ({
    customers, setCustomers, orders, setOrders, measurementVersions,
    setMeasurementVersions, settings, setSettings, dataLoading, dataError, refreshData,
  }), [customers, orders, measurementVersions, settings, dataLoading, dataError, refreshData])
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const context = useContext(AppContext)
  if (!context) throw new Error('useApp must be used inside AppProvider')
  return context
}

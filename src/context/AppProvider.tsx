import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Customer, Order, OrderGarment, OrderStatus, ShopSettings } from '../types'
import { useAuth } from './authContext'
import { AppContext, defaultSettings } from './appContext'
import {
  bootstrapInitialAdmin,
  createBooking as createBookingRecord,
  getActiveMembership,
  loadBusinessData,
  updateCustomer as updateCustomerRecord,
  updateBookingStatus as updateBookingStatusRecord,
  updateBookingGarments as updateBookingGarmentsRecord,
  type BookingInput,
  type BusinessData,
  type CustomerUpdate,
  type ShopRole,
} from '../services/businessData'

interface LoadedBusinessData extends BusinessData { shopId: string }

async function loadForUser(userId: string): Promise<LoadedBusinessData | null> {
  let membership = await getActiveMembership(userId)
  if (!membership) {
    await bootstrapInitialAdmin()
    membership = await getActiveMembership(userId)
  }
  if (!membership) return null
  const data = await loadBusinessData(membership.shop_id, membership.role)
  return { ...data, shopId: membership.shop_id }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const [businessData, setBusinessData] = useState<LoadedBusinessData | null>(null)
  const [dataUserId, setDataUserId] = useState<string | null>(null)
  const [settings, setSettings] = useState<ShopSettings>(defaultSettings)
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [errorState, setErrorState] = useState<{ userId: string; message: string } | null>(null)
  const requestId = useRef(0)
  const activeData = user && dataUserId === userId ? businessData : null
  const loading = Boolean(user && dataUserId !== userId)
  const error = user && errorState?.userId === user.id ? errorState.message : null
  const customers: Customer[] = activeData?.customers ?? []
  const orders: Order[] = activeData?.orders ?? []
  const shopId = activeData?.shopId ?? null
  const shopRole: ShopRole | null = activeData?.role ?? null

  const reload = useCallback(async () => {
    if (!userId) return
    const currentRequest = ++requestId.current
    try {
      const data = await loadForUser(userId)
      if (currentRequest !== requestId.current) return
      setRefreshVersion(version => version + 1)
      setBusinessData(data)
      setSettings(data?.settings ?? defaultSettings)
      setDataUserId(userId)
      setErrorState(null)
    } catch (loadError) {
      if (currentRequest !== requestId.current) return
      setRefreshVersion(version => version + 1)
      setBusinessData(null)
      setSettings(defaultSettings)
      setDataUserId(userId)
      setErrorState({ userId, message: loadError instanceof Error ? loadError.message : 'Unable to load shop data.' })
    }
  }, [userId])

  useEffect(() => {
    void reload()
    return () => { requestId.current += 1 }
  }, [reload])

  const saveBooking = useCallback(async (input: BookingInput) => {
    if (!shopId) throw new Error('No active shop is available for this account.')
    const slipNumber = await createBookingRecord(shopId, input)
    await reload()
    return slipNumber
  }, [shopId, reload])

  const updateCustomer = useCallback(async (customerId: string, changes: CustomerUpdate) => {
    if (!shopId) throw new Error('No active shop is available for this account.')
    await updateCustomerRecord(shopId, customerId, changes)
    await reload()
  }, [shopId, reload])

  const updateBookingStatus = useCallback(async (bookingId: string, status: OrderStatus) => {
    if (!shopId) throw new Error('No active shop is available for this account.')
    await updateBookingStatusRecord(shopId, bookingId, status)
    await reload()
  }, [shopId, reload])

  const updateBookingGarments = useCallback(async (bookingId: string, garments: OrderGarment[]) => {
    if (!shopId) throw new Error('No active shop is available for this account.')
    await updateBookingGarmentsRecord(shopId, bookingId, garments)
    await reload()
  }, [shopId, reload])

  const value = useMemo(() => ({
    customers, orders, settings, shopId, shopRole, loading, error, refreshVersion,
    reload, saveBooking, updateCustomer, updateBookingStatus, updateBookingGarments,
  }), [customers, orders, settings, shopId, shopRole, loading, error, refreshVersion, reload, saveBooking, updateCustomer, updateBookingStatus, updateBookingGarments])

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

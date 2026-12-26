import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Customer, MeasurementVersion, Order, OrderGarment, ShopSettings } from '../types'

import { useAuth } from './authContext'
import { AppContext, defaultSettings } from './appContext'
import {
  bootstrapInitialAdmin,
  createBooking as createBookingRecord,
  getActiveMembership,
  loadBusinessData,
  recordPayment as recordPaymentRecord,
  saveMeasurementSet,
  saveShopSettings as saveShopSettingsRecord,
  updateBooking as updateBookingRecord,
  updateOrderMeasurements as updateOrderMeasurementsRecord,
  updateCustomer as updateCustomerRecord,
  updateCuttingSchedule as updateCuttingScheduleRecord,
  updateCuttingStatus as updateCuttingStatusRecord,
  type BookingInput,
  type BusinessData,
  type CustomerUpdate,
  type MeasurementCustomerInput,
  type SharedMeasurementBookInput,
  type ShopRole,
} from '../services/businessData'

interface LoadedBusinessData extends BusinessData {
  shopId: string
}

const emptyCustomers: Customer[] = []
const emptyOrders: Order[] = []
const emptyMeasurementVersions: MeasurementVersion[] = []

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
  const scope = userId
  const [businessData, setBusinessData] = useState<LoadedBusinessData | null>(null)
  const [dataUserId, setDataUserId] = useState<string | null>(null)
  const [settings, setSettings] = useState<ShopSettings>(defaultSettings)
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [errorState, setErrorState] = useState<{ userId: string; message: string } | null>(null)
  const requestId = useRef(0)
  const activeData = user && dataUserId === scope ? businessData : null
  const loading = Boolean(user && dataUserId !== scope)
  const error = user && errorState?.userId === user.id ? errorState.message : null
  const customers = activeData?.customers ?? emptyCustomers
  const orders = activeData?.orders ?? emptyOrders
  const measurementVersions = activeData?.measurementVersions ?? emptyMeasurementVersions
  const shopId = activeData?.shopId ?? null
  const shopRole: ShopRole | null = activeData?.role ?? null

  const reload = useCallback((): Promise<void> => {
    if (!userId) return Promise.resolve()
    const currentRequest = ++requestId.current
    return loadForUser(userId).then((data) => {
      if (currentRequest !== requestId.current) return
      setRefreshVersion(version => version + 1)
      if (!data) {
        setBusinessData(null)
        setSettings(defaultSettings)
        setDataUserId(scope)
        setErrorState(null)
        return
      }
      setBusinessData(data)
      setSettings(data.settings)
      setDataUserId(scope)
      setErrorState(null)
    }).catch((loadError: unknown) => {
      if (currentRequest !== requestId.current) return
      setRefreshVersion(version => version + 1)
      setBusinessData(null)
      setSettings(defaultSettings)
      setDataUserId(scope)
      setErrorState({
        userId,
        message: loadError instanceof Error ? loadError.message : 'Unable to load shop data.',
      })
    })
  }, [userId, scope])

  useEffect(() => {
    void reload()
    return () => {
      requestId.current += 1
    }
  }, [reload])

  const saveBooking = useCallback(async (input: BookingInput) => {
    if (!shopId) throw new Error('No active shop is available for this account.')
    const slipNumber = await createBookingRecord(shopId, input)
    await reload()
    return slipNumber
  }, [shopId, reload])

  const saveMeasurements = useCallback(async (
    customer: MeasurementCustomerInput,
    garments: OrderGarment[],
    sharedMeasurements?: SharedMeasurementBookInput,
  ): Promise<string[]> => {
    if (!shopId) throw new Error('No active shop is available for this account.')
    const versionIds = await saveMeasurementSet(shopId, customer, garments, sharedMeasurements)
    await reload()
    return versionIds
  }, [shopId, reload])

  const updateCustomer = useCallback(async (customerId: string, changes: CustomerUpdate) => {
    if (!shopId) throw new Error('No active shop is available for this account.')
    await updateCustomerRecord(shopId, customerId, changes)
    await reload()
  }, [shopId, reload])

  const recordPayment = useCallback(async (
    invoiceId: string,
    amount: number,
    method: string,
    reference: string,
    idempotencyKey: string,
  ) => {
    if (!shopId) throw new Error('No active shop is available for this account.')
    await recordPaymentRecord(shopId, invoiceId, amount, method, reference, idempotencyKey)
    await reload()
  }, [shopId, reload])

  const updateOrder = useCallback(async (
    orderId: string,
    changes: Partial<Pick<Order, 'status' | 'deliveryDate' | 'trialDate' | 'cuttingDate'>>,
  ) => {
    if (!shopId) throw new Error('No active shop is available for this account.')
    await updateBookingRecord(shopId, orderId, changes)
    setBusinessData(current => {
      if (!current || current.shopId !== shopId) return current

      return {
        ...current,
        orders: current.orders.map(order =>
          order.id === orderId
            ? { ...order, ...changes }
            : order
        ),
      }
    })
  }, [shopId])

  const updateOrderMeasurements = useCallback(async (orderId: string, garments: OrderGarment[]) => {
    if (!shopId) throw new Error('No active shop is available for this account.')
    await updateOrderMeasurementsRecord(shopId, orderId, garments)
    setBusinessData(current => {
      if (!current || current.shopId !== shopId) return current
      return {
        ...current,
        orders: current.orders.map(order => order.id === orderId ? { ...order, garments } : order),
      }
    })
  }, [shopId])

  const updateCuttingSchedule = useCallback(async (
    orderId: string,
    scheduled: boolean,
    cuttingDate: string,
  ) => {
    if (!shopId) throw new Error('No active shop is available for this account.')
    await updateCuttingScheduleRecord(shopId, orderId, scheduled, cuttingDate)
    setBusinessData(current => {
      if (!current || current.shopId !== shopId) return current
      return {
        ...current,
        orders: current.orders.map(order =>
          order.id === orderId
            ? {
                ...order,
                cuttingDate,
                garments: order.garments.map(garment => ({
                  ...garment,
                  cuttingScheduled: scheduled,
                })),
              }
            : order
        ),
      }
    })
  }, [shopId])

  const updateCuttingStatus = useCallback(async (
    orderId: string,
    garmentId: string,
    status: OrderGarment['cuttingStatus'],
  ) => {
    if (!shopId) throw new Error('No active shop is available for this account.')
    const order = orders.find((item) => item.id === orderId)
    if (!order?.garments.some((item) => item.id === garmentId)) {
      throw new Error('Cutting task was not found.')
    }
    await updateCuttingStatusRecord(shopId, garmentId, status)
    setBusinessData(current => {
      if (!current || current.shopId !== shopId) return current

      return {
        ...current,
        orders: current.orders.map(order =>
          order.id === orderId
            ? {
                ...order,
                garments: order.garments.map(garment =>
                  garment.id === garmentId
                    ? { ...garment, cuttingStatus: status }
                    : garment
                ),
              }
            : order
        ),
      }
    })
  }, [shopId, orders])

  const saveShopSettings = useCallback(async (nextSettings: ShopSettings) => {
    if (!shopId) throw new Error('No active shop is available for this account.')
    if (shopRole !== 'owner') throw new Error('Only the administrator can update shop settings.')
    await saveShopSettingsRecord(shopId, nextSettings)
    setSettings(nextSettings)
    setBusinessData((current) => current ? { ...current, settings: nextSettings } : current)
  }, [shopId, shopRole])

  const value = useMemo(() => ({
    customers,
    orders,
    measurementVersions,
    settings,
    setSettings,
    shopId,
    shopRole,
    loading,
    error,
    refreshVersion,
    reload,
    saveBooking,
    saveMeasurements,
    updateCustomer,
    recordPayment,
    updateOrder,
    updateOrderMeasurements,
    updateCuttingSchedule,
    updateCuttingStatus,
    saveShopSettings,
  }), [
    customers, orders, measurementVersions, settings, shopId, shopRole, loading, error,
    refreshVersion, reload,
    saveBooking, saveMeasurements, updateCustomer, recordPayment, updateOrder, updateOrderMeasurements, updateCuttingSchedule, updateCuttingStatus,
    saveShopSettings,
  ])

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

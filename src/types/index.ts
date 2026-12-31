export type OrderStatus = 'Pending' | 'In Progress' | 'Ready' | 'Delivered' | 'Cancelled'
export type MeasurementUnit = 'Inches' | 'Centimeters'

export interface Customer {
  id: string
  serialNumber: number
  firstName: string
  surname: string
  mobile: string
  oldSlipNumber?: string
}

export interface OrderGarment {
  id: string
  garmentTypeId: string
  name: string
  quantity: number
  instructions?: string
}

export interface Order {
  id: string
  slipNumber: string
  manualSlipNumber?: string
  customerId: string
  createdAt: string
  bookingDate: string
  deliveryDate: string
  status: OrderStatus
  garments: OrderGarment[]
  description?: string
}

export interface GarmentType {
  id: string
  name: string
}

export interface ShopSettings {
  shopName: string
  contact: string
  address: string
  defaultDeliveryDays: number
  measurementUnit: MeasurementUnit
}

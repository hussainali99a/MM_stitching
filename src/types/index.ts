export type OrderStatus = 'Pending' | 'In Progress' | 'Ready' | 'Delivered' | 'Cancelled'
export type Fitting = 'Slim Fit' | 'Medium Fit' | 'Loose Fit'
export type MeasurementMode = 'Normal' | 'Sample'
export type MeasurementUnit = 'Inches' | 'Centimeters'

export interface Customer {
  id: string
  firstName: string
  surname: string
  mobile: string
  address?: string
}

export interface MeasurementField {
  key: string
  label: string
  value: number | ''
}

export interface MeasurementVersion {
  id: string
  customerId: string
  garmentTypeId: string
  garmentName: string
  mode: MeasurementMode
  unit: MeasurementUnit
  fields: MeasurementField[]
  createdAt: string
}

export interface OrderGarment {
  id: string
  garmentTypeId: string
  name: string
  quantity: number
  charge: number
  mode: MeasurementMode
  unit: MeasurementUnit
  fields: MeasurementField[]
  fitting: Fitting
  instructions: string
  buttonOption?: 'Normal Button' | 'Fancy Button' | 'Clip Button'
  cuttingStatus: 'Pending' | 'Completed'
  measurementVersionId: string
}

export interface Payment {
  total: number
  advance: number
  balance: number
  status: 'Paid' | 'Partial' | 'Pending'
}

export interface Order {
  id: string
  slipNumber: string
  customerId: string
  bookingDate: string
  deliveryDate: string
  status: OrderStatus
  garments: OrderGarment[]
  payment: Payment
}

export interface GarmentType {
  id: string
  name: string
  fields: string[]
  charge: number
}

export interface ShopSettings {
  shopName: string
  contact: string
  address: string
  defaultDeliveryDays: number
  measurementUnit: MeasurementUnit
}

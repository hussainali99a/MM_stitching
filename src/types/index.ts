export type OrderStatus = 'Pending' | 'In Progress' | 'Ready' | 'Delivered' | 'Cancelled'
export type CuttingStatus = 'Pending' | 'Completed'
export type Fitting = 'Slim Fit' | 'Medium Fit' | 'Loose Fit'
export type MeasurementMode = 'Normal' | 'Sample'
export type MeasurementUnit = 'Inches' | 'Centimeters'

export interface Customer {
  id: string
  serialNumber: number
  firstName: string
  surname: string
  mobile: string
  oldSlipNumber?: string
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
  versionNumber: number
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
  makkhi: boolean
  cuff?: boolean
  woolMakkhi?: boolean
  makkhiCharge?: number
  embroideryCharge?: number
  cuffCharge?: number
  additionalCharge?: number
  embroidery: boolean
  customizationNotes: string
  cuttingStatus: CuttingStatus
  cuttingScheduled: boolean
  measurementVersionId: string
}

export interface PaymentRecord {
  id: string
  amount: number
  method: string
  reference: string
  receivedAt: string
}

export interface Payment {
  total: number
  discount: number
  advance: number
  balance: number
  status: 'Paid' | 'Partial' | 'Pending'
  history: PaymentRecord[]
}

export interface Order {
  id: string
  invoiceId: string
  slipNumber: string
  manualSlipNumber?: string
  billBookNumber: string
  customerId: string
  createdAt: string
  bookingDate: string
  deliveryDate: string
  trialDate: string | null
  cuttingDate: string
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

export interface CuttingTask {
  id: string
  orderId: string
  garmentId: string
  customerId: string
  customerName: string
  mobile: string
  slipNumber: string
  garmentName: string
  deliveryDate: string
  cuttingDate: string
  status: CuttingStatus
}

export interface ShopSettings {
  shopName: string
  contact: string
  address: string
  defaultDeliveryDays: number
  defaultCuttingDays: number
  measurementUnit: MeasurementUnit
}

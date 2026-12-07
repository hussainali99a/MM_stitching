export type OrderStatus =
  | 'Pending'
  | 'In Progress'
  | 'Ready'
  | 'Delivered'
  | 'Cancelled'

export type CuttingStatus = 'Pending' | 'Completed'
export type Fitting = 'Slim Fit' | 'Medium Fit' | 'Loose Fit'
export type MeasurementMode = 'Normal' | 'Sample'
export type MeasurementUnit = 'Inches' | 'Centimetres'
export type PaymentMethod =
  | 'Cash'
  | 'UPI'
  | 'Card'
  | 'Bank Transfer'
  | 'Other'

export interface GarmentRecord {
  id: string
  slug: string
  name: string
  defaultStitchingPrice: number
  illustrationPath: string | null
  isActive: boolean
  sortOrder: number
  priceIsPlaceholder: boolean
}

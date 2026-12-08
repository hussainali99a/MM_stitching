import { addDays, kolkataToday } from '../utils/dates.js'

const today = kolkataToday()

export const demoCustomers = [
  { id: 'c1', firstName: 'Arjun', surname: 'Mehta', mobile: '9876543210', address: 'Civil Lines, Jaipur' },
  { id: 'c2', firstName: 'Rahul', surname: 'Sharma', mobile: '9829012345', address: 'Vaishali Nagar, Jaipur' },
  { id: 'c3', firstName: 'Mohammed', surname: 'Khan', mobile: '9414012345', address: 'Johari Bazaar, Jaipur' },
]

export const demoOrders = [
  {
    id: 'o1', slipNumber: 'MMS-1028', customerId: 'c1', bookingDate: addDays(today, -4), deliveryDate: today,
    status: 'Ready',
    garments: [{ id: 'g1', garmentTypeId: 'sherwani', name: 'Sherwani', quantity: 1, charge: 2200, mode: 'Normal', unit: 'Inches', fields: [{ key: 'Length', label: 'Length', value: 44 }, { key: 'Chest', label: 'Chest', value: 39 }], fitting: 'Medium Fit', instructions: 'Back opening and hand cuffs.', cuttingStatus: 'Completed' }],
    payment: { total: 2200, advance: 1000, balance: 1200, status: 'Partial' },
  },
  {
    id: 'o2', slipNumber: 'MMS-1029', customerId: 'c2', bookingDate: addDays(today, -6), deliveryDate: addDays(today, 2),
    status: 'In Progress',
    garments: [{ id: 'g2', garmentTypeId: '3piece', name: '3 Piece Suit', quantity: 1, charge: 3300, mode: 'Normal', unit: 'Inches', fields: [{ key: 'Chest', label: 'Chest', value: 40 }], fitting: 'Slim Fit', instructions: 'Peak lapel, two buttons.', cuttingStatus: 'Pending' }],
    payment: { total: 3300, advance: 3300, balance: 0, status: 'Paid' },
  },
  {
    id: 'o3', slipNumber: 'MMS-1025', customerId: 'c3', bookingDate: addDays(today, -10), deliveryDate: addDays(today, -2),
    status: 'In Progress',
    garments: [{ id: 'g3', garmentTypeId: 'kurta', name: 'Kurta', quantity: 2, charge: 650, mode: 'Normal', unit: 'Inches', fields: [{ key: 'Length', label: 'Length', value: 43 }, { key: 'Chest', label: 'Chest', value: 38 }], fitting: 'Loose Fit', instructions: 'Side pockets.', cuttingStatus: 'Pending' }],
    payment: { total: 1300, advance: 500, balance: 800, status: 'Partial' },
  },
]

export const demoMeasurementVersions = [
  { id: 'm1', customerId: 'c1', garmentTypeId: 'kurta', garmentName: 'Kurta', mode: 'Normal', unit: 'Inches', createdAt: addDays(today, -30), fields: [{ key: 'Length', label: 'Length', value: 43 }, { key: 'Chest', label: 'Chest', value: 39 }] },
]

export const demoSettings = {
  shopName: 'M.M Stitching',
  contact: '+91 98765 43210',
  address: 'Jaipur, Rajasthan',
  defaultDeliveryDays: 15,
  measurementUnit: 'Inches',
}

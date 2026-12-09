import type { GarmentType } from '../types'

export const GARMENTS: GarmentType[] = [
  { id: 'kurta', name: 'Kurta', fields: ['Length', 'Chest', 'Stomach', 'Daman', 'Shoulder', 'Sleeve Length', 'Sleeve Monde', 'Cuff', 'Neck'], charge: 650 },
  { id: 'kali-kurta', name: 'Kali Kurta', fields: ['Length', 'Chest', 'Stomach', 'Daman', 'Shoulder', 'Sleeve Length', 'Cuff', 'Neck'], charge: 650 },
  { id: 'saya', name: 'Saya', fields: ['Length', 'Chest', 'Shoulder', 'Sleeves', 'Neck', 'Hip'], charge: 650 },
  { id: 'trouser', name: 'Trouser', fields: ['Length', 'Waist', 'Hip', 'Thigh', 'Knee', 'Bottom'], charge: 600 },
  { id: 'nada-pajama', name: 'Nada Pajama', fields: ['Length', 'Waist', 'Hip', 'Thigh', 'Bottom'], charge: 600 },
  { id: 'elastic-trouser', name: 'Elastic Trouser', fields: ['Length', 'Waist', 'Hip', 'Thigh', 'Knee', 'Bottom'], charge: 600 },
  { id: 'pant', name: 'Pant', fields: ['Length', 'Waist', 'Hip', 'Thigh', 'Knee', 'Bottom'], charge: 600 },
  { id: 'shirt', name: 'Shirt', fields: ['Length', 'Chest', 'Stomach', 'Shoulder', 'Sleeves', 'Neck', 'Cuff'], charge: 650 },
  { id: 'safari', name: 'Safari Suit', fields: ['Length', 'Chest', 'Stomach', 'Shoulder', 'Sleeves', 'Neck', 'Hip'], charge: 1500 },
  { id: 'pathani', name: 'Pathani Suit', fields: ['Length', 'Chest', 'Stomach', 'Shoulder', 'Sleeves', 'Neck', 'Hip', 'Bottom'], charge: 1400 },
  { id: 'sherwani', name: 'Sherwani', fields: ['Length', 'Chest', 'Stomach', 'Shoulder', 'Sleeves', 'Neck', 'Hip'], charge: 2200 },
  { id: 'coatpant', name: 'Coat Pant', fields: ['Coat Length', 'Chest', 'Shoulder', 'Sleeves', 'Waist', 'Trouser Length', 'Hip'], charge: 2800 },
  { id: '2piece', name: '2 Piece Suit', fields: ['Coat Length', 'Chest', 'Shoulder', 'Sleeves', 'Waist', 'Trouser Length', 'Hip'], charge: 2600 },
  { id: '3piece', name: '3 Piece Suit', fields: ['Coat Length', 'Chest', 'Shoulder', 'Sleeves', 'Waist', 'Trouser Length', 'Hip', 'Vest Length'], charge: 3300 },
  { id: 'jodhpuri', name: 'Jodhpuri', fields: ['Jacket Length', 'Chest', 'Stomach', 'Shoulder', 'Sleeves', 'Neck', 'Waist', 'Hip'], charge: 2800 },
  { id: 'perhan', name: 'Perhan', fields: ['Length', 'Chest', 'Shoulder', 'Sleeves', 'Hip'], charge: 900 },
  { id: 'nehru', name: 'Nehru Jacket', fields: ['Length', 'Chest', 'Stomach', 'Shoulder', 'Neck', 'Hip'], charge: 1200 },
  { id: 'other', name: 'Other Garments', fields: ['Length', 'Chest', 'Shoulder', 'Sleeves', 'Neck', 'Hip'], charge: 500 },
]

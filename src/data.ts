/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Transaction, Budget, Bill, WishlistItem, SavingsGoal, InventoryItem, Decision } from './types';

export const INITIAL_TRANSACTIONS: Transaction[] = [
  {
    id: 'tx-1',
    date: '2026-05-25',
    type: 'income',
    category: 'Gaji',
    amount: 6500000,
    description: 'Pemasukan Gaji Bulanan'
  },
  {
    id: 'tx-2',
    date: '2026-05-26',
    type: 'expense',
    category: 'Makanan',
    amount: 45000,
    description: 'Sarapan Nasi Kebuli'
  },
  {
    id: 'tx-3',
    date: '2026-05-26',
    type: 'expense',
    category: 'Transportasi',
    amount: 15000,
    description: 'Gojek ke Stasiun'
  },
  {
    id: 'tx-4',
    date: '2026-05-27',
    type: 'expense',
    category: 'Tagihan',
    amount: 350000,
    description: 'Tagihan Listrik PLN'
  },
  {
    id: 'tx-5',
    date: '2026-05-28',
    type: 'expense',
    category: 'Hiburan',
    amount: 120000,
    description: 'Nonton Bioskop + Popcorn'
  },
  {
    id: 'tx-6',
    date: '2026-05-28',
    type: 'income',
    category: 'Sampingan',
    amount: 750000,
    description: 'Freelance Jasa Desain Logo'
  },
  {
    id: 'tx-7',
    date: '2026-05-29',
    type: 'expense',
    category: 'Makanan',
    amount: 35000,
    description: 'Makan siang Ayam Geprek'
  }
];

export const INITIAL_BUDGETS: Budget[] = [
  { id: 'bg-1', category: 'Makanan', limit: 1500000, spent: 480000, type: 'needs' },
  { id: 'bg-2', category: 'Transportasi', limit: 800000, spent: 310000, type: 'needs' },
  { id: 'bg-3', category: 'Hiburan', limit: 500000, spent: 220000, type: 'wants' },
  { id: 'bg-4', category: 'Tagihan', limit: 1200000, spent: 350000, type: 'needs' },
  { id: 'bg-5', category: 'Lainnya', limit: 600000, spent: 85000, type: 'wants' }
];

export const INITIAL_BILLS: Bill[] = [
  {
    id: 'bill-1',
    name: 'Internet Indihome',
    amount: 385000,
    dueDate: '2026-06-05',
    category: 'Tagihan',
    status: 'Belum Lunas'
  },
  {
    id: 'bill-2',
    name: 'Netflix Premium',
    amount: 186000,
    dueDate: '2026-06-10',
    category: 'Tagihan',
    status: 'Belum Lunas'
  },
  {
    id: 'bill-3',
    name: 'BPJS Kesehatan',
    amount: 150000,
    dueDate: '2026-06-15',
    category: 'Tagihan',
    status: 'Belum Lunas'
  }
];

export const INITIAL_WISHLIST: WishlistItem[] = [
  {
    id: 'wl-1',
    name: 'Headset Wireless Sony',
    cost: 1500000,
    priority: 'Sedang',
    category: 'Elektronik',
    status: 'Direncanakan',
    notes: 'Butuh untuk ganti headset lama yang mic-nya rusak.'
  },
  {
    id: 'wl-2',
    name: 'Sepatu Running Specs',
    cost: 550000,
    priority: 'Tinggi',
    category: 'Olahraga',
    status: 'Direncanakan',
    notes: 'Sepatu lama solnya sudah mulai habis.'
  },
  {
    id: 'wl-3',
    name: 'Meja Kerja Adjustable',
    cost: 2400000,
    priority: 'Rendah',
    category: 'Furniture',
    status: 'Direncanakan',
    notes: 'Biar bisa kerja sambil berdiri biar sehat.'
  }
];

export const INITIAL_SAVINGS_GOALS: SavingsGoal[] = [
  {
    id: 'sg-1',
    name: 'Dana Darurat (3 Bulan)',
    targetAmount: 15000000,
    currentAmount: 6200000,
    targetDate: '2026-12-31',
    deadline: '2026-12-31',
    priority: 'Tinggi',
    notes: 'Dana cadangan penting jika terjadi pemutusan kerja atau darurat medis.',
    history: [
      { id: 'h-1', date: '2026-05-10', amount: 5000000, type: 'deposit' },
      { id: 'h-2', date: '2026-05-25', amount: 1200000, type: 'deposit' }
    ],
    createdAt: '2026-05-01T00:00:00Z',
    updatedAt: '2026-05-25T00:00:00Z',
    status: 'Active'
  },
  {
    id: 'sg-2',
    name: 'Liburan Akhir Tahun',
    targetAmount: 5000000,
    currentAmount: 1800000,
    targetDate: '2026-11-30',
    deadline: '2026-11-30',
    priority: 'Sedang',
    notes: 'Rencana liburan bersama keluarga ke Bali.',
    history: [
      { id: 'h-3', date: '2026-05-12', amount: 1000000, type: 'deposit' },
      { id: 'h-4', date: '2026-05-20', amount: 800000, type: 'deposit' }
    ],
    createdAt: '2026-05-01T00:00:00Z',
    updatedAt: '2026-05-20T00:00:00Z',
    status: 'Active'
  }
];

export const INITIAL_INVENTORY: InventoryItem[] = [
  { id: 'inv-1', name: 'Beras Pandan Wangi', quantity: 5, unit: 'kg', status: 'Cukup' },
  { id: 'inv-2', name: 'Telur Ayam', quantity: 6, unit: 'butir', status: 'Hampir Habis' },
  { id: 'inv-3', name: 'Minyak Goreng', quantity: 2, unit: 'liter', status: 'Cukup', expiryDate: '2027-01-15' },
  { id: 'inv-4', name: 'Susu UHT Cokelat', quantity: 0, unit: 'kotak', status: 'Habis' },
  { id: 'inv-5', name: 'Mie Instan', quantity: 12, unit: 'bungkus', status: 'Banyak' }
];

export const INITIAL_DECISIONS: Decision[] = [
  {
    id: 'dec-1',
    date: '2026-05-28 14:30',
    itemName: 'Kopi Kenangan Mantan',
    cost: 22000,
    decisionResult: 'Aman Dibeli',
    aiRecommendation: 'Sangat aman dibeli karena pengeluaran Makanan harian Anda masih jauh di bawah batas rata-rata Rp80.000. Nikmati harimu!'
  },
  {
    id: 'dec-2',
    date: '2026-05-29 09:15',
    itemName: 'Keyboard Mechanical 1.2 Juta',
    cost: 1200000,
    decisionResult: 'Sebaiknya Ditunda',
    aiRecommendation: 'Sebaiknya ditunda hingga gajian bulan depan (10 hari lagi). Jika dibeli sekarang, budget harian Anda akan merosot tajam dari Rp75.000 menjadi hanya Rp22.000, yang membahayakan kelancaran pembayaran tagihan BPJS & Internet Wifi mendatang.'
  }
];

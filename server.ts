/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import path from 'path';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';

// Clean imports of our structure
import { Transaction, Budget, Bill, WishlistItem, SavingsGoal, InventoryItem, Decision, ChatMessage, KosItem, BahanMakanan, Recipe, TelegramConnection } from './src/types';
import {
  INITIAL_TRANSACTIONS,
  INITIAL_BUDGETS,
  INITIAL_BILLS,
  INITIAL_WISHLIST,
  INITIAL_SAVINGS_GOALS,
  INITIAL_INVENTORY,
  INITIAL_DECISIONS
} from './src/data';

dotenv.config();

// Ensure Gemini Client is initialized safely
const apiKey = process.env.GEMINI_API_KEY;
let aiClient: GoogleGenAI | null = null;

if (apiKey) {
  aiClient = new GoogleGenAI({
    apiKey: apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });
} else {
  console.warn("WARNING: GEMINI_API_KEY is not defined. AI functionality will fallback to simulated rule-based NLP.");
}

const app = express();
app.use(express.json());

const PORT = 3000;

// IN-MEMORY DATABASE STATE
let transactions: Transaction[] = [...INITIAL_TRANSACTIONS];
let budgets: Budget[] = [...INITIAL_BUDGETS];
let bills: Bill[] = [...INITIAL_BILLS];
let wishlist: WishlistItem[] = [...INITIAL_WISHLIST];
let savingsGoals: SavingsGoal[] = [...INITIAL_SAVINGS_GOALS];
let savingMovements: SavingMovement[] = INITIAL_SAVINGS_GOALS.flatMap(g => 
    g.history.map(h => ({
        id: h.id,
        savingGoalId: g.id,
        type: h.type,
        amount: h.amount,
        date: h.date,
        note: '',
        source: 'manual',
        createdAt: new Date().toISOString()
    }))
);
let inventory: InventoryItem[] = [...INITIAL_INVENTORY];
let decisions: Decision[] = [...INITIAL_DECISIONS];
let deletedTransactionsStack: Transaction[] = [];

// —— KOSANKU IN-MEMORY STORAGE ——
let kosItems: KosItem[] = [
  {
    id: 'ki-1',
    name: 'Rice Cooker Cosmos',
    category: 'Alat Masak',
    quantity: 1,
    condition: 'Baik',
    location: 'Area Dapur',
    purchaseDate: '2026-05-01',
    source: 'web',
    notes: 'Sering dipakai masak nasi & mie instan'
  },
  {
    id: 'ki-2',
    name: 'Dispenser Miyako Stand',
    category: 'Alat Masak',
    quantity: 1,
    condition: 'Baik',
    location: 'Dekat Pintu',
    purchaseDate: '2026-04-12',
    source: 'web',
    notes: 'Fungsi air panas dingin aman lancar'
  },
  {
    id: 'ki-3',
    name: 'Kipas Angin Cosmos',
    category: 'Elektronik',
    quantity: 1,
    condition: 'Perlu Diganti',
    location: 'Dekat Kasur',
    purchaseDate: '2025-08-10',
    source: 'web',
    notes: 'Baling-baling putar agak lambat berderit'
  },
  {
    id: 'ki-4',
    name: 'Deterjen Bubuk Rinso',
    category: 'Kebersihan',
    quantity: 1,
    condition: 'Habis',
    location: 'Loker Kamar Mandi',
    purchaseDate: '2026-05-20',
    source: 'web',
    notes: 'Stok habis, segera beli pas dwi-mingguan'
  }
];

let bahanMakanan: BahanMakanan[] = [
  {
    id: 'bm-1',
    name: 'Indomie Goreng Aceh',
    category: 'Makanan Instan',
    quantity: 6,
    unit: 'pcs',
    storageType: 'Lemari/Rak',
    dateAdded: '2026-05-25',
    expiryDate: '2026-06-25',
    expirySource: 'Otomatis',
    status: 'Aman',
    source: 'web',
    notes: 'Stok darurat akhir bulan'
  },
  {
    id: 'bm-2',
    name: 'Telur Ayam Negeri',
    category: 'Protein',
    quantity: 10,
    unit: 'butir',
    storageType: 'Kulkas',
    dateAdded: '2026-05-29',
    expiryDate: '2026-06-12',
    expirySource: 'Otomatis',
    status: 'Aman',
    source: 'web',
    notes: 'Stok protein gizi utama anak kos'
  },
  {
    id: 'bm-3',
    name: 'Sayur Sawi Hijau',
    category: 'Sayur',
    quantity: 1,
    unit: 'ikat',
    storageType: 'Suhu Ruang',
    dateAdded: '2026-05-30',
    expiryDate: '2026-06-02', // 3 days expiry for room temp sayur
    expirySource: 'Otomatis',
    status: 'Segera Dipakai',
    source: 'web',
    notes: 'Sawi hijau segar, segera dimasak mie'
  },
  {
    id: 'bm-4',
    name: 'Roti Tawar Kupas Sari',
    category: 'Karbohidrat',
    quantity: 2,
    unit: 'pcs',
    storageType: 'Suhu Ruang',
    dateAdded: '2026-05-29',
    expiryDate: '2026-06-01', // Expiring tomorrow (today is May 31) -> Segera Dipakai
    expirySource: 'Manual',
    status: 'Segera Dipakai',
    source: 'web',
    notes: 'Sisa roti sarapan pagi'
  }
];

let recipes: Recipe[] = [];

function isIngredientAvailable(item: BahanMakanan): boolean {
  if (!item) return false;
  if (item.quantity <= 0) return false;
  if (item.status === 'Habis' || item.status === 'Kedaluwarsa') return false;

  const today = new Date().toISOString().split('T')[0];
  if (item.expiryDate && item.expiryDate < today) {
    return false;
  }
  return true;
}

const defaultRecipesPool: Recipe[] = [
  {
    id: 'rec-fb-1',
    createdAt: new Date().toISOString(),
    title: 'Nasi Goreng Telur Sederhana ala Anak Kos',
    description: 'Nasi goreng praktis menggunakan sisa bumbu dapur dan telur ayam segar dari stok kulkas Anda.',
    cookingMode: 'Kompor Portable',
    portion: '1 Porsi',
    cookingTime: '15 Menit',
    difficulty: 'Mudah',
    ingredientsUsed: ['Telur Ayam Negeri', 'Nasi'],
    spicesUsed: ['Bawang Putih', 'Bawang Merah', 'Kecap Manis', 'Garam'],
    excludedIngredients: [],
    whySuitable: 'Resep ini memanfaatkan nasi porsi biasa dan telur ayam aktif dari persediaan saku kamar kos Anda.',
    toolsNeeded: ['Teflon', 'Spatula', 'Kompor Portable'],
    optionalIngredients: ['Sosis', 'Bakso', 'Daun Bawang'],
    preparationSteps: [
      'Kupas dan cincang halus 1 siung bawang putih dan 2 siung bawang merah.',
      'Kocok 1 butir Telur Ayam Negeri di dalam mangkuk kecil bersama sejumput garam.',
      'Siapkan 1 piring nasi dingin beserta alat teflon dan spatula di dekat kompor.',
      'Pastikan telur bersih dari kotoran luar sebelum dipecahkan.'
    ],
    cookingSteps: [
      'Panaskan 1 sendok makan minyak goreng di atas teflon menggunakan api kecil selama 30 detik.',
      'Masukkan bawang putih dan bawang merah cincang, tumis selama 1-2 menit hingga harum dan berwarna kekuningan. Pastikan tidak gosong.',
      'Geser bumbu ke pinggir teflon, tuang telur kocok lalu orak-arik hingga setengah matang selama 1 menit.',
      'Masukkan nasi putih, lalu besarkan api menjadi api sedang. Aduk rata nasi dengan telur dan bawang selama 2 menit.',
      'Tambahkan 1 sendok makan kecap manis, garam, and penyedap secukupnya. Aduk rata selama 2 menit hingga bumbu meresap seutuhnya.',
      'Koreksi rasa nasi goreng, jika sudah pas sesuai lidah langsung matikan api kompor.',
      'Pindahkan nasi goreng telur hangat ke atas piring saji, santap selagi hangat.'
    ],
    timeBreakdown: {
      preparation: '5 menit',
      cooking: '10 menit',
      total: '15 menit'
    },
    difficultyExplanation: 'Mudah: Cocok untuk pemula, hanya memerlukan teknik penumisan bawang dasar dan orak-arik telur.',
    substitutions: [
      'Nasi dingin bisa menggunakan nasi hangat yang dikipasi terlebih dahulu.',
      'Telur dapat diganti potongan tahu atau sate bakso curah.'
    ],
    mistakesToAvoid: [
      'Jangan gunakan api terlalu besar di awal agar bawang putih cincang tidak pahit dan hitam.',
      'Hindari menggunakan nasi yang terlalu lembek agar tekstur nasi goreng tidak menggumpal.'
    ],
    kosTips: 'Gunakan nasi dingin/kemarin agar tekstur nasi goreng lebih kesat, gembur, dan bumbu merata meresap sempurna.',
    stockDeductionEstimate: [
      { name: 'Telur Ayam Negeri', quantity: 1, unit: 'butir' },
      { name: 'Nasi', quantity: 1, unit: 'piring' }
    ],
    nutritionEstimate: {
      calories: '380 kcal',
      protein: '11g',
      carbs: '48g',
      fat: '14g',
      fiber: '1g',
      sodium: '420mg',
      note: 'Estimasi gizi bersifat perkiraan berdasarkan bahan yang dimasukkan, bukan pengganti saran ahli gizi.'
    },
    source: 'web',
    saved: false
  },
  {
    id: 'rec-fb-2',
    createdAt: new Date().toISOString(),
    title: 'Indomie Sawi Telur Nyemek',
    description: 'Mi instan kuah tebal gurih dikombinasikan dengan telur rebus setengah matang dan sawi segar.',
    cookingMode: 'Kompor Portable',
    portion: '1 Porsi',
    cookingTime: '10 Menit',
    difficulty: 'Sangat Mudah',
    ingredientsUsed: ['Indomie Goreng Aceh', 'Telur Ayam Negeri', 'Sayur Sawi Hijau'],
    spicesUsed: ['Bumbu bawaan mi', 'Cabe rawit iris jika suka'],
    excludedIngredients: [],
    whySuitable: 'Resep super hemat menggunakan mi favorit anak kos dan sisa sawi hijau di kulkas Anda.',
    toolsNeeded: ['Panci Kecil', 'Garpu', 'Kompor Portable'],
    optionalIngredients: ['Irisan sosis', 'Taburan bawang goreng', 'Bakso'],
    preparationSteps: [
      'Cuci bersih sayur sawi hijau di air mengalir, lalu potong-potong berukuran 3 cm.',
      'Siapkan panci kecil berisi 400ml air bersih di atas kompor.',
      'Buka kemasan Indomie Goreng Aceh dan persiapkan bumbunya langsung di dalam piring saji.'
    ],
    cookingSteps: [
      'Rebus air di dalam panci menggunakan api sedang hingga mendidih penuh (sekitar 3 menit).',
      'Masukkan sayur sawi hijau yang sudah dipotong bersama mi instan. Masak selama 2-3 menit.',
      'Pecahkan 1 butir Telur Ayam Negeri langsung ke tengah kuah rebusan mi, biarkan matang meresap selama 2 menit.',
      'Kecilkan api kompor ke api paling kecil, aduk perlahan agar kuah mengental menyatu dengan rebusan telur hangat.',
      'Matikan api kompor portable setelah tingkat kematangan mi dirasa kenyal dan pas.',
      'Tuangkan mi instan, sayur sawi, telur, beserta sedikit sisa air rebusannya ke piring yang sudah diberi bumbu, aduk rata lalu hidangkan.'
    ],
    timeBreakdown: {
      preparation: '3 menit',
      cooking: '7 menit',
      total: '10 menit'
    },
    difficultyExplanation: 'Super mudah: Sangat aman bagi pemula total, hanya merebus bahan di panci air mendidih.',
    substitutions: [
      'Indomie Goreng Aceh bisa diganti rasa mi goreng lain atau mi kuah kuah pedas.',
      'Telur Ayam bisa diganti dengan bakso ikan atau sosis potongan.'
    ],
    mistakesToAvoid: [
      'Jangan merebus mi terlalu lama agar teksturnya tidak terlalu lembek dan melar.',
      'Jika telur berbau kurang segar saat dipecahkan, segera ganti dengan stok telur lainnya.'
    ],
    kosTips: 'Aduk perlahan bagian kuning telur mendekati akhir rebusan untuk menciptakan kuah nyemek yang super kental dan creamy.',
    stockDeductionEstimate: [
      { name: 'Indomie Goreng Aceh', quantity: 1, unit: 'bungkus' },
      { name: 'Telur Ayam Negeri', quantity: 1, unit: 'butir' },
      { name: 'Sayur Sawi Hijau', quantity: 0.5, unit: 'ikat' }
    ],
    nutritionEstimate: {
      calories: '490 kcal',
      protein: '14g',
      carbs: '58g',
      fat: '19g',
      fiber: '2.5g',
      sodium: '890mg',
      note: 'Estimasi gizi bersifat perkiraan berdasarkan bahan yang dimasukkan, bukan pengganti saran ahli gizi.'
    },
    source: 'web',
    saved: false
  },
  {
    id: 'rec-fb-3',
    createdAt: new Date().toISOString(),
    title: 'Sayur Sop Wortel & Sosis Hangat',
    description: 'Sop sederhana berkuah kaldu bening dengan isian potongan wortel sosis yang segar berenergi.',
    cookingMode: 'Kompor Portable',
    portion: '2 Porsi',
    cookingTime: '20 Menit',
    difficulty: 'Mudah',
    ingredientsUsed: ['Sayur Wortel Segar', 'Sosis', 'Telur Ayam Negeri'],
    spicesUsed: ['Bawang putih geprek', 'Garam', 'Penyedap rasa', 'Merica bubuk'],
    excludedIngredients: [],
    whySuitable: 'Sop sayur hangat tinggi vitamin A dan kaldu yang meningkatkan nafsu makan saat cuaca dingin.',
    toolsNeeded: ['Panci Sedang', 'Pisau', 'Talenan', 'Kompor Portable'],
    optionalIngredients: ['Daun bawang', 'Bawang goreng', 'Kentang'],
    preparationSteps: [
      'Kupas kulit luar sayur wortel segar, cuci bersih lalu potong bulat tipis setebal 0.5 cm.',
      'Potong iris menyerong sosis menjadi potongan kecil-kecil.',
      'Geprek hancur 2 siung bawang putih segar.',
      'Siapkan panci sedang berisi 500ml air di atas kompor portable.'
    ],
    cookingSteps: [
      'Panaskan air di dalam panci di atas api sedang hingga mendidih sempurna (sekitar 4 menit).',
      'Masukkan geprekan bawang putih kering ke dalam kuah sop agar kaldu harum mewangi.',
      'Masukkan potongan sayur wortel segar, masak selama 5 menit hingga agak empuk.',
      'Masukkan sosis potongan serta beri garam, merica bubuk, dan kaldu bubuk secukupnya.',
      'Aduk rata lalu rebus sop selama 5-7 menit dengan api kecil agar rasa bumbu menyatu gurih.',
      'Jika wortel sudah empuk dan matang merata, segera padamkan api kompor.',
      'Sajikan sop sosis wortel hangat di mangkuk saji, taburi bawang goreng di atasnya jika ada.'
    ],
    timeBreakdown: {
      preparation: '5 menit',
      cooking: '15 menit',
      total: '20'
    },
    difficultyExplanation: 'Mudah: Cocok untuk pemula, selt teknik merebus sayuran keras (wortel) dan sayuran matang.',
    substitutions: [
      'Sosis bisa diganti potongan kornet sapi kuah atau bakso aci.',
      'Sayur Wortel bisa diganti labu siam atau daun kubis.'
    ],
    mistakesToAvoid: [
      'Jangan merebus wortel terlalu sebentar agar tidak keras dan langu saat digigit.',
      'Pastikan sosis yang dipakai masih dalam kondisi kemasan tersegel rapat.'
    ],
    kosTips: 'Geprek bawang putih agak layu sebelum digeprek hancur untuk mengeluarkan bumbu aroma belerang gurih khas sayur sop.',
    stockDeductionEstimate: [
      { name: 'Sayur Wortel Segar', quantity: 1, unit: 'buah' },
      { name: 'Sosis', quantity: 2, unit: 'pcs' },
      { name: 'Telur Ayam Negeri', quantity: 1, unit: 'butir' }
    ],
    nutritionEstimate: {
      calories: '280 kcal',
      protein: '9g',
      carbs: '30g',
      fat: '11g',
      fiber: '3g',
      sodium: '520mg',
      note: 'Estimasi gizi bersifat perkiraan berdasarkan bahan yang dimasukkan, bukan pengganti saran ahli gizi.'
    },
    source: 'web',
    saved: false
  }
];

let lastTelegramRecipes: Record<string, Recipe[]> = {};

let telegramConnections: TelegramConnection[] = [
  {
    id: 'tc-dummy',
    userProfileId: 'anak-kos-1',
    chatId: '88219401',
    username: 'ziddan_mahardika',
    connectedAt: '2026-05-29T10:00:00Z',
    status: 'connected'
  }
];
let pendingTelegramPairingCode: string = "KOS-48291";

interface TelegramSimulatedMessage {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  timestamp: string;
}

let telegramSimMessages: TelegramSimulatedMessage[] = [
  {
    id: 'ts-init',
    sender: 'bot',
    text: '🤖 *Halo! Saya Asisten Telegram Bot AturAja!*\n\nSaya di sini untuk membantu Anda mencatat pengeluaran, pemasukan, mengonfirmasi belanja, menambah stok dapur serta inventaris kos langsung via Telegram.\n\n⚠️ *STATUS:* Akun Anda saat ini belum dikaitkan. Silakan kaitkan dengan mengirimkan perintah pairing berikut ke obrolan ini:\n\nFormat:\n`/connect KOS-48291`',
    timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
  }
];

let chats: ChatMessage[] = [
  {
    id: 'ch-init',
    sender: 'ai',
    text: 'Halo! Saya Asisten AI AturAja. Saya bisa membantu mencatat transaksi keuangan secara instan lewat obrolan WhatsApp ini, serta mengevaluasi apakah Anda aman membeli sebuah barang berdasarkan saldo, tabungan, dan tagihan Anda saat ini.\n\nTagline kita: "Catat. Atur. Putuskan."\n\nMau cek apa hari ini?',
    timestamp: '11:45'
  }
];

let pendingDecision: any = null;

let pendingAction: {
  type: 'purchase_evaluation' | 'transaction_confirmation' | 'savings_withdrawal' | 'emergency_fund_withdrawal' | 'delete_transaction';
  data: any;
} | null = null;

// Clean parsing helper for Indonesian currency styles (e.g. 500rb, 500.000, 1.5jt)
function parseIndoAmount(str: string): number | null {
  const cleaned = str.replace(/rp|rupiah/gi, '').trim();
  const normalized = cleaned.replace(/,/g, '.').replace(/\.(?=\d{3}(?!\d))/g, '');
  const match = normalized.match(/(\d+(?:\.\d+)?)\s*(ribu|rb|jt|juta|k)?/i);
  if (match) {
    let val = parseFloat(match[1]);
    const suffix = (match[2] || '').toLowerCase();
    if (suffix === 'ribu' || suffix === 'rb' || suffix === 'k') {
      if (val < 1000) val = val * 1000;
    } else if (suffix === 'juta' || suffix === 'jt') {
      if (val < 1000) val = val * 1000000;
      else if (val < 1000000) val = (val / 1000) * 1000000; // if 50000 jt ? unlikely
    }
    return Math.round(val);
  }
  return null;
}

// UTILITY CALCULATION FOR STATE
function calculateStatus(): FinancialSummary {
  const totalIncome = transactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalExpense = transactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalSavingDeposits = savingMovements
    .filter(m => m.type === 'deposit')
    .reduce((sum, m) => sum + m.amount, 0);
    
  const totalSavingWithdrawals = savingMovements
    .filter(m => m.type === 'withdraw')
    .reduce((sum, m) => sum + m.amount, 0);

  const totalSavings = savingsGoals.reduce((sum, g) => sum + g.currentAmount, 0);

  const saldoSaku = totalIncome - totalExpense - totalSavingDeposits + totalSavingWithdrawals;

  const totalAssets = saldoSaku + totalSavings;

  const daysToNextSalary = 12;

  const unpaidBillsSum = bills
    .filter((b) => b.status === 'Belum Lunas')
    .reduce((sum, b) => sum + b.amount, 0);

  const safetyBuffer = 500000;
  const rawBudget = (saldoSaku - unpaidBillsSum - safetyBuffer);
  const dailyBudget = rawBudget > 0 ? Math.round(rawBudget / daysToNextSalary) : 0;
  
  const todayExpense = transactions
    .filter(t => t.date === new Date().toISOString().split('T')[0] && t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  return {
    totalIncome,
    totalExpense,
    saldoSaku,
    totalSavings,
    totalAssets,
    dailyBudget,
    todayExpense,
    todayRemainingBudget: dailyBudget - todayExpense
  };
}

// REST ENDPOINTS FOR RESOURCE STATE MANAGEMENT
app.get('/api/data', (req, res) => {
  const status = calculateStatus();
  res.json({
    transactions,
    budgets,
    bills,
    wishlist,
    savingsGoals,
    inventory,
    decisions,
    chats,
    summary: status,
    kosItems,
    bahanMakanan,
    recipes,
    telegramConnections,
    pendingTelegramPairingCode
  });
});

app.post('/api/reset', (req, res) => {
  transactions = [...INITIAL_TRANSACTIONS];
  budgets = [...INITIAL_BUDGETS];
  bills = [...INITIAL_BILLS];
  wishlist = [...INITIAL_WISHLIST];
  savingsGoals = [...INITIAL_SAVINGS_GOALS];
  inventory = [...INITIAL_INVENTORY];
  decisions = [...INITIAL_DECISIONS];
  pendingDecision = null;
  chats = [
    {
      id: 'ch-init',
      sender: 'ai',
      text: 'Halo! Saya Asisten AI AturAja. Saya bisa membantu mencatat transaksi keuangan secara instan lewat obrolan Telegram ini, serta mengevaluasi apakah Anda aman membeli sebuah barang berdasarkan saldo, tabungan, dan tagihan Anda saat ini. Mulai kelola kos dan dapur Anda sekarang!\n\nTagline kita: "Catat. Atur. Putuskan."',
      timestamp: '11:45'
    }
  ];
  
  // Reset Kosanku state
  kosItems = [
    {
      id: 'ki-1',
      name: 'Rice Cooker Cosmos',
      category: 'Alat Masak',
      quantity: 1,
      condition: 'Baik',
      location: 'Area Dapur',
      purchaseDate: '2026-05-01',
      source: 'web',
      notes: 'Sering dipakai masak nasi & mie instan'
    },
    {
      id: 'ki-2',
      name: 'Dispenser Miyako Stand',
      category: 'Alat Masak',
      quantity: 1,
      condition: 'Baik',
      location: 'Dekat Pintu',
      purchaseDate: '2026-04-12',
      source: 'web',
      notes: 'Fungsi air panas dingin aman lancar'
    },
    {
      id: 'ki-3',
      name: 'Kipas Angin Cosmos',
      category: 'Elektronik',
      quantity: 1,
      condition: 'Perlu Diganti',
      location: 'Dekat Kasur',
      purchaseDate: '2025-08-10',
      source: 'web',
      notes: 'Baling-baling putar agak lambat berderit'
    },
    {
      id: 'ki-4',
      name: 'Deterjen Bubuk Rinso',
      category: 'Kebersihan',
      quantity: 1,
      condition: 'Habis',
      location: 'Loker Kamar Mandi',
      purchaseDate: '2026-05-20',
      source: 'web',
      notes: 'Stok habis, segera beli pas dwi-mingguan'
    }
  ];

  bahanMakanan = [
    {
      id: 'bm-1',
      name: 'Indomie Goreng Aceh',
      category: 'Makanan Instan',
      quantity: 6,
      unit: 'pcs',
      storageType: 'Lemari/Rak',
      dateAdded: '2026-05-25',
      expiryDate: '2026-06-25',
      expirySource: 'Otomatis',
      status: 'Aman',
      source: 'web',
      notes: 'Stok darurat akhir bulan'
    },
    {
      id: 'bm-2',
      name: 'Telur Ayam Negeri',
      category: 'Protein',
      quantity: 10,
      unit: 'butir',
      storageType: 'Kulkas',
      dateAdded: '2026-05-29',
      expiryDate: '2026-06-12',
      expirySource: 'Otomatis',
      status: 'Aman',
      source: 'web',
      notes: 'Stok protein gizi utama anak kos'
    },
    {
      id: 'bm-3',
      name: 'Sayur Sawi Hijau',
      category: 'Sayur',
      quantity: 1,
      unit: 'ikat',
      storageType: 'Suhu Ruang',
      dateAdded: '2026-05-30',
      expiryDate: '2026-06-02',
      expirySource: 'Otomatis',
      status: 'Segera Dipakai',
      source: 'web',
      notes: 'Sawi hijau segar, segera dimasak mie'
    },
    {
      id: 'bm-4',
      name: 'Roti Tawar Kupas Sari',
      category: 'Karbohidrat',
      quantity: 2,
      unit: 'pcs',
      storageType: 'Suhu Ruang',
      dateAdded: '2026-05-29',
      expiryDate: '2026-06-01',
      expirySource: 'Manual',
      status: 'Segera Dipakai',
      source: 'web',
      notes: 'Sisa roti sarapan pagi'
    }
  ];

  recipes = [];
  telegramConnections = [
    {
      id: 'tc-dummy',
      userProfileId: 'anak-kos-1',
      chatId: '88219401',
      username: 'ziddan_mahardika',
      connectedAt: '2026-05-29T10:00:00Z',
      status: 'connected'
    }
  ];
  pendingTelegramPairingCode = "KOS-48291";

  res.json({ success: true, message: 'Database reset successfully' });
});

// Create Transaction Manually
app.post('/api/transactions', (req, res) => {
  const { type, category, amount, description, date } = req.body;
  if (!type || !category || !amount || !description) {
    return res.status(400).json({ error: 'Missing mandatory fields' });
  }

  const newTx: Transaction = {
    id: `tx-m-${Date.now()}`,
    date: date || new Date().toISOString().split('T')[0],
    type,
    category,
    amount: Number(amount),
    description
  };

  transactions.unshift(newTx);

  // Recalculate and update appropriate Budget spent
  if (type === 'expense') {
    const budget = budgets.find((b) => b.category.toLowerCase() === category.toLowerCase());
    if (budget) {
      budget.spent += Number(amount);
    }
  }

  res.json({ success: true, transaction: newTx });
});

// Delete Transaction
app.delete('/api/transactions/:id', (req, res) => {
  const { id } = req.params;
  const index = transactions.findIndex((t) => t.id === id);
  if (index === -1) {
    return res.status(404).json({ error: 'Transaction not found' });
  }

  const removedTx = transactions[index];
  transactions.splice(index, 1);
  deletedTransactionsStack.push(removedTx);

  // Re-adjust budget spent if it's an expense
  if (removedTx.type === 'expense') {
    const budget = budgets.find((b) => b.category.toLowerCase() === removedTx.category.toLowerCase());
    if (budget) {
      budget.spent = Math.max(0, budget.spent - removedTx.amount);
    }
  }

  res.json({ success: true, message: 'Transaction deleted', transaction: removedTx });
});

// Edit / Update Transaction (e.g. Category correction or value change)
app.put('/api/transactions/:id', (req, res) => {
  const { id } = req.params;
  const { category, amount, description, type, date } = req.body;
  
  const tx = transactions.find((t) => t.id === id);
  if (!tx) {
    return res.status(404).json({ error: 'Transaction not found' });
  }

  // Restore old budget
  if (tx.type === 'expense') {
    const oldBudget = budgets.find((b) => b.category.toLowerCase() === tx.category.toLowerCase());
    if (oldBudget) {
      oldBudget.spent = Math.max(0, oldBudget.spent - tx.amount);
    }
  }

  // Update properties
  if (category) tx.category = category;
  if (amount !== undefined) tx.amount = Number(amount);
  if (description !== undefined) tx.description = description;
  if (type) tx.type = type;
  if (date) tx.date = date;

  // Track new budget
  if (tx.type === 'expense') {
    const newBudget = budgets.find((b) => b.category.toLowerCase() === tx.category.toLowerCase());
    if (newBudget) {
      newBudget.spent += tx.amount;
    }
  }

  res.json({ success: true, transaction: tx });
});

// Undo Transaction Deletion
app.post('/api/transactions/undo', (req, res) => {
  const lastDeleted = deletedTransactionsStack.pop();
  if (!lastDeleted) {
    return res.status(400).json({ error: 'No transaction to undo' });
  }

  transactions.unshift(lastDeleted);

  if (lastDeleted.type === 'expense') {
    const budget = budgets.find((b) => b.category.toLowerCase() === lastDeleted.category.toLowerCase());
    if (budget) {
      budget.spent += lastDeleted.amount;
    }
  }

  res.json({ success: true, transaction: lastDeleted, message: 'Transaction deletion undone successfully' });
});

// Toggle Bill Payment Status
app.post('/api/bills/toggle', (req, res) => {
  const { id } = req.body;
  const bill = bills.find((b) => b.id === id);
  if (!bill) return res.status(404).json({ error: 'Bill not found' });

  const oldStatus = bill.status;
  bill.status = oldStatus === 'Lunas' ? 'Belum Lunas' : 'Lunas';

  // If set to Paid (Lunas), let's register an automatic expense transaction!
  if (bill.status === 'Lunas') {
    const newTx: Transaction = {
      id: `tx-bill-${Date.now()}`,
      date: new Date().toISOString().split('T')[0],
      type: 'expense',
      category: bill.category,
      amount: bill.amount,
      description: `Bayar Tagihan: ${bill.name}`
    };
    transactions.unshift(newTx);

    // Update budget spent inside Tagihan
    const budget = budgets.find((b) => b.category === 'Tagihan');
    if (budget) {
      budget.spent += bill.amount;
    }
  }

  res.json({ success: true, bill });
});

// Toggle Wishlist Buy Action
app.post('/api/wishlist/buy', (req, res) => {
  const { id } = req.body;
  const wlItem = wishlist.find((w) => w.id === id);
  if (!wlItem) return res.status(404).json({ error: 'Wishlist item not found' });

  wlItem.status = 'Dibeli';

  // Create automatic expense transaction
  const newTx: Transaction = {
    id: `tx-wl-${Date.now()}`,
    date: new Date().toISOString().split('T')[0],
    type: 'expense',
    category: wlItem.category || 'Lainnya',
    amount: wlItem.cost,
    description: `Beli Wishlist: ${wlItem.name}`
  };
  transactions.unshift(newTx);

  // Update Budget spent for the category or "Lainnya"
  const cat = wlItem.category || 'Lainnya';
  const budget = budgets.find((b) => b.category.toLowerCase() === cat.toLowerCase());
  if (budget) {
    budget.spent += wlItem.cost;
  }

  res.json({ success: true, item: wlItem });
});

// Manual Wishlist Item addition
app.post('/api/wishlist', (req, res) => {
  const { name, cost, priority, category, notes } = req.body;
  if (!name || !cost) return res.status(400).json({ error: 'Name and cost are required' });

  const newItem: WishlistItem = {
    id: `wl-m-${Date.now()}`,
    name,
    cost: Number(cost),
    priority: priority || 'Sedang',
    category: category || 'Lainnya',
    status: 'Direncanakan',
    notes
  };

  wishlist.push(newItem);
  res.json({ success: true, item: newItem });
});

// Update Wishlist Item
app.put('/api/wishlist/:id', (req, res) => {
  const { id } = req.params;
  const { name, cost, priority, category, notes, status } = req.body;
  const item = wishlist.find((w) => w.id === id);
  if (!item) return res.status(404).json({ error: 'Wishlist item not found' });

  if (name !== undefined) item.name = name;
  if (cost !== undefined) item.cost = Number(cost);
  if (priority !== undefined) item.priority = priority;
  if (category !== undefined) item.category = category;
  if (notes !== undefined) item.notes = notes;
  if (status !== undefined) item.status = status;

  res.json({ success: true, item });
});

// Delete Wishlist Item
app.delete('/api/wishlist/:id', (req, res) => {
  const { id } = req.params;
  const idx = wishlist.findIndex((w) => w.id === id);
  if (idx === -1) return res.status(404).json({ error: 'Wishlist item not found' });

  wishlist.splice(idx, 1);
  res.json({ success: true });
});

// Update budget limit
app.put('/api/budgets/:id', (req, res) => {
  const { id } = req.params;
  const { limit, category, type } = req.body;
  const budget = budgets.find((b) => b.id === id);
  if (!budget) return res.status(404).json({ error: 'Budget category not found' });

  if (limit !== undefined) budget.limit = Number(limit);
  if (category !== undefined) {
      // update all associated transactions
      const oldName = budget.category.toLowerCase();
      transactions.forEach(t => {
          if (t.category.toLowerCase() === oldName) {
              t.category = category;
          }
      });
      budget.category = category;
  }
  if (type !== undefined) budget.type = type;
  
  res.json({ success: true, budget });
});

// Create new budget category
app.post('/api/budgets', (req, res) => {
  const { category, limit, type } = req.body;
  
  if (!category || limit === undefined) {
      return res.status(400).json({ error: 'Missing required fields' });
  }
  
  // check if already exists
  if (budgets.some(b => b.category.toLowerCase() === category.toLowerCase())) {
     return res.status(400).json({ error: 'Category already exists' });
  }

  const newBudget: Budget = {
      id: `budget-${Date.now()}`,
      category,
      limit: Number(limit),
      spent: 0,
      type: type || 'needs'
  };
  budgets.push(newBudget);
  res.json({ success: true, budget: newBudget });
});

// Delete budget category
app.delete('/api/budgets/:id', (req, res) => {
    const { id } = req.params;
    const idx = budgets.findIndex(b => b.id === id);
    if (idx === -1) return res.status(404).json({ error: 'Budget not found' });
    
    const deleted = budgets[idx];
    
    // Move all tx to "Lainnya"
    transactions.forEach(t => {
       if (t.category.toLowerCase() === deleted.category.toLowerCase()) {
           t.category = 'Lainnya';
           // Add to target budget if exists
           const target = budgets.find(b => b.category === 'Lainnya');
           if (target && t.type === 'expense') {
               target.spent += t.amount;
           }
       } 
    });

    budgets.splice(idx, 1);
    
    // Ensure 'Lainnya' exists if we moved txs
    if (!budgets.some(b => b.category === 'Lainnya')) {
        budgets.push({
            id: `budget-lainnya-${Date.now()}`,
            category: 'Lainnya',
            limit: 0,
            spent: 0,
            type: 'needs'
        });
    }

    res.json({ success: true });
});

// Update Inventory quantity
app.post('/api/inventory/update', (req, res) => {
  const { id, quantity } = req.body;
  const item = inventory.find((i) => i.id === id);
  if (!item) return res.status(404).json({ error: 'Item not found' });

  item.quantity = Number(quantity);

  // Auto set status based on quantity
  if (item.quantity === 0) {
    item.status = 'Habis';
  } else if (item.quantity <= 2) {
    item.status = 'Hampir Habis';
  } else if (item.quantity <= 5) {
    item.status = 'Cukup';
  } else {
    item.status = 'Banyak';
  }

  res.json({ success: true, item });
});

// Create Saving Goal contribution
app.post('/api/savings/contribute', (req, res) => {
  const { id, amount } = req.body;
  const goal = savingsGoals.find((g) => g.id === id);
  if (!goal) return res.status(404).json({ error: 'Goal not found' });

  const numericAmount = Number(amount);
  goal.currentAmount += numericAmount;

  if (!goal.history) goal.history = [];
  goal.history.push({
    id: `sh-${Date.now()}`,
    date: new Date().toISOString().split('T')[0],
    amount: numericAmount,
    type: 'deposit'
  });

  // Create corresponding transaction
  const newTx: Transaction = {
    id: `tx-sg-${Date.now()}`,
    date: new Date().toISOString().split('T')[0],
    type: 'expense',
    category: 'Tabungan',
    amount: numericAmount,
    description: `Menabung untuk: ${goal.name}`
  };
  transactions.unshift(newTx);

  res.json({ success: true, goal });
});

// Create new savings goal
app.post('/api/savings/goals', (req, res) => {
  const { name, targetAmount, deadline, priority, notes } = req.body;
  if (!name || !targetAmount || !deadline) {
    return res.status(400).json({ error: 'Required fields missing: name, targetAmount, deadline' });
  }

  const newGoal: SavingsGoal = {
    id: `sg-${Date.now()}`,
    name,
    targetAmount: Number(targetAmount),
    currentAmount: 0,
    deadline,
    priority: priority || 'Sedang',
    notes: notes || '',
    history: [],
    status: 'Active'
  };

  savingsGoals.push(newGoal);
  res.json({ success: true, goal: newGoal });
});

// Edit existing savings goal
app.put('/api/savings/goals/:id', (req, res) => {
  const { id } = req.params;
  const { name, targetAmount, deadline, priority, notes, status } = req.body;
  const goal = savingsGoals.find((g) => g.id === id);
  if (!goal) return res.status(404).json({ error: 'Goal not found' });

  if (name !== undefined) goal.name = name;
  if (targetAmount !== undefined) goal.targetAmount = Number(targetAmount);
  if (deadline !== undefined) goal.deadline = deadline;
  if (priority !== undefined) goal.priority = priority;
  if (notes !== undefined) goal.notes = notes;
  if (status !== undefined) goal.status = status;

  res.json({ success: true, goal });
});

// Delete or Archive savings goal
app.delete('/api/savings/goals/:id', (req, res) => {
  const { id } = req.params;
  const index = savingsGoals.findIndex((g) => g.id === id);
  if (index === -1) return res.status(404).json({ error: 'Goal not found' });

  const goal = savingsGoals[index];
  if (goal.status === 'Active') {
    // Dynamic soft archive
    goal.status = 'Archived';
  } else {
    // Hard delete
    savingsGoals.splice(index, 1);
  }

  res.json({ success: true, message: 'Goal processed successfully', goals: savingsGoals });
});

// Deposit / Withdraw transact endpoint
app.post('/api/savings/goals/:id/transact', (req, res) => {
  const { id } = req.params;
  const { amount, type } = req.body; // type: 'deposit' | 'withdrawal'
  const goal = savingsGoals.find((g) => g.id === id);
  if (!goal) return res.status(404).json({ error: 'Savings goal not found' });

  if (!amount || Number(amount) <= 0) {
    return res.status(400).json({ error: 'Amount must be greater than 0' });
  }

  const numericAmount = Number(amount);
  const txDate = new Date().toISOString().split('T')[0];

  if (type === 'deposit') {
    goal.currentAmount += numericAmount;
  } else if (type === 'withdrawal') {
    if (numericAmount > goal.currentAmount) {
      return res.status(400).json({ error: 'Saldo tabungan tidak mencukupi untuk penarikan' });
    }
    goal.currentAmount -= numericAmount;
  } else {
    return res.status(400).json({ error: 'Invalid transaction type. Allowed: deposit, withdrawal' });
  }

  // Record to history
  if (!goal.history) goal.history = [];
  goal.history.push({
    id: `sh-${Date.now()}`,
    date: txDate,
    amount: numericAmount,
    type
  });

  // Create corresponding dashboard transaction of category "Tabungan"
  const newTx: Transaction = {
    id: `tx-sg-${Date.now()}`,
    date: txDate,
    type: type === 'deposit' ? 'expense' : 'income',
    category: 'Tabungan',
    amount: numericAmount,
    description: type === 'deposit' ? `Menabung untuk: ${goal.name}` : `Tarik tabungan: ${goal.name}`
  };
  transactions.unshift(newTx);

  res.json({ success: true, goal, transaction: newTx });
});

/// AI DECISION ENGINE AND CHAT SIMULATION
app.post('/api/chat', async (req, res) => {
  const { message } = req.body;
  if (!message) {
    return res.status(400).json({ error: 'Message payload is empty' });
  }

  // Insert user chat message into the chats state
  const userMsg: ChatMessage = {
    id: `ch-u-${Date.now()}`,
    sender: 'user',
    text: message,
    timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
    metadata: {
      status: 'processed'
    }
  };
  chats.push(userMsg);

  // ----------------------------------------------------
  // DETERMINISTIC INTERCEPTOR FOR ABSOLUTE SAFETY & TRUST
  // ----------------------------------------------------
  const queryLower = message.toLowerCase().trim();

  // 1. Confirmations & Cancellations of Pending Actions
  if (pendingAction) {
    const isYes = ['ya', 'iya', 'lanjut', 'lanjutkan', 'setuju', 'oke', 'sip', 'ok', 'catat', 'confirm', 'hapus', 'ya catat', 'oke catat', 'ya, hapus', 'ya, tarik semua', 'ya, simpan'].some(kw => queryLower === kw || queryLower.startsWith(kw + ' ') || queryLower.endsWith(' ' + kw));
    const isNo = ['batal', 'batalkan', 'tunda', 'tidak', 'ga', 'gamau', 'jangan', 'cancel', 'batal aja'].some(kw => queryLower === kw || queryLower.startsWith(kw + ' ') || queryLower.endsWith(' ' + kw));

    // Allow typing an entirely separate, clean recording command to cancel the pending action implicitly
    const looksLikeNewCommand = (queryLower.startsWith('catat') || queryLower.startsWith('tambah') || queryLower.includes('pemasukan') || queryLower.includes('pengeluaran') || (queryLower.includes('tarik') && (queryLower.includes('darurat') || queryLower.includes('tabungan'))));

    if (looksLikeNewCommand) {
      console.log('User typed a completely new command. Discarding pending action:', pendingAction.type);
      pendingAction = null;
      pendingDecision = null;
    } else if (isYes) {
      let reply = '';
      let mStatus: any = 'berhasil_dicatat';
      
      if (pendingAction.type === 'delete_transaction') {
        const deleted = transactions.shift();
        if (deleted) {
          if (deleted.type === 'expense') {
            const budget = budgets.find((b) => b.category.toLowerCase() === deleted.category.toLowerCase());
            if (budget) budget.spent = Math.max(0, budget.spent - deleted.amount);
          }
          deletedTransactionsStack.push(deleted);
          const currentStatus = calculateStatus();
          reply = `*Berhasil dibatalkan* - Transaksi terakhir *"${deleted.description}"* sebesar *Rp${deleted.amount.toLocaleString('id-ID')}* telah resmi dihapus dari sistem pembukuan Anda.\n\nSisa saldo aktif terbaru Anda sekarang kembali menjadi *Rp${currentStatus.balance.toLocaleString('id-ID')}*.`;
          mStatus = 'berhasil_dibatalkan';
        } else {
          reply = `*Gagal diproses* - Maaf, tidak ada transaksi terdahulu di database untuk dihapus.`;
          mStatus = 'gagal_proses';
        }
      } else if (pendingAction.type === 'emergency_fund_withdrawal') {
        const amt = pendingAction.data.amount;
        const goal = savingsGoals.find(g => g.id === 'sg-1' || g.name.toLowerCase().includes('darurat'));
        if (goal) {
          if (goal.currentAmount >= amt) {
            goal.currentAmount -= amt;
            // Create a record of withdrawal in savings goal history
            if (!goal.history) goal.history = [];
            goal.history.push({
              id: `sh-wd-${Date.now()}`,
              date: new Date().toISOString().split('T')[0],
              amount: amt,
              type: 'withdrawal'
            });
            // Deposit back into general transaction
            const newTx: Transaction = {
              id: `tx-wd-${Date.now()}`,
              date: new Date().toISOString().split('T')[0],
              type: 'income',
              category: 'Sampingan',
              amount: amt,
              description: `Penarikan: ${goal.name}`
            };
            transactions.unshift(newTx);
            const currentStatus = calculateStatus();
            reply = `*Berhasil dicatat* - Penarikan *Dana Darurat* sebesar *Rp${amt.toLocaleString('id-ID')}* sukses dicairkan ke saldo aktif Anda.\n\n- Sisa saldo Dana Darurat: *Rp${goal.currentAmount.toLocaleString('id-ID')}* (${Math.round((goal.currentAmount/goal.targetAmount)*100)}%)\n- Saldo Aktif Anda sekarang: *Rp${currentStatus.balance.toLocaleString('id-ID')}*.`;
          } else {
            reply = `*Gagal diproses* - Saldo Dana Darurat Anda saat ini *Rp${goal.currentAmount.toLocaleString('id-ID')}* tidak mencukupi untuk ditarik sebesar *Rp${amt.toLocaleString('id-ID')}*.`;
            mStatus = 'gagal_proses';
          }
        } else {
          reply = `*Gagal diproses* - Data Dana Darurat tidak ditemukan.`;
          mStatus = 'gagal_proses';
        }
      } else if (pendingAction.type === 'savings_withdrawal') {
        const { amount: amt, goalId } = pendingAction.data;
        const goal = savingsGoals.find(g => g.id === goalId);
        if (goal) {
          if (goal.currentAmount >= amt) {
            goal.currentAmount -= amt;
            if (!goal.history) goal.history = [];
            goal.history.push({
              id: `sh-wd-${Date.now()}`,
              date: new Date().toISOString().split('T')[0],
              amount: amt,
              type: 'withdrawal'
            });
            const newTx: Transaction = {
              id: `tx-wd-${Date.now()}`,
              date: new Date().toISOString().split('T')[0],
              type: 'income',
              category: 'Sampingan',
              amount: amt,
              description: `Cairkan tabungan: ${goal.name}`
            };
            transactions.unshift(newTx);
            const currentStatus = calculateStatus();
            reply = `*Berhasil dicatat* - Penarikan tabungan *"${goal.name}"* sebesar *Rp${amt.toLocaleString('id-ID')}* sukses diproses.\n\n- Sisa saldo tabungan ini: *Rp${goal.currentAmount.toLocaleString('id-ID')}*\n- Saldo Aktif Anda sekarang: *Rp${currentStatus.balance.toLocaleString('id-ID')}*.`;
          } else {
            reply = `*Gagal diproses* - Saldo tabungan Anda saat ini *Rp${goal.currentAmount.toLocaleString('id-ID')}* tidak mencukupi untuk ditarik sebesar *Rp${amt.toLocaleString('id-ID')}*.`;
            mStatus = 'gagal_proses';
          }
        } else {
          reply = `*Gagal diproses* - Sasaran tabungan tidak ditemukan.`;
          mStatus = 'gagal_proses';
        }
      } else if (pendingAction.type === 'purchase_evaluation') {
        const { itemName, cost, category } = pendingAction.data;
        const newTx: Transaction = {
          id: `tx-buy-${Date.now()}`,
          date: new Date().toISOString().split('T')[0],
          type: 'expense',
          category: category || 'Lainnya',
          amount: cost,
          description: `Beli ${itemName}`
        };
        transactions.unshift(newTx);
        const budget = budgets.find((b) => b.category.toLowerCase() === newTx.category.toLowerCase());
        if (budget) budget.spent += newTx.amount;
        const currentStatus = calculateStatus();
        reply = `*Berhasil dicatat* - Transaksi pembelian *"${itemName}"* seharga *Rp${cost.toLocaleString('id-ID')}* terkonfirmasi dimasukkan ke pos anggaran *${newTx.category}*.\n\nSaldo aktif Anda sekarang menjadi *Rp${currentStatus.balance.toLocaleString('id-ID')}*.`;
      } else if (pendingAction.type === 'transaction_confirmation') {
        const txData = pendingAction.data;
        const newTx: Transaction = {
          id: `tx-txconf-${Date.now()}`,
          date: new Date().toISOString().split('T')[0],
          type: txData.type || 'expense',
          category: txData.category || 'Lainnya',
          amount: txData.amount || 0,
          description: txData.description || 'Transaksi tercatat'
        };
        transactions.unshift(newTx);
        if (newTx.type === 'expense') {
          const budget = budgets.find((b) => b.category.toLowerCase() === newTx.category.toLowerCase());
          if (budget) budget.spent += newTx.amount;
        }
        const currentStatus = calculateStatus();
        reply = `*Berhasil dicatat* - Pembukuan transaksi *"${newTx.description}"* sebesar *Rp${newTx.amount.toLocaleString('id-ID')}* (*${newTx.type === 'income' ? 'Pemasukan' : 'Pengeluaran'} > ${newTx.category}*) berhasil disimpan!\n\nSaldo aktif sekarang: *Rp${currentStatus.balance.toLocaleString('id-ID')}*.`;
      }

      pendingAction = null;
      pendingDecision = null;

      const aiMsg: ChatMessage = {
        id: `ch-a-${Date.now()}`,
        sender: 'ai',
        text: reply,
        timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        metadata: {
          status: mStatus,
          pendingActionType: undefined
        }
      };
      chats.push(aiMsg);
      return res.json({ success: true, chats, transactions, decisions, budgets });

    } else if (isNo) {
      const canceledType = pendingAction.type;
      pendingAction = null;
      pendingDecision = null;
      const aiMsg: ChatMessage = {
        id: `ch-a-${Date.now()}`,
        sender: 'ai',
        text: `*Dibatalkan* - Rencana aksi (${canceledType === 'delete_transaction' ? 'pembatalan transaksi' : canceledType === 'emergency_fund_withdrawal' ? 'pencairan dana darurat' : canceledType === 'savings_withdrawal' ? 'penarikan tabungan' : 'catat belanja'}) telah dibatalkan. Tidak ada perubahan data keuangan Anda.`,
        timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        metadata: {
          status: 'dibatalkan',
          pendingActionType: undefined
        }
      };
      chats.push(aiMsg);
      return res.json({ success: true, chats, transactions, decisions, budgets });
    } else {
      // Gentle warning: neither yes nor no
      const aiMsg: ChatMessage = {
        id: `ch-a-${Date.now()}`,
        sender: 'ai',
        text: `Asisten mendeteksi ada tindakan yang sedang bernilai *menunggu konfirmasi*. Silakan ketik *ya* untuk melanjutkan tindakan di atas, atau ketik *batal* untuk mengurungkannya.`,
        timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        metadata: {
          status: 'perlu_koreksi',
          pendingActionType: pendingAction.type
        }
      };
      chats.push(aiMsg);
      return res.json({ success: true, chats, transactions, decisions, budgets });
    }
  }

  // 2. AMBIGUOUS WITHDRAWAL CHECK
  // If they say "tarik dananya" or "tarik uang" without naming a specific goal or "darurat"
  const isTarik = queryLower.includes('tarik') || queryLower.includes('ambil') || queryLower.includes('cairkan');
  const hasSpecificGoalName = queryLower.includes('darurat') || queryLower.includes('emergency') || savingsGoals.some(g => queryLower.includes(g.name.toLowerCase()));
  
  if (isTarik && !hasSpecificGoalName) {
    const aiMsg: ChatMessage = {
      id: `ch-a-${Date.now()}`,
      sender: 'ai',
      text: `Kami mendeteksi Anda ingin melakukan pencairan dana, tetapi kami tidak dapat mengidentifikasi tujuannya secara spesifik.\n\nApakah Anda ingin menarik dari *Dana Darurat* atau dari *Tabungan Impian* yang lain? Silakan sebutkan secara jelas, contoh: "tarik dana darurat 500000" atau "tarik tabungan liburan 100000".`,
      timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      metadata: {
        status: 'perlu_koreksi'
      }
    };
    chats.push(aiMsg);
    return res.json({ success: true, chats, transactions, decisions, budgets });
  }

  // 3. EXPLICIT DELETE/CANCEL LAST TRANSACTION CHECK
  const isDeleteRequest = ['hapus', 'batal', 'delete', 'cancel', 'batalkan'].some(kw => queryLower.startsWith(kw) || queryLower.includes(kw + ' transaksi') || queryLower.includes('batalkan transaksi'));
  if (isDeleteRequest && !pendingAction) {
    if (transactions.length > 0) {
      const latest = transactions[0];
      pendingAction = {
        type: 'delete_transaction',
        data: { txId: latest.id }
      };

      const aiMsg: ChatMessage = {
        id: `ch-a-${Date.now()}`,
        sender: 'ai',
        text: `*Menunggu konfirmasi* - Apakah Anda yakin ingin mengurungkan/menghapus transaksi terakhir berikut?\n\n- Detail: *"${latest.description}"*\n- Nominal: *Rp${latest.amount.toLocaleString('id-ID')}*\n- Pos Alokasi: *${latest.category}*\n- Sifat: *${latest.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}*\n\n_Ketik "ya" untuk menghapus atau "batal" untuk kembali._`,
        timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        metadata: {
          status: 'menunggu_konfirmasi',
          pendingActionType: 'delete_transaction'
        }
      };
      chats.push(aiMsg);
      return res.json({ success: true, chats, transactions, decisions, budgets });
    } else {
      const aiMsg: ChatMessage = {
        id: `ch-a-${Date.now()}`,
        sender: 'ai',
        text: `*Gagal diproses* - Maaf, tidak ada pencatatan transaksi terakhir yang dapat dihapus dari database Anda saat ini.`,
        timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        metadata: {
          status: 'gagal_proses'
        }
      };
      chats.push(aiMsg);
      return res.json({ success: true, chats, transactions, decisions, budgets });
    }
  }

  // 4. EXPLICIT DANA DARURAT WITHDRAWAL
  const isDaruratTarik = isTarik && (queryLower.includes('darurat') || queryLower.includes('emergency'));
  if (isDaruratTarik) {
    const goal = savingsGoals.find(g => g.id === 'sg-1' || g.name.toLowerCase().includes('darurat'));
    if (goal) {
      let amount = parseIndoAmount(queryLower);
      if (amount === null || amount <= 0) {
        // Did they say "tarik semua"?
        if (queryLower.includes('semua') || queryLower.includes('seluruh')) {
          amount = goal.currentAmount;
        } else {
          const aiMsg: ChatMessage = {
            id: `ch-a-${Date.now()}`,
            sender: 'ai',
            text: `*Gagal diproses* - Format nominal penarikan Dana Darurat kurang lengkap. Contoh pengetikan: "tarik dana darurat 300rb" atau "tarik dana darurat 500000".`,
            timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
            metadata: {
              status: 'perlu_koreksi'
            }
          };
          chats.push(aiMsg);
          return res.json({ success: true, chats, transactions, decisions, budgets });
        }
      }

      if (amount > goal.currentAmount) {
        const aiMsg: ChatMessage = {
          id: `ch-a-${Date.now()}`,
          sender: 'ai',
          text: `*Gagal diproses* - Saldo Dana Darurat Anda saat ini (*Rp${goal.currentAmount.toLocaleString('id-ID')}*) tidak cukup untuk ditarik sebesar *Rp${amount.toLocaleString('id-ID')}*.`,
          timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
          metadata: {
            status: 'gagal_proses'
          }
        };
        chats.push(aiMsg);
        return res.json({ success: true, chats, transactions, decisions, budgets });
      }

      pendingAction = {
        type: 'emergency_fund_withdrawal',
        data: { amount, goalId: goal.id }
      };

      const aiMsg: ChatMessage = {
        id: `ch-a-${Date.now()}`,
        sender: 'ai',
        text: `⚠️ *Peringatan Dana Darurat* - Mengambil Dana Darurat sebaiknya hanya untuk keperluan darurat yang mendesak. Apakah Anda yakin ingin menarik *Rp${amount.toLocaleString('id-ID')}* dari Dana Darurat?\n\n- Sisa saldo Dana Darurat setelah penarikan: *Rp${(goal.currentAmount - amount).toLocaleString('id-ID')}*\n- Saldo Aktif Anda akan menerima tambahan: +*Rp${amount.toLocaleString('id-ID')}*\n\n_Ketik "ya" untuk menyetujui penarikan, atau ketik "batal" untuk menyimpannya kembali._`,
        timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        metadata: {
          status: 'menunggu_konfirmasi',
          pendingActionType: 'emergency_fund_withdrawal'
        }
      };
      chats.push(aiMsg);
      return res.json({ success: true, chats, transactions, decisions, budgets });
    }
  }

  // 5. EXPLICIT GENERAL SAVINGS WITHDRAWAL
  const matchedGoal = savingsGoals.find(g => queryLower.includes(g.name.toLowerCase()));
  if (isTarik && (queryLower.includes('tabungan') || matchedGoal)) {
    const goal = matchedGoal || savingsGoals.find(g => g.id !== 'sg-1'); // Default to second goal if not matched
    if (goal) {
      let amount = parseIndoAmount(queryLower);
      if (amount === null || amount <= 0) {
        if (queryLower.includes('semua') || queryLower.includes('seluruh')) {
          amount = goal.currentAmount;
        } else {
          const aiMsg: ChatMessage = {
            id: `ch-a-${Date.now()}`,
            sender: 'ai',
            text: `*Gagal diproses* - Format nominal penarikan dari Tabungan "${goal.name}" kurang lengkap. Contoh pengetikan: "tarik tabungan ${goal.name} 500rb".`,
            timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
            metadata: {
              status: 'perlu_koreksi'
            }
          };
          chats.push(aiMsg);
          return res.json({ success: true, chats, transactions, decisions, budgets });
        }
      }

      if (amount > goal.currentAmount) {
        const aiMsg: ChatMessage = {
          id: `ch-a-${Date.now()}`,
          sender: 'ai',
          text: `*Gagal diproses* - Saldo Tabungan "${goal.name}" Anda saat ini (*Rp${goal.currentAmount.toLocaleString('id-ID')}*) tidak cukup untuk ditarik sebesar *Rp${amount.toLocaleString('id-ID')}*.`,
          timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
          metadata: {
            status: 'gagal_proses'
          }
        };
        chats.push(aiMsg);
        return res.json({ success: true, chats, transactions, decisions, budgets });
      }

      pendingAction = {
        type: 'savings_withdrawal',
        data: { amount, goalId: goal.id }
      };

      const aiMsg: ChatMessage = {
        id: `ch-a-${Date.now()}`,
        sender: 'ai',
        text: `*Menunggu konfirmasi* - Apakah Anda yakin ingin melakukan penarikan dana dari Tabungan *"${goal.name}"* sebesar *Rp${amount.toLocaleString('id-ID')}*?\n\n- Sisa saldo tabungan setelah ditarik: *Rp${(goal.currentAmount - amount).toLocaleString('id-ID')}*\n- Implikasi Saldo Aktif: bertambah +*Rp${amount.toLocaleString('id-ID')}*\n\n_Ketik "ya" untuk konfirmasi, atau "batal" untuk menyimpannya kembali._`,
        timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        metadata: {
          status: 'menunggu_konfirmasi',
          pendingActionType: 'savings_withdrawal'
        }
      };
      chats.push(aiMsg);
      return res.json({ success: true, chats, transactions, decisions, budgets });
    }
  }

  // Compute current resource constraints to inject in the prompt or use in fallback
  const status = calculateStatus();

  try {
    if (aiClient) {
      const gajianText = `${status.daysToNextSalary} hari lagi gajian`;
      const systemContext = `
Nama sistem: "AturAja" (Tagline: "Catat. Atur. Putuskan.").
Peran Anda: AI Personal Resource Management & WhatsApp Financial Assistant yang ramah, humoris, logis, praktis, berbahasa Indonesia sopan namun santai.

PENTING - ATURAN FORMATTING RESPONS OBROLAN:
- JANGAN PERNAH MENAMPILKAN simbol markdown tebal ganda (**Tebal**) atau simbol Markdown heading murni (#, ##, dsb).
- Untuk menekankan suatu kata, gunakan format WhatsApp resmi yaitu dengan satu buah bintang di awal dan akhir kata saja (contoh: *teks tebal* atau *Berhasil dicatatkan*).
- Pisahkan sub-analisis menggunakan paragraf yang pendek dan rapi dengan pemisah baris baru ganda agar nyaman dibaca.
- Hindari menyajikan teks dalam satu blok raksasa tunggal. Buat daftar poin yang bersih jika diperlukan.
- Jika pengguna menulis perintah pencatatan langsung tapi ambigu (seperti "beli sepatu 550rb"), jangan langsung menyimpannya secara otomatis ke database. Alih-alih, tanyakan konfirmasi terlebih dahulu dengan kalimat natural, contohnya: "Saya mendeteksi pengeluaran Belanja sebesar *Rp550.000* untuk *beli sepatu 550rb*. Apakah Anda ingin saya mencatat transaksi ini?" (kemudian set intent ke "purchase_consultation" sehingga asisten menunggu kata "ya" atau "catat" dari pengguna).
- Jika pengguna mengetik "ya" atau "catat", pastikan respons Anda ramah, menegaskan keberhasilan pencatatan, dan mengubah intent menjadi "confirm_purchase".

Context Finansial Pengguna Saat Ini:
- Saldo Sekarang ("Balance"): Rp${status.balance.toLocaleString('id-ID')}
- Budget Harian Sisa ("Daily Budget/hari"): Rp${status.dailyRemainingBudget.toLocaleString('id-ID')} (${gajianText})
- Total Pengeluaran Bulan Ini: Rp${status.totalExpense.toLocaleString('id-ID')}
- Total Pemasukan Bulan Ini: Rp${status.totalIncome.toLocaleString('id-ID')}
- Tagihan Belum Lunas Mendatang: Rp${status.unpaidBillsSum.toLocaleString('id-ID')}. Daftar tagihan: ${JSON.stringify(bills.filter(b => b.status === 'Belum Lunas'))}
- Sisa Stok Bahan Makanan Dapur: ${JSON.stringify(inventory.map(i => `${i.name} (${i.quantity} ${i.unit} - status ${i.status})`))}
- Wishlist Aktif: ${JSON.stringify(wishlist.filter(w => w.status === 'Direncanakan'))}
- Target Tabungan: ${JSON.stringify(savingsGoals.map(s => `${s.name}: Sisa Rp${(s.targetAmount - s.currentAmount).toLocaleString('id-ID')}`))}
- Transaksi Terakhir (jika ada): ${transactions.length > 0 ? JSON.stringify(transactions[0]) : 'Tidak ada'}
- Konsultasi Menunggu Terakhir (Pending Decision): ${pendingDecision ? JSON.stringify(pendingDecision) : 'Tidak ada'}

Aturan NLP Interpreter dan Decision Engine (PENTING):
Klasifikasikan pesan pengguna baru: "${message}" ke salah satu INTENT berikut dan kembalikan JSON yang sesuai:

1. [PENCATATAN] INTENT: "add_income"
   Skenario: User ingin langsung mencatat pemasukan. Cth: "pemasukan freelance 500000", "gaji bulanan masuk 6000000", "gaji 6500000"
   Ekstrak: kategori (Gaji/Sampingan/Lainnya), nilai nominal (amount - harus angka positif), dan catatan deskripsi.
   Return:
   {
     "reply": "Catatan berhasil! Pemasukan [Category] sebesar Rp[Amount] ([Description]) telah berhasil ditambahkan pada dashboard keuangan.",
     "intent": "add_income",
     "transactionData": { "type": "income", "category": "Gaji"|"Sampingan"|"Lainnya", "amount": 500000, "description": "Freelance Jasa Desain" }
   }

2. [PENCATATAN] INTENT: "add_expense"
   Skenario: User ingin langsung mencatat pengeluaran. Cth: "makan bakso 18000", "beli beli bensin gojek 15000", "bayar wifi internet 385000"
   Ekstrak: kategori ("Makanan"|"Transportasi"|"Hiburan"|"Tagihan"|"Lainnya"), nilai nominal (amount - harus angka positif), dan catatan deskripsi.
   Return:
   {
     "reply": "Catatan berhasil! Pengeluaran [Category] sebesar Rp[Amount] ([Description]) telah ditambahkan ke sistem.",
     "intent": "add_expense",
     "transactionData": { "type": "expense", "category": "Makanan"|"Transportasi"|"Hiburan"|"Tagihan"|"Lainnya", "amount": 18000, "description": "Makan siang bakso" }
   }

3. [KONSULTASI] INTENT: "purchase_consultation"
   Skenario: User HANYA BERTANYA kelayakan membeli barang. Cth: "aman ga beli sepatu 500000", "boleh ga saya checkout jam tangan 1200000", "aman ga beli headset 300rb", "saya ingin membeli laptop seharga 4500000"
   Aturan Evaluasi Pembelian (PENTING & WAJIB NUMERIK TRANSPARAN):
   - Hitung sisa budget harian baru jika barang dibeli: sisa_budget_baru = Math.round((saldo - unpaidBillsSum - harga_barang - 500000_rupiah_buffer) / 12_hari).
   - Klasifikasikan kelayakan ke salah satu dari kategori berikut:
     a. "Aman Diatur" (jika sisa_budget_baru >= Rp75.000)
     b. "Bisa Diatur, Dengan Catatan" (jika sisa_budget_baru antara Rp40.000 s/d Rp74.999)
     c. "Sebaiknya Ditunda" (jika sisa_budget_baru antara Rp20.000 s/d Rp39.999)
     d. "Tidak Disarankan" (jika sisa_budget_baru < Rp20.000 ATAU harga_barang > saldo_sekarang)
   
   Uraikan rincian kalkulasi ini di reply secara transparan dengan format berikut:
   "Rencana Pembelian: [Nama Barang] seharga Rp[Harga]
   - Sisa budget harian Anda saat ini: Rp[CurrentDailyBudget]/hari
   - Jika membeli barang ini, budget harian Anda sisa Rp[NewDailyBudget]/hari selama 12 hari ke depan
   - Sisa tagihan belum lunas bulan ini: Rp[UnpaidBills]
   - Hari tersisa sampai gajian: 12 hari
   - Sisa saldo saat ini: Rp[CurrentBalance]
   
   Rekomendasi Utama: [Status Kelayakan] - [Uraikan analisis praktis dan saran humoris namun bijaksana tentang dampaknya ke tagihan mendatang]
   
   Apakah Anda ingin saya mencatat pengeluaran ini?"
   
   Return:
   {
     "reply": "[Isi pesan dengan rincian numerik transparan dan pertanyaan konfirmasi]",
     "intent": "purchase_consultation",
     "decisionData": {
       "itemName": "Nama Barang",
       "cost": harga_barang,
       "decisionResult": "Aman Diatur" | "Bisa Diatur, Dengan Catatan" | "Sebaiknya Ditunda" | "Tidak Disarankan",
       "aiRecommendation": "Analisis singkat rekomendasi utama",
       "category": "Makanan"|"Transportasi"|"Hiburan"|"Tagihan"|"Lainnya" (estimasi kategori barang ini, misal sepatu olahraga = "Hiburan" atau "Lainnya", headset = "Hiburan")
     }
   }

4. [KONFIRMASI] INTENT: "confirm_purchase"
   Skenario: User membalas dengan konfirmasi untuk mendaftarkan barang konsultasi sebelumnya. Cth: "ya catat", "oke catat barang tadi", "beli sekarang", "sip catat", "catat aja"
   Korelasikan dengan "Pending Decision" di atas. Jika tidak ada pending decision, reply: "Maaf, tidak ada konsultasi pembelian sebelumnya yang menggantung. Silakan tanya dulu atau catat langsung."
   Return:
   {
     "reply": "Transaksi berhasil terkonfirmasi! Pembelian [Item] seharga Rp[Cost] berhasil dicatat ke pengeluaran [Category] dan mengurangi saldo.",
     "intent": "confirm_purchase"
   }

5. [KOREKSI / BATAL] INTENT: "delete_transaction"
   Skenario: User ingin menghapus / membatalkan transaksi terakhir. Cth: "hapus transaksi terakhir", "batalkan catatan tadi", "cancel input terakhir"
   Return:
   {
     "reply": "Transaksi terakhir '[Description]' sebesar Rp[Amount] berhasil dibatalkan dan dihapus dari dashboard.",
     "intent": "delete_transaction"
   }

6. [KOREKSI / UPDATE] INTENT: "correction_transaction"
   Skenario: User mengoreksi detail salah input dari transaksi terakhir. Cth: "itu bukan pengeluaran tapi pemasukan", "kategori tadi salah harusnya transportasi", "nominalnya salah harusnya 50000"
   Ekstrak elemen perubahan dari kalimat user ke "correctionData".
   Return:
   {
     "reply": "Koreksi berhasil! Transaksi terakhir telah diperbarui menjadi [Type] [Category] sebesar Rp[Amount].",
     "intent": "correction_transaction",
     "correctionData": {
       "type": "income" | "expense" | null,
       "category": "Makanan"|"Transportasi"|"Hiburan"|"Tagihan"|"Lainnya"|"Gaji"|"Sampingan" | null,
       "amount": nominal_koreksi_baru | null
     }
   }

7. [INFORMASI] INTENT: "check_balance"
   Skenario: Bertanya saldo sisa. Cth: "saldo saya tinggal berapa?", "berapa sisa uang saya?"
   Return:
   {
     "reply": "Sisa saldo Anda sekarang Rp[Balance]. Budget harian aman Anda adalah Rp[DailyBudget] untuk 12 hari ke depan hingga gajian.",
     "intent": "check_balance"
   }

8. [INFORMASI] INTENT: "check_budget"
   Skenario: Bertanya pos anggaran / limit budget belanja tertentu. Cth: "sisa budget makanan", "apakah ada budget overlimit"
   Return:
   {
     "reply": "Penjelasan detail status anggaran pos-pos pengeluaran Anda.",
     "intent": "check_budget"
   }

9. [UMUM] INTENT: "general_financial_advice"
   Skenario: User bercengkrama, bertanya tips, atau di luar skenario di atas.
   Return:
   {
     "reply": "Beri tanggapan ramah dan beri 1 tips finansial santai/humoris sesuai kondisi keuangan mereka.",
     "intent": "general_financial_advice"
   }

WAJIB FORMAT JSON VALID (Tanpa bungkus markdown lain kecuali format JSON mentah utuh):
{
  "reply": string,
  "intent": string,
  "transactionData": object | null,
  "decisionData": object | null,
  "correctionData": object | null
}
`;

      const response = await aiClient.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: [systemContext, `Pesan Pengguna: ${message}`],
        config: {
          responseMimeType: 'application/json',
          temperature: 0.2
        }
      });

      const cleanJson = response.text ? response.text.trim() : '{}';
      const resultObj = JSON.parse(cleanJson);

      const aiReply = resultObj.reply || 'Maaf, saya tidak mengerti maksud Anda.';
      const intent = resultObj.intent || 'general_financial_advice';

      const aiMsg: ChatMessage = {
        id: `ch-a-${Date.now()}`,
        sender: 'ai',
        text: aiReply,
        timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        metadata: {
          type: intent === 'purchase_consultation' ? 'decision_made' : (intent === 'add_transaction' || intent === 'add_expense' || intent === 'add_income' || intent === 'confirm_purchase') ? 'transaction_added' : 'general',
          status: intent === 'purchase_consultation' ? 'waiting' : (intent === 'add_expense' || intent === 'add_income' || intent === 'confirm_purchase') ? 'berhasil_dicatat' : intent === 'delete_transaction' ? 'dibatalkan' : intent === 'correction_transaction' ? 'perlu_koreksi' : 'dipahami',
          pendingActionType: intent === 'purchase_consultation' ? 'purchase_evaluation' : undefined
        }
      };

      // MUTATION EXECUTION BASED ON INTENT
      if ((intent === 'add_expense' || intent === 'add_income') && resultObj.transactionData) {
        const parsedTx = resultObj.transactionData;
        const newTx: Transaction = {
          id: `tx-ai-${Date.now()}`,
          date: new Date().toISOString().split('T')[0],
          type: parsedTx.type || 'expense',
          category: parsedTx.category || 'Lainnya',
          amount: Math.abs(Number(parsedTx.amount || 0)),
          description: parsedTx.description || 'Pencatatan AI'
        };
        transactions.unshift(newTx);

        // Update corresponding budget spent
        if (newTx.type === 'expense') {
          const budget = budgets.find((b) => b.category.toLowerCase() === newTx.category.toLowerCase());
          if (budget) budget.spent += newTx.amount;
        }

        aiMsg.metadata = {
          type: 'transaction_added',
          transaction: newTx
        };

      } else if (intent === 'purchase_consultation' && resultObj.decisionData) {
        const parsedDec = resultObj.decisionData;
        // Map decision Result to correct standard categories
        let standardResult: 'Aman Dibeli' | 'Boleh Dibeli Dengan Catatan' | 'Sebaiknya Ditunda' | 'Tidak Disarankan' = 'Boleh Dibeli Dengan Catatan';
        if (parsedDec.decisionResult === 'Aman Diatur' || parsedDec.decisionResult === 'Aman Dibeli') {
          standardResult = 'Aman Dibeli';
        } else if (parsedDec.decisionResult === 'Bisa Diatur, Dengan Catatan') {
          standardResult = 'Boleh Dibeli Dengan Catatan';
        } else if (parsedDec.decisionResult === 'Sebaiknya Ditunda') {
          standardResult = 'Sebaiknya Ditunda';
        } else if (parsedDec.decisionResult === 'Tidak Disarankan') {
          standardResult = 'Tidak Disarankan';
        }

        const newDec: Decision = {
          id: `dec-ai-${Date.now()}`,
          date: new Date().toISOString().replace('T', ' ').substring(0, 16),
          itemName: parsedDec.itemName || 'Barang',
          cost: Math.abs(Number(parsedDec.cost || 0)),
          decisionResult: standardResult,
          aiRecommendation: parsedDec.aiRecommendation || aiReply
        };
        decisions.unshift(newDec);

        // Save as pending decision (Wait for confirmation before converting to a transaction)
        pendingDecision = {
          itemName: newDec.itemName,
          cost: newDec.cost,
          category: parsedDec.category || 'Belanja'
        };

        pendingAction = {
          type: 'purchase_evaluation',
          data: {
            itemName: newDec.itemName,
            cost: newDec.cost,
            category: parsedDec.category || 'Belanja'
          }
        };

        aiMsg.metadata = {
          type: 'decision_made',
          decision: newDec,
          status: 'waiting',
          pendingActionType: 'purchase_evaluation'
        };

      } else if (intent === 'confirm_purchase') {
        if (pendingDecision) {
          const newTx: Transaction = {
            id: `tx-ai-conf-${Date.now()}`,
            date: new Date().toISOString().split('T')[0],
            type: 'expense',
            category: pendingDecision.category || 'Lainnya',
            amount: pendingDecision.cost,
            description: `Beli ${pendingDecision.itemName}`
          };
          transactions.unshift(newTx);

          const budget = budgets.find((b) => b.category.toLowerCase() === newTx.category.toLowerCase());
          if (budget) budget.spent += newTx.amount;

          aiMsg.metadata = {
            type: 'transaction_added',
            transaction: newTx
          };

          pendingDecision = null; // Clear queue
        }

      } else if (intent === 'delete_transaction') {
        if (transactions.length > 0) {
          const deleted = transactions.shift();
          if (deleted && deleted.type === 'expense') {
            const budget = budgets.find((b) => b.category.toLowerCase() === deleted.category.toLowerCase());
            if (budget) budget.spent = Math.max(0, budget.spent - deleted.amount);
          }
          if (deleted) {
            aiMsg.metadata = {
              type: 'general',
              transaction: deleted
            };
          }
        }

      } else if (intent === 'correction_transaction') {
        if (transactions.length > 0) {
          const lastTx = transactions[0];
          const oldAmount = lastTx.amount;
          const oldType = lastTx.type;
          const oldCategory = lastTx.category;

          // Revert old budget spent
          if (oldType === 'expense') {
            const budget = budgets.find((b) => b.category.toLowerCase() === oldCategory.toLowerCase());
            if (budget) budget.spent = Math.max(0, budget.spent - oldAmount);
          }

          const corr = resultObj.correctionData;
          if (corr) {
            if (corr.type) lastTx.type = corr.type;
            if (corr.category) lastTx.category = corr.category;
            if (corr.amount) lastTx.amount = Math.abs(Number(corr.amount));
          }

          // Apply new budget spent
          if (lastTx.type === 'expense') {
            const budget = budgets.find((b) => b.category.toLowerCase() === lastTx.category.toLowerCase());
            if (budget) budget.spent += lastTx.amount;
          }

          aiMsg.metadata = {
            type: 'transaction_added',
            transaction: lastTx
          };
        }
      }

      chats.push(aiMsg);
    } else {
      throw new Error('Using offline fallback simulation');
    }
  } catch (err) {
    console.warn('AI Processing/Config fallback used. Executing local high-fidelity rules-based NLP engine:', err);

    let parsedIntent = 'general_financial_advice';
    let replyText = '';
    let transactionData: Partial<Transaction> | undefined = undefined;
    let decisionData: Partial<Decision> | undefined = undefined;

    const queryLower = message.toLowerCase();

    // MATCH INTENT 5: delete_transaction ("hapus transaksi terakhir", "batalkan tadi")
    const isDelete = queryLower.includes('hapus') || queryLower.includes('batal') || queryLower.includes('cancel') || queryLower.includes('delete');

    // MATCH INTENT 6: correction_transaction ("koreksi", "bukan pengeluaran tapi pemasukan", "kategori salah", "nominal salah")
    const isCorrection = queryLower.includes('bukan pengeluaran') || queryLower.includes('bukan pemasukan') || queryLower.includes('kategori salah') || queryLower.includes('nominal salah') || queryLower.includes('salah nominal') || queryLower.includes('harusnya') || queryLower.includes('salah input');

    // MATCH INTENT 4: confirm_purchase ("ya catat", "oke catat", "beli sekarang", "konfirmasi", "sip catat")
    const isConfirmation = queryLower === 'ya' || queryLower === 'catat' || queryLower === 'oke' || queryLower.includes('ya catat') || queryLower.includes('oke catat') || queryLower.includes('beli sekarang') || queryLower.includes('catat aja') || queryLower.includes('konfirmasi');

    // MATCH INTENT 7 & 8: check_balance & check_budget
    const isAskSaldo = queryLower.includes('saldo') || queryLower.includes('berapa uang') || queryLower.includes('sisa uang') || queryLower.includes('kas sisa');
    const isAskBudget = queryLower.includes('budget') || queryLower.includes('anggaran') || queryLower.includes('pos');

    // MATCH INTENT 3: purchase_consultation ("aman ga beli...", "oleh ga checkout...")
    const isAskDecision = queryLower.includes('aman') || queryLower.includes('beli') || queryLower.includes('boleh') || queryLower.includes('checkout') || queryLower.includes('sepatu') || queryLower.includes('headset') || queryLower.includes('laptop') || queryLower.includes('boba');

    // MATCH INTENT 1 & 2: add_income vs add_expense
    const isIncomeExplicit = queryLower.includes('pemasukan') || queryLower.includes('gaji') || queryLower.includes('sampingan') || queryLower.includes('freelance') || queryLower.includes('dapat uang');

    if (isDelete) {
      parsedIntent = 'delete_transaction';
      if (transactions.length > 0) {
        const deleted = transactions.shift();
        if (deleted && deleted.type === 'expense') {
          const budget = budgets.find((b) => b.category.toLowerCase() === deleted.category.toLowerCase());
          if (budget) budget.spent = Math.max(0, budget.spent - deleted.amount);
        }
        replyText = deleted 
          ? `Transaksi terakhir '${deleted.description}' sebesar Rp${deleted.amount.toLocaleString('id-ID')} berhasil dihapus dari sistem!`
          : `Tidak ada transaksi yang bisa dihapus.`;
      } else {
        replyText = `Belum ada transaksi di database untuk dihapus.`;
      }

    } else if (isCorrection) {
      parsedIntent = 'correction_transaction';
      if (transactions.length > 0) {
        const lastTx = transactions[0];
        const oldAmount = lastTx.amount;
        const oldType = lastTx.type;
        const oldCategory = lastTx.category;

        // Revert old budget spent
        if (oldType === 'expense') {
          const budget = budgets.find((b) => b.category.toLowerCase() === oldCategory.toLowerCase());
          if (budget) budget.spent = Math.max(0, budget.spent - oldAmount);
        }

        let updatedMsg = '';
        if (queryLower.includes('pemasukan') || queryLower.includes('bukan pengeluaran')) {
          lastTx.type = 'income';
          lastTx.category = 'Sampingan';
          updatedMsg += 'diubah tipe menjadi Pemasukan (Sampingan). ';
        } else if (queryLower.includes('pengeluaran') || queryLower.includes('bukan pemasukan')) {
          lastTx.type = 'expense';
          lastTx.category = 'Lainnya';
          updatedMsg += 'diubah tipe menjadi Pengeluaran (Lainnya). ';
        }

        // Match category correction
        const categories = ['makanan', 'transportasi', 'hiburan', 'tagihan', 'lainnya'];
        for (const cat of categories) {
          if (queryLower.includes(cat) || queryLower.includes(cat.substring(0, 4))) {
            const properCat = cat.charAt(0).toUpperCase() + cat.slice(1);
            lastTx.category = properCat;
            updatedMsg += `kategori disesuaikan ke ${properCat}. `;
          }
        }

        // Match nominal correction: e.g. "harusnya 50000"
        const amtMatch = queryLower.match(/(?:harusnya\s+|nominal\s+)?(\d+)/);
        if (amtMatch && !queryLower.includes(String(oldAmount))) {
          const newAmt = Number(amtMatch[1]);
          if (newAmt > 100) {
            lastTx.amount = newAmt;
            updatedMsg += `nominal diperbarui ke Rp${newAmt.toLocaleString('id-ID')}. `;
          }
        }

        // Apply new budget spent
        if (lastTx.type === 'expense') {
          const budget = budgets.find((b) => b.category.toLowerCase() === lastTx.category.toLowerCase());
          if (budget) budget.spent += lastTx.amount;
        }

        replyText = `Laporan Masuk: Koreksi Berhasil! Transaksi terakhir (${lastTx.description}) telah diperbarui: ${updatedMsg || 'Diselaraskan kembali'}.`;
        transactionData = lastTx;
      } else {
        replyText = `Maaf, tidak ada transaksi terbaru yang tersimpan untuk dikoreksi saat ini.`;
      }

    } else if (isConfirmation) {
      parsedIntent = 'confirm_purchase';
      if (pendingDecision) {
        const newTx: Transaction = {
          id: `tx-sim-conf-${Date.now()}`,
          date: new Date().toISOString().split('T')[0],
          type: 'expense',
          category: pendingDecision.category,
          amount: pendingDecision.cost,
          description: `Beli ${pendingDecision.itemName}`
        };
        transactions.unshift(newTx);

        const budget = budgets.find((b) => b.category.toLowerCase() === newTx.category.toLowerCase());
        if (budget) budget.spent += newTx.amount;

        replyText = `Sip, Transaksi Pembelian Konfirmasi! Pembelian '${pendingDecision.itemName}' sebesar Rp${pendingDecision.cost.toLocaleString('id-ID')} telah sukses dicatatkan ke pengeluaran ${pendingDecision.category} dan mengurangi saldo.`;
        transactionData = newTx;
        pendingDecision = null; // Clear it
      } else {
        replyText = `Maaf, tidak ada konsultasi keputusan pembelian menggantung yang menunggu konfirmasi saat ini! Mau cari barang apa terlebih dahulu?`;
      }

    } else if (isAskSaldo) {
      parsedIntent = 'check_balance';
      replyText = `Sisa saldo kas Anda sebesar Rp${status.balance.toLocaleString('id-ID')}.\nBudget harian aman sisa Anda adalah Rp${status.dailyRemainingBudget.toLocaleString('id-ID')}/hari hingga gajian berikutnya (12 hari sisa).\nTotal unpaid bills: Rp${status.unpaidBillsSum.toLocaleString('id-ID')}.`;

    } else if (isAskBudget) {
      parsedIntent = 'check_budget';
      const budgetLines = budgets.map(b => `- ${b.category}: sisa Rp${(b.limit - b.spent).toLocaleString('id-ID')} dari Rp${b.limit.toLocaleString('id-ID')}`).join('\n');
      replyText = `Berikut rekap pengawasan anggaran sisa Anda saat ini:\n${budgetLines}`;

    } else if (isAskDecision) {
      parsedIntent = 'purchase_consultation';
      
      let item = 'Barang Impian';
      let cost = 150000;
      let category = 'Hiburan';

      if (queryLower.includes('sepatu')) {
        item = 'Sepatu Specs';
        cost = 550000;
        category = 'Hiburan';
      } else if (queryLower.includes('headset')) {
        item = 'Headset Wireless';
        cost = 300000;
        category = 'Hiburan';
      } else if (queryLower.includes('laptop')) {
        item = 'Laptop Kerja';
        cost = 4500000;
        category = 'Lainnya';
      } else if (queryLower.includes('boba')) {
        item = 'Boba Brown Sugar';
        cost = 25000;
        category = 'Makanan';
      } else {
        // generic extraction of number
        const numMatch = queryLower.match(/(?:beli\s+([a-zA-Z\s]+)\s+)?(\d+)/i);
        if (numMatch) {
          item = numMatch[1]?.trim() || 'Barang Belanjaan';
          cost = Number(numMatch[2]);
        }
      }

      // Calculate sisa_budget_baru harian
      const currentDailyBudget = status.dailyRemainingBudget;
      const postPurchaseDailyBudget = Math.round((status.balance - status.unpaidBillsSum - cost - 500000) / 12);
      
      let verdict: 'Aman Diatur' | 'Bisa Diatur, Dengan Catatan' | 'Sebaiknya Ditunda' | 'Tidak Disarankan' = 'Bisa Diatur, Dengan Catatan';
      let standardVerdict: 'Aman Dibeli' | 'Boleh Dibeli Dengan Catatan' | 'Sebaiknya Ditunda' | 'Tidak Disarankan' = 'Boleh Dibeli Dengan Catatan';

      if (cost > status.balance) {
        verdict = 'Tidak Disarankan';
        standardVerdict = 'Tidak Disarankan';
      } else if (postPurchaseDailyBudget < 20000) {
        verdict = 'Tidak Disarankan';
        standardVerdict = 'Tidak Disarankan';
      } else if (postPurchaseDailyBudget >= 20000 && postPurchaseDailyBudget < 40000) {
        verdict = 'Sebaiknya Ditunda';
        standardVerdict = 'Sebaiknya Ditunda';
      } else if (postPurchaseDailyBudget >= 40000 && postPurchaseDailyBudget < 75000) {
        verdict = 'Bisa Diatur, Dengan Catatan';
        standardVerdict = 'Boleh Dibeli Dengan Catatan';
      } else {
        verdict = 'Aman Diatur';
        standardVerdict = 'Aman Dibeli';
      }

      let recommendation = '';
      if (standardVerdict === 'Tidak Disarankan') {
        recommendation = `SANGAT TIDAK DISARANKAN karena harga barang melebih kas cair Anda atau menghabiskan sisa budget harian operasional di bawah Rp20.000/hari. Bisa membuat Anda defisit parah!`;
      } else if (standardVerdict === 'Sebaiknya Ditunda') {
        recommendation = `SEBAIKNYA DITUNDA dulu hingga gajian berikutnya. Sisa budget harian Anda akan merosot tajam ke Rp${postPurchaseDailyBudget.toLocaleString('id-ID')}/hari sehingga berisiko menelantarkan tagihan Internet Wifi wajib mendatang.`;
      } else if (standardVerdict === 'Boleh Dibeli Dengan Catatan') {
        recommendation = `BISA DIATUR, DENGAN CATATAN Anda bersedia mengurangi intensitas nongkrong dan berhemat dalam 12 hari sisa ini. Budget harian Anda akan susut menjadi Rp${postPurchaseDailyBudget.toLocaleString('id-ID')}/hari.`;
      } else {
        recommendation = `AMAN DIATUR! Keuangan Anda saat ini prima dan budget belanja belanja harian setelah check out masih di kisaran Rp${postPurchaseDailyBudget.toLocaleString('id-ID')}/hari. Silakan dilanjutkan!`;
      }

      replyText = `*Rencana Pembelian:* ${item} seharga *Rp${cost.toLocaleString('id-ID')}*

- Sisa budget harian Anda saat ini: Rp${currentDailyBudget.toLocaleString('id-ID')}/hari
- Jika membeli barang ini, budget harian Anda sisa *Rp${postPurchaseDailyBudget > 0 ? postPurchaseDailyBudget.toLocaleString('id-ID') : 0}/hari* selama 12 hari ke depan
- Sisa tagihan belum lunas bulan ini: Rp${status.unpaidBillsSum.toLocaleString('id-ID')}
- Hari sisa sampai gajian: 12 hari
- Sisa saldo saat ini: Rp${status.balance.toLocaleString('id-ID')}

*Rekomendasi Utama:*
_${verdict}_ - ${recommendation}

Apakah Anda ingin saya mencatat pengeluaran ini?`;

      decisionData = {
        itemName: item,
        cost: cost,
        decisionResult: standardVerdict,
        aiRecommendation: recommendation
      };

      const newDec: Decision = {
        id: `dec-sim-${Date.now()}`,
        date: new Date().toISOString().replace('T', ' ').substring(0, 16),
        itemName: item,
        cost: cost,
        decisionResult: standardVerdict,
        aiRecommendation: recommendation
      };
      decisions.unshift(newDec);

      // Save as pending
      pendingDecision = {
        itemName: item,
        cost: cost,
        category: category
      };

      pendingAction = {
        type: 'purchase_evaluation',
        data: {
          itemName: item,
          cost: cost,
          category: category
        }
      };

    } else {
      // MATCH PENCATATAN TRANSAKSI DASAR
      const txRegSimple = /(?:catat\s+)?([a-zA-Z\s]+)\s+(\d+)/i;
      const match = message.match(txRegSimple);
      if (match) {
        const descName = match[1].trim();
        const amountNum = Number(match[2]);
        const isIncome = isIncomeExplicit || descName.toLowerCase().includes('freelance') || descName.toLowerCase().includes('sampingan');
        
        let cat = 'Makanan';
        if (isIncome) {
          cat = descName.toLowerCase().includes('gaji') ? 'Gaji' : 'Sampingan';
        } else {
          if (descName.toLowerCase().includes('gojek') || descName.toLowerCase().includes('grab') || descName.toLowerCase().includes('bensin') || descName.toLowerCase().includes('ojek')) {
            cat = 'Transportasi';
          } else if (descName.toLowerCase().includes('film') || descName.toLowerCase().includes('spotify') || descName.toLowerCase().includes('nonton') || descName.toLowerCase().includes('kopi') || descName.toLowerCase().includes('game')) {
            cat = 'Hiburan';
          } else if (descName.toLowerCase().includes('wifi') || descName.toLowerCase().includes('listrik') || descName.toLowerCase().includes('pln') || descName.toLowerCase().includes('pulsa')) {
            cat = 'Tagihan';
          }
        }

        parsedIntent = isIncome ? 'add_income' : 'add_expense';
        replyText = `Catatan berhasil! ${isIncome ? 'Pemasukan' : 'Pengeluaran'} ${cat} sebesar Rp${amountNum.toLocaleString('id-ID')} untuk "${descName}" telah berhasil ditambahkan pada dashboard keuangan.`;

        const newTx: Transaction = {
          id: `tx-sim-${Date.now()}`,
          date: new Date().toISOString().split('T')[0],
          type: isIncome ? 'income' : 'expense',
          category: cat,
          amount: amountNum,
          description: descName
        };
        transactions.unshift(newTx);

        // Update corresponding budget spent
        if (newTx.type === 'expense') {
          const budget = budgets.find((b) => b.category.toLowerCase() === cat.toLowerCase());
          if (budget) budget.spent += amountNum;
        }

        transactionData = newTx;
      } else {
        parsedIntent = 'general_financial_advice';
        replyText = `Halo! Selamat datang kembali di AturAja Bot!\n\nPerkenalkan saya asisten Anda. Coba salah satu perintah berikut:\n- 📝 *"makan nasi geprek 25000"* (Mencatat pengeluaran langsung)\n- 💰 *"pemasukan freelance 300000"* (Mencatat pemasukan)\n- 🎧 *"aman tidak beli headset 350000?"* (Mode Konsultasi Pembelian Cerdas)\n- 🔄 *"kategori tadi salah harusnya transportasi"* (Koreksi transaksi terakhir)\n- ❌ *"hapus transaksi terakhir"* (Membatalkan pencatatan)\n- 💳 *"saldo saya berapa?"* (Informasi sisa uang)\n\nMau mulai dari mana?`;
      }
    }

    const aiMsg: ChatMessage = {
      id: `ch-sim-a-${Date.now()}`,
      sender: 'ai',
      text: replyText,
      timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      metadata: {
        type: parsedIntent === 'purchase_consultation' ? 'decision_made' : (parsedIntent === 'add_transaction' || parsedIntent === 'add_expense' || parsedIntent === 'add_income' || parsedIntent === 'confirm_purchase') ? 'transaction_added' : 'general',
        transaction: transactionData,
        decision: decisionData,
        status: parsedIntent === 'purchase_consultation' ? 'waiting' : (parsedIntent === 'add_expense' || parsedIntent === 'add_income' || parsedIntent === 'confirm_purchase') ? 'berhasil_dicatat' : parsedIntent === 'delete_transaction' ? 'dibatalkan' : parsedIntent === 'correction_transaction' ? 'perlu_koreksi' : 'dipahami',
        pendingActionType: parsedIntent === 'purchase_consultation' ? 'purchase_evaluation' : undefined
      }
    };
    chats.push(aiMsg);
  }

  res.json({ success: true, chats, transactions, decisions, budgets });
});


// ==========================================
// —— KOSANKU KOS-ITEMS (BARANG KOS) CRUD ——
// ==========================================

app.get('/api/user/:profileId/items', (req, res) => {
  res.json({ success: true, kosItems });
});

app.post('/api/user/:profileId/items', (req, res) => {
  const { name, category, quantity, condition, location, purchaseDate, notes, source } = req.body;
  if (!name || !category || quantity === undefined) {
    return res.status(400).json({ error: 'Nama, kategori, dan jumlah barang wajib diisi.' });
  }

  const newItem: KosItem = {
    id: `ki-m-${Date.now()}`,
    name,
    category,
    quantity: Number(quantity),
    condition: condition || 'Baik',
    location: location || 'Kamar Kos',
    purchaseDate: purchaseDate || new Date().toISOString().split('T')[0],
    source: source || 'web',
    notes: notes || ''
  };

  kosItems.unshift(newItem);
  res.json({ success: true, item: newItem, kosItems });
});

app.put('/api/user/:profileId/items/:id', (req, res) => {
  const { id } = req.params;
  const { name, category, quantity, condition, location, purchaseDate, notes } = req.body;

  const item = kosItems.find((i) => i.id === id);
  if (!item) {
    return res.status(404).json({ error: 'Barang kos tidak ditemukan.' });
  }

  if (name !== undefined) item.name = name;
  if (category !== undefined) item.category = category;
  if (quantity !== undefined) item.quantity = Number(quantity);
  if (condition !== undefined) item.condition = condition;
  if (location !== undefined) item.location = location;
  if (purchaseDate !== undefined) item.purchaseDate = purchaseDate;
  if (notes !== undefined) item.notes = notes;

  res.json({ success: true, item, kosItems });
});

app.delete('/api/user/:profileId/items/:id', (req, res) => {
  const { id } = req.params;
  const index = kosItems.findIndex((i) => i.id === id);
  if (index === -1) {
    return res.status(404).json({ error: 'Barang kos tidak ditemukan.' });
  }

  const deletedItem = kosItems.splice(index, 1)[0];
  res.json({ success: true, item: deletedItem, kosItems });
});


// ===============================================
// —— KOSANKU FOOD INGREDIENTS (BAHAN MAKANAN) ——
// ===============================================

// Helper for automatic expiry calculation
function calculateExpiryDate(category: string, storageType: string, dateAdded: string): string {
  const added = new Date(dateAdded);
  let daysLimit = 30; // default safe
  const catLower = category.toLowerCase();
  const storLower = storageType.toLowerCase();

  if (storLower === 'freezer') {
    daysLimit = 30;
  } else if (storLower === 'kulkas') {
    if (catLower === 'sayur' || catLower === 'buah') {
      daysLimit = 6;
    } else if (catLower === 'protein') {
      daysLimit = 5;
    } else {
      daysLimit = 14;
    }
  } else { // Suhu Ruang / Lemari/Rak
    if (catLower === 'sayur') {
      daysLimit = 3;
    } else if (catLower === 'buah') {
      daysLimit = 4;
    } else if (catLower === 'protein') {
      daysLimit = 1; // Protein di suhu ruang harus dimasak hari itu juga
    } else if (catLower === 'makanan instan' || catLower === 'bumbu' || catLower === 'frozen') {
      daysLimit = 60;
    } else {
      daysLimit = 10;
    }
  }

  added.setDate(added.getDate() + daysLimit);
  return added.toISOString().split('T')[0];
}

// Recalculate status for any inventory / food item based on dates
function updateIngredientStatus(item: BahanMakanan) {
  const today = new Date().toISOString().split('T')[0];
  const exp = item.expiryDate;

  if (item.quantity <= 0) {
    item.status = 'Habis';
  } else if (exp < today) {
    item.status = 'Kedaluwarsa';
  } else {
    // Check if expiry is <= 2 days from now
    const todayMs = new Date(today).getTime();
    const expMs = new Date(exp).getTime();
    const diffDays = (expMs - todayMs) / (1000 * 60 * 60 * 24);

    if (diffDays <= 2) {
      item.status = 'Segera Dipakai';
    } else if (item.quantity <= 1) {
      item.status = 'Hampir Habis';
    } else {
      item.status = 'Aman';
    }
  }
}

app.get('/api/user/:profileId/ingredients', (req, res) => {
  // Update status properties dynamically before returning
  bahanMakanan.forEach(updateIngredientStatus);
  res.json({ success: true, bahanMakanan });
});

app.post('/api/user/:profileId/ingredients', (req, res) => {
  const { name, category, quantity, unit, storageType, dateAdded, expiryDate, expirySource, notes, source } = req.body;
  if (!name || !category || quantity === undefined) {
    return res.status(400).json({ error: 'Nama, kategori, dan kuantitas wajib diisi.' });
  }

  const addedDate = dateAdded || new Date().toISOString().split('T')[0];
  const expSource = expirySource || 'Otomatis';
  let expDate = expiryDate;

  if (expSource === 'Otomatis' || !expDate) {
    expDate = calculateExpiryDate(category, storageType || 'Suhu Ruang', addedDate);
  }

  const newIngredient: BahanMakanan = {
    id: `bm-m-${Date.now()}`,
    name,
    category,
    quantity: Number(quantity),
    unit: unit || 'pcs',
    storageType: storageType || 'Suhu Ruang',
    dateAdded: addedDate,
    expiryDate: expDate,
    expirySource: expSource,
    status: 'Aman',
    source: source || 'web',
    notes: notes || ''
  };

  updateIngredientStatus(newIngredient);
  bahanMakanan.unshift(newIngredient);
  res.json({ success: true, ingredient: newIngredient, bahanMakanan });
});

app.put('/api/user/:profileId/ingredients/:id', (req, res) => {
  const { id } = req.params;
  const { name, category, quantity, unit, storageType, dateAdded, expiryDate, expirySource, notes } = req.body;

  const ingredient = bahanMakanan.find((i) => i.id === id);
  if (!ingredient) {
    return res.status(404).json({ error: 'Bahan makanan tidak ditemukan.' });
  }

  if (name !== undefined) ingredient.name = name;
  if (category !== undefined) ingredient.category = category;
  if (quantity !== undefined) ingredient.quantity = Number(quantity);
  if (unit !== undefined) ingredient.unit = unit;
  if (storageType !== undefined) ingredient.storageType = storageType;
  if (dateAdded !== undefined) ingredient.dateAdded = dateAdded;
  if (expirySource !== undefined) ingredient.expirySource = expirySource;
  
  if (expirySource === 'Otomatis') {
    ingredient.expiryDate = calculateExpiryDate(ingredient.category, ingredient.storageType, ingredient.dateAdded);
  } else if (expiryDate !== undefined) {
    ingredient.expiryDate = expiryDate;
  }

  if (notes !== undefined) ingredient.notes = notes;

  updateIngredientStatus(ingredient);
  res.json({ success: true, ingredient, bahanMakanan });
});

app.delete('/api/user/:profileId/ingredients/:id', (req, res) => {
  const { id } = req.params;
  const index = bahanMakanan.findIndex((i) => i.id === id);
  if (index === -1) {
    return res.status(404).json({ error: 'Bahan makanan tidak ditemukan.' });
  }

  const deletedIngredient = bahanMakanan.splice(index, 1)[0];
  res.json({ success: true, ingredient: deletedIngredient, bahanMakanan });
});


// =========================================
// —— KOSANKU REAL-TIME RECIPES AI ENGINE ——
// =========================================

app.get('/api/user/:profileId/recipes', (req, res) => {
  res.json({ success: true, recipes });
});

app.post('/api/user/:profileId/recipes/generate', async (req, res) => {
  const { cookingMode, extraInput } = req.body;

  // Filter fresh/available ingredients
  const availableBahan = bahanMakanan.filter(isIngredientAvailable);
  const bumbuItem = availableBahan.filter((bm) => bm.category.toLowerCase() === 'bumbu');
  const nonBumbuItem = availableBahan.filter((bm) => bm.category.toLowerCase() !== 'bumbu');

  const availableNamesList = availableBahan.map((bm) => `${bm.name} (Kategori: ${bm.category}, Stok: ${bm.quantity} ${bm.unit}, Status: ${bm.status})`);
  const expiringSoonList = availableBahan.filter((bm) => bm.status === 'Segera Dipakai').map((bm) => bm.name);

  // If there are no ingredients, generate simple placeholder advice
  if (availableBahan.length === 0 && !extraInput) {
    return res.json({
      success: true,
      recipes: [],
      note: 'Stok dapur kos Anda benar-benar kosong! Silakan tambah beberapa bahan makanan seperti telur, sayur, atau mi instan terlebih dahulu.'
    });
  }

  // Define comprehensive Indonesian-tailored prompt for structured recipes
  const prompt = `Anda adalah asisten masak profesional koki anak kos Indonesia yang luar biasa dalam menyusun resep lezat, hemat, praktis, dan beginner-friendly.
Tugas Anda adalah merumuskan tepat 3 rekomendasi resep masakan kreatif, sehat, bergizi, tapi sangat hemat biaya dan realistis dibuat di kamar kos berdasarkan bumbu & bahan-bahan yang dimiliki anak kos saat ini.

Daftar bahan makanan aktif yang tersedia saat ini di stok anak kos:
${availableNamesList.join('\n')}

Prioritaskan menggunakan bahan-bahan yang mau segera kedaluwarsa berikut: [${expiringSoonList.join(', ')}].
Catatan tambahan atau keinginan khusus dari user: "${extraInput || 'resep praktis harian'}"
Alat dan mode/kemampuan masak utama saku Anda: "${cookingMode || 'Semua Alat Kos'}" (nilai ini bisa berupa 'Rice Cooker Saja', 'Kompor Portable', 'Tanpa Alat/Dingin', atau 'Semua Alat Kos').

Aturan Ketat & Detail Masakan:
1. Keselarasan Alat (cookingMode):
   - Jika 'Rice Cooker Saja': rancang langkah-langkah memasak yang sepenuhnya bisa dijalankan di dalam inner pot rice cooker sederhana (jangan ada instruksi menggoreng minyak banyak, menumis garing, atau merebus panci di kompor).
   - Jika 'Kompor Portable': langkah-langkah boleh menggunakan stove/teflon/panci kecil.
   - Jika 'Tanpa Alat/Dingin': JANGAN berikan instruksi pemanasan/pemasakan (tanpa rebus, goreng, bakar, kukus). Hanya sarankan menu segar/dingin seperti salad, roti tangkup/sandwich, gado-gado dingin, mi/makanan siap saji dingin, atau sejenisnya.
   - Jika 'Semua Alat Kos': Anda bebas memadukan rice cooker dan kompor portable.
2. Tingkat Kesulitan "Level Anak Kos" (difficultyExplanation) - Pilih salah satu:
   - "Super mudah": Sangat cocok untuk pemula total (tidak butuh keahlian memotong rumit, proses masak satu wadah/one-pot, sangat aman).
   - "Mudah": Butuh sedikit potong-potong sederhana atau penumisan bumbu dasar saku.
   - "Sedang": Membutuhkan beberapa proses masak (misal merebus mi lalu menumisnya, menggoreng telur lalu menyatukannya dengan sop bumbu).
3. Estimasi Waktu Per Tahap (timeBreakdown):
   Pisahkan estimasi waktu ke dalam 'preparation' (persiapan, misal: "5 menit"), 'cooking' (memasak, misal: "10 menit"), dan 'total' waktu keseluruhan (misal: "15 menit").
4. Kesalahan yang Harus Dihindari (mistakesToAvoid):
   Berikan 2-3 peringatan praktis yang sering dilakukan pemula (misal: "Jangan pakai api terlalu besar agar bawang putih cincang tidak pahit", "Pastikan sayur sawi tidak dimasak terlalu lama agar kandungan gizi dan warnanya tetap cerah").
5. Substitusi Bahan yang Terjangkau (substitutions):
   Berikan 2-3 alternatif murah serta mudah didapat di warung lokal (misal: "Sawi hijau dapat diganti kol atau bayam", "Telur dapat diganti dengan tahu atau tempe potong dadu").
6. Persiapan Sebelum Masak Lengkap (preparationSteps):
   Wajib memberikan daftar langkah persiapan konkret sebelum mulai memasak. Harus memuat:
   - Mencuci bahan yang perlu dibersihkan.
   - Memotong bahan sesuai kebutuhan serta ukuran potongannya.
   - Menyiapkan alat masak yang dipilih.
   - Menakar bumbu dasar.
   - Memastikan kondisi fisik bahan makanan belum melewati tanggal kedaluwarsa.
   - Jika memakai bahan yang berstatus hampir kedaluwarsa ("Segera Dipakai"), tambahkan catatan penting agar mengecek aroma, warna, dan teksturnya sebelum dimasukkan ke wadah masak.
7. Langkah Memasak Lengkap dan Jelas (cookingSteps):
   Sajikan langkah-langkah secara terperinci. JANGAN memotong langkah masakan dengan kalimat "langkah lainnya"! Wajib sediakan 5 sampai 8 langkah memasak lengkap secara berurutan. Setiap langkah harus memuat tindakan jelas, perkiraan durasi/waktu, tingkat panas api (misal api kecil, api sedang) jika merebus/menumis di kompor, apa yang harus diawasi/diwaspadai saat itu, serta penjelasan ramah pemula.
8. Porsi & Estimasi Gizi (nutritionEstimate):
   Berikan estimasi kalori (calories), protein, karbohidrat (carbs), lemak (fat), serat (fiber), dan natrium (sodium). Wajib sertakan disclaimer pada bidang 'note' nutritionEstimate: "Estimasi gizi bersifat perkiraan berdasarkan bahan yang dimasukkan, bukan pengganti saran ahli gizi."
9. Potong Stok (stockDeductionEstimate):
   Berikan daftar bahan dari stok aktif anak kos yang akan dipakai/dikurangi beserta estimasi nominal nominal kuantitasnya (misal: name: "Telur Ayam Negeri", quantity: 1, unit: "butir"). Pastikan bidang 'name' ini cocok persis dengan salah satu nama bahan dari daftar tersedia di atas agar algoritma web dapat mencocokkannya saat user memilih masak ini.

Sajikan keluran Anda dalam format JSON array berisi tepat 3 objek yang mengikuti schema yang ditentukan.`;

  try {
    if (aiClient) {
      console.log('Generating recipe recommendations using server-side Gemini 3.5...');
      const response = await aiClient.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING, description: 'Nama Resep' },
                description: { type: Type.STRING, description: 'Deskripsi singkat' },
                whySuitable: { type: Type.STRING, description: 'Alasan resep cocok dengan kondisi stok kos' },
                toolsNeeded: { type: Type.ARRAY, items: { type: Type.STRING }, description: 'Alat masak yang dibutuhkan' },
                ingredientsUsed: { type: Type.ARRAY, items: { type: Type.STRING }, description: 'Bahan-bahan saku dari stok dapur yang terpakai' },
                spicesUsed: { type: Type.ARRAY, items: { type: Type.STRING }, description: 'Bumbu bumbu yang digunakan' },
                optionalIngredients: { type: Type.ARRAY, items: { type: Type.STRING }, description: 'Bahan tambahan alternatif opsional' },
                preparationSteps: { type: Type.ARRAY, items: { type: Type.STRING }, description: 'Langkah persiapan sebelum memasak lengkap' },
                cookingSteps: { type: Type.ARRAY, items: { type: Type.STRING }, description: 'Langkah memasak lengkap, 5-8 langkah, tanpa tersembunyi' },
                timeBreakdown: {
                  type: Type.OBJECT,
                  properties: {
                    preparation: { type: Type.STRING },
                    cooking: { type: Type.STRING },
                    total: { type: Type.STRING }
                  },
                  required: ['preparation', 'cooking', 'total']
                },
                difficultyExplanation: { type: Type.STRING, description: 'Penjelasan tingkat kesulitan pemula ala anak kos' },
                substitutions: { type: Type.ARRAY, items: { type: Type.STRING }, description: 'Substitusi alternatif bahan hemat' },
                mistakesToAvoid: { type: Type.ARRAY, items: { type: Type.STRING }, description: '2-3 kesalahan yang wajib dihindari' },
                kosTips: { type: Type.STRING, description: 'Tips hemat anak kos' },
                stockDeductionEstimate: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING, description: 'Nama persis bahan di stok' },
                      quantity: { type: Type.NUMBER, description: 'Jumlah yang dikurangi dari persediaan' },
                      unit: { type: Type.STRING, description: 'Satuan unit dari bahan' }
                    },
                    required: ['name', 'quantity', 'unit']
                  }
                },
                nutritionEstimate: {
                  type: Type.OBJECT,
                  properties: {
                    calories: { type: Type.STRING },
                    protein: { type: Type.STRING },
                    carbs: { type: Type.STRING },
                    fat: { type: Type.STRING },
                    fiber: { type: Type.STRING },
                    sodium: { type: Type.STRING },
                    note: { type: Type.STRING }
                  },
                  required: ['calories', 'protein', 'carbs', 'fat', 'note']
                }
              },
              required: [
                'title', 'description', 'whySuitable', 'toolsNeeded', 'ingredientsUsed', 'spicesUsed', 
                'optionalIngredients', 'preparationSteps', 'cookingSteps', 'timeBreakdown', 
                'difficultyExplanation', 'substitutions', 'mistakesToAvoid', 'kosTips', 
                'stockDeductionEstimate', 'nutritionEstimate'
              ]
            }
          }
        }
      });

      const responseText = response.text;
      if (responseText) {
        const parsed = JSON.parse(responseText.trim());
        const mapped = parsed.map((item: any, idx: number) => ({
          id: `rec-ai-${Date.now()}-${idx}`,
          createdAt: new Date().toISOString(),
          source: 'web',
          saved: false,
          ...item
        }));
        return res.json({ success: true, recipes: mapped, aiUsed: true });
      }
    }
  } catch (err) {
    console.warn('Gemini 3.5 generate content failed, using fallback engine...', err);
  }

  // Smart Rules-based Fallback Recipes recommendations with all 16 properties completely filled:
  console.log('Utilizing rules-based local chef generator...');
  return res.json({ success: true, recipes: defaultRecipesPool, aiUsed: false });
  const fallbackRecipesList = [
    {
      id: `rec-fb-1-${Date.now()}`,
      createdAt: new Date().toISOString(),
      title: 'Nasi Goreng Telur Sederhana ala Anak Kos',
      description: 'Nasi goreng praktis menggunakan sisa bumbu dapur dan telur ayam segar dari stok kulkas Anda.',
      cookingMode: 'Kompor Portable',
      portion: '1 Porsi',
      cookingTime: '15 Menit',
      difficulty: 'Mudah',
      ingredientsUsed: ['Telur Ayam Negeri', 'Nasi'],
      spicesUsed: ['Bawang Putih', 'Bawang Merah', 'Kecap Manis', 'Garam'],
      excludedIngredients: [],
      whySuitable: 'Resep ini memanfaatkan nasi porsi biasa dan telur ayam aktif dari persediaan saku kamar kos Anda.',
      toolsNeeded: ['Teflon', 'Spatula', 'Kompor Portable'],
      optionalIngredients: ['Sosis', 'Bakso', 'Daun Bawang'],
      preparationSteps: [
        'Kupas dan cincang halus 1 siung bawang putih dan 2 siung bawang merah.',
        'Kocok 1 butir Telur Ayam Negeri di dalam mangkuk kecil bersama sejumput garam.',
        'Siapkan 1 piring nasi dingin beserta alat teflon dan spatula di dekat kompor.',
        'Pastikan telur bersih dari kotoran luar sebelum dipecahkan.'
      ],
      cookingSteps: [
        'Panaskan 1 sendok makan minyak goreng di atas teflon menggunakan api kecil selama 30 detik.',
        'Masukkan bawang putih dan bawang merah cincang, tumis selama 1-2 menit hingga harum dan berwarna kekuningan. Pastikan tidak gosong.',
        'Geser bumbu ke pinggir teflon, tuang telur kocok lalu orak-arik hingga setengah matang selama 1 menit.',
        'Masukkan nasi putih, lalu besarkan api menjadi api sedang. Aduk rata nasi dengan telur dan bawang selama 2 menit.',
        'Tambahkan 1 sendok makan kecap manis, garam, dan penyedap secukupnya. Aduk rata selama 2 menit hingga bumbu meresap seutuhnya.',
        'Koreksi rasa nasi goreng, jika sudah pas sesuai lidah langsung matikan api kompor.',
        'Pindahkan nasi goreng telur hangat ke atas piring saji, santap selagi hangat.'
      ],
      timeBreakdown: {
        preparation: '5 menit',
        cooking: '10 menit',
        total: '15 menit'
      },
      difficultyExplanation: 'Mudah: Cocok untuk pemula, hanya memerlukan teknik penumisan bawang dasar dan orak-arik telur.',
      substitutions: [
        'Nasi dingin bisa menggunakan nasi hangat yang dikipasi terlebih dahulu.',
        'Telur dapat diganti potongan tahu atau sate bakso curah.'
      ],
      mistakesToAvoid: [
        'Jangan gunakan api terlalu besar di awal agar bawang putih cincang tidak pahit dan hitam.',
        'Hindari menggunakan nasi yang terlalu lembek agar tekstur nasi goreng tidak menggumpal.'
      ],
      kosTips: 'Gunakan nasi dingin/kemarin agar tekstur nasi goreng lebih kesat, gembur, dan bumbu merata meresap sempurna.',
      stockDeductionEstimate: [
        { name: 'Telur Ayam Negeri', quantity: 1, unit: 'butir' },
        { name: 'Nasi', quantity: 1, unit: 'piring' }
      ],
      nutritionEstimate: {
        calories: '380 kcal',
        protein: '11g',
        carbs: '48g',
        fat: '14g',
        fiber: '1g',
        sodium: '420mg',
        note: 'Estimasi gizi bersifat perkiraan berdasarkan bahan yang dimasukkan, bukan pengganti saran ahli gizi.'
      },
      source: 'web',
      saved: false
    },
    {
      id: `rec-fb-2-${Date.now()}`,
      createdAt: new Date().toISOString(),
      title: 'Indomie Sawi Telur Nyemek',
      description: 'Mi instan kuah tebal gurih dikombinasikan dengan telur rebus setengah matang dan sawi segar.',
      cookingMode: 'Kompor Portable',
      portion: '1 Porsi',
      cookingTime: '10 Menit',
      difficulty: 'Sangat Mudah',
      ingredientsUsed: ['Indomie Goreng Aceh', 'Telur Ayam Negeri', 'Sayur Sawi Hijau'],
      spicesUsed: ['Bumbu bawaan mi', 'Cabe rawit iris jika suka'],
      excludedIngredients: [],
      whySuitable: 'Resep super hemat menggunakan mi favorit anak kos dan sisa sawi hijau di kulkas Anda.',
      toolsNeeded: ['Panci Kecil', 'Garpu', 'Kompor Portable'],
      optionalIngredients: ['Irisan sosis', 'Taburan bawang goreng', 'Bakso'],
      preparationSteps: [
        'Cuci bersih sayur sawi hijau di air mengalir, lalu potong-potong berukuran 3 cm.',
        'Siapkan panci kecil berisi 400ml air bersih di atas kompor.',
        'Buka kemasan Indomie Goreng Aceh dan persiapkan bumbunya langsung di dalam piring saji.'
      ],
      cookingSteps: [
        'Rebus air di dalam panci menggunakan api sedang hingga mendidih penuh (sekitar 3 menit).',
        'Masukkan sayur sawi hijau yang sudah dipotong bersama mi instan. Masak selama 2-3 menit.',
        'Pecahkan 1 butir Telur Ayam Negeri langsung ke tengah kuah rebusan mi, biarkan matang meresap selama 2 menit.',
        'Kecilkan api kompor ke api paling kecil, aduk perlahan agar kuah mengental menyatu dengan rebusan telur hangat.',
        'Matikan api kompor portable setelah tingkat kematangan mi dirasa kenyal dan pas.',
        'Tuangkan mi instan, sayur sawi, telur, beserta sedikit sisa air rebusannya ke piring yang sudah diberi bumbu, aduk rata lalu hidangkan.'
      ],
      timeBreakdown: {
        preparation: '3 menit',
        cooking: '7 menit',
        total: '10 menit'
      },
      difficultyExplanation: 'Super mudah: Sangat aman bagi pemula total, hanya merebus bahan di panci air mendidih.',
      substitutions: [
        'Indomie Goreng Aceh bisa diganti rasa mi goreng lain atau mi kuah kuah pedas.',
        'Telur Ayam bisa diganti dengan bakso ikan atau sosis potongan.'
      ],
      mistakesToAvoid: [
        'Jangan merebus mi terlalu lama agar teksturnya tidak terlalu lembek dan melar.',
        'Jika telur berbau kurang segar saat dipecahkan, segera ganti dengan stok telur lainnya.'
      ],
      kosTips: 'Aduk perlahan bagian kuning telur mendekati akhir rebusan untuk menciptakan kuah nyemek yang super kental dan creamy.',
      stockDeductionEstimate: [
        { name: 'Indomie Goreng Aceh', quantity: 1, unit: 'bungkus' },
        { name: 'Telur Ayam Negeri', quantity: 1, unit: 'butir' },
        { name: 'Sayur Sawi Hijau', quantity: 0.5, unit: 'ikat' }
      ],
      nutritionEstimate: {
        calories: '490 kcal',
        protein: '14g',
        carbs: '58g',
        fat: '19g',
        fiber: '2.5g',
        sodium: '890mg',
        note: 'Estimasi gizi bersifat perkiraan berdasarkan bahan yang dimasukkan, bukan pengganti saran ahli gizi.'
      },
      source: 'web',
      saved: false
    },
    {
      id: `rec-fb-3-${Date.now()}`,
      createdAt: new Date().toISOString(),
      title: 'Sayur Sop Wortel & Sosis Hangat',
      description: 'Sop sederhana berkuah kaldu bening dengan isian potongan wortel sosis yang segar berenergi.',
      cookingMode: 'Kompor Portable',
      portion: '2 Porsi',
      cookingTime: '20 Menit',
      difficulty: 'Mudah',
      ingredientsUsed: ['Sayur Wortel Segar', 'Sosis', 'Telur Ayam Negeri'],
      spicesUsed: ['Bawang putih geprek', 'Garam', 'Penyedap rasa', 'Merica bubuk'],
      excludedIngredients: [],
      whySuitable: 'Sop sayur hangat tinggi vitamin A dan kaldu yang meningkatkan nafsu makan saat cuaca dingin.',
      toolsNeeded: ['Panci Sedang', 'Pisau', 'Talenan', 'Kompor Portable'],
      optionalIngredients: ['Daun bawang', 'Bawang goreng', 'Kentang'],
      preparationSteps: [
        'Kupas kulit luar sayur wortel segar, cuci bersih lalu potong bulat tipis setebal 0.5 cm.',
        'Potong iris menyerong sosis menjadi potongan kecil-kecil.',
        'Geprek hancur 2 siung bawang putih segar.',
        'Siapkan panci sedang berisi 500ml air di atas kompor portable.'
      ],
      cookingSteps: [
        'Panaskan air di dalam panci di atas api sedang hingga mendidih sempurna (sekitar 4 menit).',
        'Masukkan geprekan bawang putih kering ke dalam kuah sop agar kaldu harum mewangi.',
        'Masukkan irisan sayur wortel terlebih dahulu karena wortel memiliki tekstur keras, rebus selama 5 menit.',
        'Masukkan sosis potongan serta tambahkan garam, merica bubuk, dan penyedap secukupnya ke panci.',
        'Pecahkan telur ayam lalu masukkan perlahan ke kuah sop hangat jika ingin rasa kaldu sop ekstra gurih kaya protein.',
        'Kecilkan api lalu koreksi rasa kuah bening sop. Rebus 2-3 menit hingga wortel empuk sepenuhnya.',
        'Matikan api kompor portable Anda, angkat panci dan tuang sayur sop ke dalam mangkuk hangat.'
      ],
      timeBreakdown: {
        preparation: '5 menit',
        cooking: '15 menit',
        total: '20 menit'
      },
      difficultyExplanation: 'Mudah: Hanya membutuhkan pemotongan sayur sederhana dan perebusan bertahap dari bahan keras ke lunak.',
      substitutions: [
        'Sayur wortel segar bisa diganti kentang kubus atau kembang kol.',
        'Sosis saku bisa diganti bakso sapi atau potongan dada ayam.'
      ],
      mistakesToAvoid: [
        'Jangan memasukkan wortel bersama sosis sekalian di awal agar sosis tidak terlalu mengembang hancur sementara wortel masih keras.',
        'Jangan menggunakan api terlalu besar agar kuah kuah sop bening tidak menyusut terlalu cepat.'
      ],
      kosTips: 'Taburkan sedikit irisan daun bawang cincang kering sesaat sebelum disajikan agar kuah semakin wangi menggugah selera makan.',
      stockDeductionEstimate: [
        { name: 'Sayur Wortel Segar', quantity: 1, unit: 'pcs' },
        { name: 'Sosis', quantity: 2, unit: 'pcs' },
        { name: 'Telur Ayam Negeri', quantity: 1, unit: 'butir' }
      ],
      nutritionEstimate: {
        calories: '220 kcal',
        protein: '9g',
        carbs: '16g',
        fat: '11g',
        fiber: '3g',
        sodium: '400mg',
        note: 'Estimasi gizi bersifat perkiraan berdasarkan bahan yang dimasukkan, bukan pengganti saran ahli gizi.'
      },
      source: 'web',
      saved: false
    }
  ];

  res.json({ success: true, recipes: fallbackRecipesList, aiUsed: false });
});

app.post('/api/user/:profileId/recipes/save', (req, res) => {
  const { recipe } = req.body;
  if (!recipe) {
    return res.status(400).json({ error: 'Recipe object required' });
  }

  // Toggle or save
  const existing = recipes.find((r) => r.title.toLowerCase() === recipe.title.toLowerCase());
  if (existing) {
    existing.saved = !existing.saved;
    res.json({ success: true, message: existing.saved ? 'Resep disimpan!' : 'Simpan resep dibatalkan', recipes });
  } else {
    const toSave: Recipe = {
      ...recipe,
      id: `rec-saved-${Date.now()}`,
      saved: true,
      createdAt: new Date().toISOString()
    };
    recipes.push(toSave);
    res.json({ success: true, message: 'Resep disimpan ke Buku Resep!', recipes });
  }
});

// Cooking action endpoint: Reduces stock
app.post('/api/user/:profileId/recipes/cook', (req, res) => {
  const { ingredientNames, quantitiesReductions, recipeTitle, recipe } = req.body;
  const logs: string[] = [];

  if (ingredientNames && quantitiesReductions) {
    ingredientNames.forEach((nameUsed: string, idx: number) => {
      const amt = Number(quantitiesReductions[idx] || 1);
      
      // Match loosely
      let ingredient = bahanMakanan.find((bm) => bm.name.toLowerCase() === nameUsed.toLowerCase());
      if (!ingredient) {
        ingredient = bahanMakanan.find((bm) => 
          bm.name.toLowerCase().includes(nameUsed.toLowerCase()) || 
          nameUsed.toLowerCase().includes(bm.name.toLowerCase())
        );
      }

      if (ingredient && ingredient.quantity > 0) {
        const oldQty = ingredient.quantity;
        const amtToSub = Math.min(ingredient.quantity, amt);
        ingredient.quantity = Math.max(0, ingredient.quantity - amtToSub);
        updateIngredientStatus(ingredient);
        logs.push(`Mengurangi bahan "${ingredient.name}" dari ${oldQty} menjadi ${ingredient.quantity} ${ingredient.unit}.`);
      }
    });

    const fullRecipe = recipe || {};
    // Add recipe title to history list
    const recipeHistoryItem: Recipe = {
      id: `rec-hist-${Date.now()}`,
      createdAt: new Date().toISOString(),
      title: fullRecipe.title || recipeTitle || 'Masakan Custom',
      description: fullRecipe.description || 'Telah dimasak langsung dari dasbor bahan makanan.',
      cookingMode: fullRecipe.cookingMode || 'Dapur Kos',
      portion: fullRecipe.portion || '1 Porsi',
      cookingTime: fullRecipe.cookingTime || '10 Menit',
      difficulty: fullRecipe.difficulty || 'Praktis',
      ingredientsUsed: fullRecipe.ingredientsUsed || ingredientNames,
      spicesUsed: fullRecipe.spicesUsed || [],
      excludedIngredients: fullRecipe.excludedIngredients || [],
      whySuitable: fullRecipe.whySuitable || '',
      toolsNeeded: fullRecipe.toolsNeeded || [],
      optionalIngredients: fullRecipe.optionalIngredients || [],
      preparationSteps: fullRecipe.preparationSteps || [],
      cookingSteps: fullRecipe.cookingSteps || ['Telah dimasak sesuai instruksi.'],
      kosTips: fullRecipe.kosTips || 'Selamat menikmati hasil kreasi dapur kos Anda!',
      timeBreakdown: fullRecipe.timeBreakdown || { preparation: '5 menit', cooking: '5 menit', total: '10 menit' },
      difficultyExplanation: fullRecipe.difficultyExplanation || '',
      substitutions: fullRecipe.substitutions || [],
      mistakesToAvoid: fullRecipe.mistakesToAvoid || [],
      stockDeductionEstimate: fullRecipe.stockDeductionEstimate || [],
      nutritionEstimate: fullRecipe.nutritionEstimate || {
        calories: '240 kkal',
        protein: '6 g',
        carbs: '38 g',
        fat: '7 g',
        fiber: '2 g',
        sodium: '450 mg',
        note: 'Estimasi gizi perkiraan.'
      },
      source: 'web',
      saved: false
    };
    recipes.unshift(recipeHistoryItem);
  }

  res.json({ success: true, message: 'Masak Berhasil! Bahan makanan otomatis dikurangi di dapur.', logs, bahanMakanan, recipes });
});


// ===============================================
// —— KOSANKU TELEGRAM BOT CONNECTOR ENGINE ——
// ===============================================

// Real or Simulated Telegram connection trigger
app.post('/api/telegram/connect', (req, res) => {
  const { pairingCode, username, chatId } = req.body;
  
  if (!pairingCode) {
    return res.status(400).json({ error: 'Kode pairing wajib diisi.' });
  }

  const normalizedCode = pairingCode.toUpperCase().trim();
  if (normalizedCode === pendingTelegramPairingCode) {
    const cid = chatId || `ts-chat-${Date.now()}`;
    const uname = username || 'anak_kos_premium';

    const newConn: TelegramConnection = {
      id: `tc-${Date.now()}`,
      userProfileId: 'anak-kos-1',
      chatId: String(cid),
      username: uname,
      connectedAt: new Date().toISOString(),
      status: 'connected'
    };

    telegramConnections.push(newConn);
    res.json({ success: true, message: `Berhasil tersambung dengan akun Telegram @${uname}!`, connection: newConn, telegramConnections });
  } else {
    res.status(400).json({ error: 'Kode pairing tidak valid atau kedaluwarsa. Silakan periksa dasbor AturAja.' });
  }
});

// Configure real Telegram webhook
app.post('/api/telegram/set-webhook', async (req, res) => {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
  
  if (!botToken) {
    return res.status(403).json({ error: 'TELEGRAM_BOT_TOKEN is not configured in environment.' });
  }

  try {
    const { webhookUrl } = req.body;
    const targetUrl = webhookUrl || `https://${req.get('host')}/api/telegram/webhook`;
    
    let setWebhookUrl = `https://api.telegram.org/bot${botToken}/setWebhook?url=${encodeURIComponent(targetUrl)}`;
    
    if (webhookSecret) {
      setWebhookUrl += `&secret_token=${encodeURIComponent(webhookSecret)}`;
    }
    
    const setupResponse = await fetch(setWebhookUrl);
    const setupData = await setupResponse.json();

    if (setupData.ok) {
      res.json({ success: true, message: 'Webhook bot Telegram berhasil dikonfigurasi di server!', response: setupData });
    } else {
      res.status(400).json({ error: 'Gagal mengonfigurasi webhook dengan API Telegram.', details: setupData });
    }
  } catch (err: any) {
    res.status(500).json({ error: 'Terjadi kegagalan komunikasi konektivitas ke server Telegram.', message: err.message });
  }
});

// —— TELEGRAM BOT LEXICON AND STATE MANAGEMENT ——
const foodVocabulary = [
  'telur', 'mie', 'indomie', 'nasi', 'beras', 'tempe', 'tahu', 'ayam', 'ikan', 'daging',
  'sawi', 'bayam', 'kangkung', 'wortel', 'kol', 'cabai', 'cabe', 'bawang', 'tomat', 'timun',
  'kentang', 'kecap', 'saus', 'garam', 'gula', 'minyak', 'susu', 'kopi', 'teh', 'roti'
];

let telegramPendingActions: Record<string, any> = {};

function detectCategoryForIngredient(name: string): string {
  const n = name.toLowerCase();
  if (n.includes('telur') || n.includes('ayam') || n.includes('daging') || n.includes('ikan') || n.includes('tempe') || n.includes('tahu') || n.includes('protein')) {
    return 'Protein';
  }
  if (n.includes('sawi') || n.includes('bayam') || n.includes('kangkung') || n.includes('wortel') || n.includes('kol') || n.includes('tomat') || n.includes('timun') || n.includes('kentang')) {
    return 'Sayur';
  }
  if (n.includes('indomie') || n.includes('mie') || n.includes('pop mie')) {
    return 'Makanan Instan';
  }
  if (n.includes('nasi') || n.includes('beras') || n.includes('roti') || n.includes('karbohidrat')) {
    return 'Karbohidrat';
  }
  if (n.includes('cabai') || n.includes('cabe') || n.includes('bawang') || n.includes('kecap') || n.includes('saus') || n.includes('garam') || n.includes('gula') || n.includes('bumbu')) {
    return 'Bumbu';
  }
  if (n.includes('susu') || n.includes('kopi') || n.includes('teh')) {
    return 'Minuman';
  }
  if (n.includes('minyak')) {
    return 'Bahan Pokok';
  }
  return 'Lainnya';
}

function detectCategoryForKosItem(name: string): string {
  const n = name.toLowerCase();
  if (['lemari', 'meja', 'kursi', 'rak', 'kasur', 'laci', 'jemuran', 'sofa', 'karpet', 'cermin'].some(kw => n.includes(kw))) {
    return 'Furnitur';
  }
  if (['kipas', 'charger', 'lampu', 'rice cooker', 'setrika', 'terminal', 'kabel', 'dispenser', 'tv', 'pompa', 'catokan'].some(kw => n.includes(kw))) {
    return 'Elektronik';
  }
  if (['sabun', 'sampo', 'shampoo', 'sikat gigi', 'pasta gigi', 'handuk', 'odol', 'sabun mandi', 'sabun cuci muka', 'skincare', 'deodoran'].some(kw => n.includes(kw))) {
    return 'Alat Mandi & Perawatan';
  }
  if (['bantal', 'guling', 'sprei', 'selimut', 'sarung bantal', 'bedcover'].some(kw => n.includes(kw))) {
    return 'Alat Tidur';
  }
  if (['piring', 'gelas', 'sendok', 'garpu', 'mangkuk', 'centong', 'mug', 'botol minum', 'sedotan'].some(kw => n.includes(kw))) {
    return 'Alat Makan';
  }
  if (['panci', 'teflon', 'spatula', 'kompor', 'pisau', 'wajan', 'talenan', 'saringan'].some(kw => n.includes(kw))) {
    return 'Alat Masak';
  }
  if (['detergen', 'pel', 'sapu', 'pewangi', 'lap', 'sikat wc', 'kapur barus', 'pengharum', 'kamper', 'sabun cuci', 'pengki', 'tempat sampah'].some(kw => n.includes(kw))) {
    return 'Kebersihan';
  }
  if (['gembok', 'kunci', 'gantungan', 'paku', 'solatip', 'lakban', 'lem'].some(kw => n.includes(kw))) {
    return 'Perkakas & Lain-lain';
  }
  if (['parfum', 'make up', 'kosmetik', 'sisir'].some(kw => n.includes(kw))) {
    return 'Kecantikan';
  }
  if (['tas', 'sepatu', 'baju', 'celana', 'kaos', 'jaket', 'topi'].some(kw => n.includes(kw))) {
    return 'Pakaian & Aksesoris';
  }
  return 'Lainnya';
}

function getExpiryAndStorage(itemName: string, category: string, msgText: string) {
  const textLower = msgText.toLowerCase();
  const brandNewDate = new Date();
  
  let storageType = 'Kulkas';
  let days = 7;
  
  const isTanpaKulkas = textLower.includes('tanpa kulkas') || textLower.includes('rak') || textLower.includes('lemari') || textLower.includes('suhu ruang');
  
  if (isTanpaKulkas) {
    storageType = 'Suhu Ruang';
  } else {
    if (category === 'Protein' || category === 'Sayur' || category === 'Buah') {
      storageType = 'Kulkas';
    } else {
      storageType = 'Lemari/Rak';
    }
  }
  
  const itemL = itemName.toLowerCase();
  if (category === 'Sayur' || itemL.includes('sawi') || itemL.includes('bayam') || itemL.includes('kangkung') || itemL.includes('kol') || itemL.includes('wortel')) {
    if (storageType === 'Suhu Ruang') {
      days = 3;
    } else {
      days = 7;
    }
  } else if (category === 'Buah') {
    if (storageType === 'Suhu Ruang') {
      days = 3;
    } else {
      days = 7;
    }
  } else if (itemL.includes('telur')) {
    if (storageType === 'Kulkas') {
      days = 14;
    } else {
      days = 7;
    }
  } else if (category === 'Protein' || itemL.includes('ayam') || itemL.includes('daging') || itemL.includes('ikan') || itemL.includes('tempe') || itemL.includes('tahu')) {
    if (storageType === 'Suhu Ruang') {
      days = 1;
    } else {
      days = 4;
    }
  } else if (category === 'Makanan Instan' || itemL.includes('mie') || itemL.includes('indomie')) {
    storageType = 'Lemari/Rak';
    days = 30;
  } else if (category === 'Bumbu' || itemL.includes('bumbu') || itemL.includes('kecap') || itemL.includes('garam') || itemL.includes('gula')) {
    storageType = 'Lemari/Rak';
    days = 30;
  } else if (itemL.includes('beras') || category === 'Beras' || itemL.includes('nasi') || category === 'Karbohidrat') {
    storageType = 'Lemari/Rak';
    days = 30;
  } else {
    if (storageType === 'Suhu Ruang') {
      days = 3;
    } else if (storageType === 'Kulkas') {
      days = 7;
    } else {
      days = 30;
    }
  }
  
  brandNewDate.setDate(brandNewDate.getDate() + days);
  const expiryDateSuggestion = brandNewDate.toISOString().split('T')[0];
  
  return { storageType, expiryDateSuggestion };
}

function parsePriceAndQuantity(text: string) {
  const textLower = text.toLowerCase().trim();
  
  const numRegex = /\b(\d+(?:\.\d+)?)\s*(ribu|rb|jt|juta|k)?\b/gi;
  const matches: { value: number; originalStr: string; index: number; nextWord: string; prevWord: string }[] = [];
  
  let match;
  while ((match = numRegex.exec(textLower)) !== null) {
    let val = parseFloat(match[1].replace(/\./g, ''));
    const suffix = (match[2] || '').toLowerCase();
    if (suffix === 'ribu' || suffix === 'rb' || suffix === 'k') {
      if (val < 1000) val *= 1000;
    } else if (suffix === 'juta' || suffix === 'jt') {
      if (val < 1000) val *= 1000000;
      else if (val < 1000000) val = (val / 1000) * 1000000;
    }
    
    const index = match.index;
    const originalStr = match[0];
    
    const beforePart = textLower.substring(0, index).trim();
    const beforeWords = beforePart.split(/\s+/);
    const prevWord = beforeWords[beforeWords.length - 1] || '';
    
    const afterPart = textLower.substring(index + originalStr.length).trim();
    const afterWords = afterPart.split(/\s+/);
    const nextWord = afterWords[0] || '';
    
    matches.push({
      value: val,
      originalStr,
      index,
      nextWord,
      prevWord
    });
  }
  
  let price: number | null = null;
  let quantity: number | null = null;
  let unit: string = 'pcs';
  
  const units = ['butir', 'pcs', 'ikat', 'bungkus', 'kg', 'gram', 'gr', 'g', 'pack', 'buah', 'biji', 'lembar', 'botol', 'kaleng', 'kotak', 'liter', 'ml'];
  const priceKeywords = ['harga', 'seharga', 'rp', 'bayar', 'biaya'];
  
  const usedIndices = new Set<number>();
  
  for (let i = 0; i < matches.length; i++) {
    const m = matches[i];
    if (units.includes(m.nextWord)) {
      quantity = m.value;
      unit = m.nextWord;
      usedIndices.add(i);
      break;
    }
  }
  
  for (let i = 0; i < matches.length; i++) {
    if (usedIndices.has(i)) continue;
    const m = matches[i];
    if (priceKeywords.includes(m.prevWord) || m.prevWord.endsWith('rp') || priceKeywords.includes(m.nextWord)) {
      price = m.value;
      usedIndices.add(i);
      break;
    }
  }
  
  const remaining = matches.filter((_, idx) => !usedIndices.has(idx));
  if (remaining.length > 0) {
    if (price === null && quantity === null) {
      if (remaining.length >= 2) {
        const sorted = [...remaining].sort((a, b) => b.value - a.value);
        price = sorted[0].value;
        quantity = sorted[1].value;
        const qtyMatch = remaining.find(m => m.value === quantity);
        if (qtyMatch && qtyMatch.nextWord && !priceKeywords.includes(qtyMatch.nextWord)) {
          unit = qtyMatch.nextWord;
        }
      } else {
        if (remaining[0].value >= 500) {
          price = remaining[0].value;
        } else {
          quantity = remaining[0].value;
          if (remaining[0].nextWord) {
            unit = remaining[0].nextWord;
          }
        }
      }
    } else if (price === null) {
      price = remaining[0].value;
    } else if (quantity === null) {
      quantity = remaining[0].value;
      if (remaining[0].nextWord) {
        unit = remaining[0].nextWord;
      }
    }
  }
  
  return { price, quantity, unit };
}

function normalizeItemName(name: string): string {
  const n = name.toLowerCase().trim();
  const map: Record<string, string> = {
    'sepatuh': 'Sepatu',
    'sepatuu': 'Sepatu',
    'sendall': 'Sandal',
    'sandal jepid': 'Sandal Jepit',
    'hedset': 'Headset',
    'kipaz': 'Kipas',
    'lemarii': 'Lemari',
    'mejaa': 'Meja',
    'kompoor': 'Kompor',
    'ricecooker': 'Rice Cooker',
    'rice kuker': 'Rice Cooker',
    'telor': 'Telur',
    'tlor': 'Telur',
    'sawi hijaw': 'Sawi Hijau',
    'indomi': 'Indomie',
    'mi instan': 'Mie Instan',
    'mie goreng': 'Mie Instan'
  };
  if (map[n]) return map[n];
  // Basic capitalization
  return n.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

function extractItemName(text: string): string {
  let clean = text;
  
  // Remove known verbs and pronouns
  clean = clean.replace(/\b(?:aku|saya|kamu|tolong|coba|bantu|ingin|mau|pengen|rencana|kepikiran)\b/gi, '');
  clean = clean.replace(/\b(?:membeli|beli|belikan|catat|tambah|masukkan|simpan|jadikan)\b/gi, '');
  clean = clean.replace(/\b(?:bahan|barang)\b/gi, '');
  clean = clean.replace(/\b(?:sebanyak|seharga|dengan|harga|total|rp|rupiah|sebesar|jadi|buat|senilai)\b/gi, '');
  clean = clean.replace(/\d+/g, '');
  
  const units = ['butir', 'pcs', 'ikat', 'bungkus', 'kg', 'gram', 'gr', 'g', 'pack', 'buah', 'biji', 'lembar', 'botol', 'kaleng', 'kotak', 'liter', 'ml'];
  units.forEach(unit => {
    clean = clean.replace(new RegExp(`\\b${unit}\\b`, 'gi'), '');
  });
  
  clean = clean.replace(/\b\d+(?:\.\d+)?\s*(?:ribu|rb|jt|juta|k)?\b/gi, '');
  clean = clean.replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, '');
  clean = clean.replace(/\s+/g, ' ').trim();
  
  // Filter out short leftovers like 'ke', 'di', 'ini', 'itu'
  clean = clean.split(' ').filter(w => !['ke', 'di', 'ini', 'itu', 'untuk'].includes(w.toLowerCase())).join(' ');
  
  if (clean) {
    clean = clean.split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()).join(' ');
  }
  
  return normalizeItemName(clean);
}

function parseTelegramIntent(message: string): string {
  const msgLower = message.toLowerCase().trim();
  
  if (msgLower.startsWith('/connect')) return 'connect';
  if (msgLower === '/start' || msgLower === '/help' || msgLower === 'bantuan' || msgLower === 'menu') return 'help';
  if (msgLower === 'saldo' || msgLower === 'dompet' || msgLower === 'sisa uang' || msgLower === 'keuangan' || msgLower.includes('saldo saya')) return 'check_balance';
  if (msgLower.includes('cek bahan') || msgLower.includes('cek stok') || msgLower.includes('stok bahan') || msgLower === 'cek makanan') return 'check_expiring_ingredients';
  if (msgLower.includes('buat resep') || msgLower.includes('resep') || msgLower.includes('masak apa')) return 'generate_recipe';
  if (msgLower === 'batal' || msgLower === 'hapus transaksi' || msgLower.includes('hapus transaksi terakhir')) return 'delete_last_transaction';
  
  // New Intents
  if (msgLower.includes('mau beli') || msgLower.includes('ingin beli') || msgLower.includes('ingin membeli') || msgLower.includes('pengen beli') || msgLower.includes('rencana beli') || msgLower.includes('kepikiran beli') || msgLower.includes('apakah aman beli') || msgLower.includes('aman ga beli') || msgLower.includes('worth it ga') || msgLower.includes('oke ga buat budget') || msgLower.includes('gimana kalau beli') || msgLower.includes('boleh ga beli')) return 'purchase_consideration';
  if (msgLower.includes('setor tabungan') || msgLower.includes('sisihkan') || msgLower.includes('masukin ke') || msgLower.includes('tambah tabungan') || msgLower.includes('tabung')) return 'saving_deposit';
  if (msgLower.includes('tarik tabungan') || msgLower.includes('ambil dana') || msgLower.includes('cairkan tabungan') || msgLower.includes('ambil dari celengan')) return 'saving_withdraw';

  if (msgLower.startsWith('tambah bahan') || msgLower.includes('tambah bahan')) return 'add_food_ingredient';
  if (msgLower.startsWith('tambah barang') || msgLower.includes('tambah barang')) return 'add_kos_item';
  
  if (msgLower.includes('beli') || msgLower.startsWith('beli')) {
    const hasFoodKeyword = foodVocabulary.some(keyword => {
      const regex = new RegExp(`\\b${keyword}\\b`, 'i');
      return regex.test(msgLower) || msgLower.includes(keyword);
    });
    if (hasFoodKeyword) {
      return 'purchase_food_ingredient';
    } else {
      return 'purchase_kos_item';
    }
  }

  if (msgLower.includes('pemasukan') || msgLower.includes('dapat uang') || msgLower.includes('gaji') || msgLower.includes('dapet') || msgLower.includes('freelance masuk') || msgLower.includes('transfer masuk')) {
    return 'record_income';
  }

  if (msgLower.includes('catat') || msgLower.includes('sudah beli') || msgLower.includes('habis') || msgLower.includes('bayar') || msgLower.includes('keluar') || msgLower.includes('aku tadi beli') || msgLower.includes('barusan beli') || msgLower.includes('beli makan') || msgLower.includes('beli bensin') || msgLower.includes('bayar listrik')) {
    return 'record_expense';
  }

  const numbers = msgLower.match(/\d+/g);
  if (numbers && numbers.length > 0) {
    return 'record_expense';
  }

  return 'unknown';
}

function executeRecordExpense(price: number, description: string, category = 'Makanan') {
  const newTx: Transaction = {
    id: `tx-tele-${Date.now()}`,
    date: new Date().toISOString().split('T')[0],
    type: 'expense',
    category: category,
    amount: price,
    description: description,
    source: 'telegram'
  };
  transactions.unshift(newTx);
  const budget = budgets.find(b => b.category.toLowerCase() === category.toLowerCase());
  if (budget) budget.spent += price;
}

function executeAddFoodIngredient(data: any) {
  const newItem: BahanMakanan = {
    id: `bm-tele-${Date.now()}`,
    name: data.itemName,
    category: data.category,
    quantity: data.quantity,
    unit: data.unit,
    storageType: data.storageType,
    dateAdded: new Date().toISOString().split('T')[0],
    expiryDate: data.expiryDateSuggestion,
    expirySource: 'Otomatis',
    status: 'Aman',
    source: 'telegram',
    notes: 'Pencatatan cepat via Telegram Bot'
  };
  bahanMakanan.unshift(newItem);
  updateIngredientStatus(newItem);
}

function executeAddKosItem(data: any) {
  const newItem: KosItem = {
    id: `ki-tele-${Date.now()}`,
    name: data.itemName,
    category: data.category || 'Lainnya',
    quantity: data.quantity || 1,
    condition: 'Baik',
    location: 'Kamar Kos',
    purchaseDate: new Date().toISOString().split('T')[0],
    purchasePrice: data.price,
    estimatedUnitPrice: data.estimatedUnitPrice,
    source: 'telegram',
    notes: 'Dicatat kilat via bot Telegram'
  };
  kosItems.unshift(newItem);
}

function checkExistingActiveIngredient(name: string): BahanMakanan | undefined {
  return bahanMakanan.find(bm => bm.name.toLowerCase() === name.toLowerCase() && bm.quantity > 0 && bm.status !== 'Habis');
}

function showKosPurchaseConfirmation(data: any): string {
  return `Sip! Draf pencatatan barang kos sudah saya siapkan:\n\n` +
         `📦 Barang: ${data.itemName}\n` +
         `⚖️ Jumlah: ${data.quantity} ${data.unit}\n` +
         `💰 Harga total: Rp${data.price.toLocaleString('id-ID')}\n` +
         `🏷️ Estimasi harga satuan: Rp${data.estimatedUnitPrice.toLocaleString('id-ID')}\n` +
         `📂 Kategori pos: ${data.category}\n\n` +
         `Bagaimana Anda ingin menyimpan catatan ini?\n\n` +
         `[Catat pengeluaran + tambah ke Barang Kos]\n` +
         `[Catat pengeluaran saja]\n` +
         `[Tambah ke Barang Kos saja]\n` +
         `[Ubah detail]\n` +
         `[Batal]`;
}

function showFoodPurchaseConfirmation(data: any): string {
  return `Sip! Draf pencatatan belanja bahan makanan sudah saya buat:\n\n` +
         `🥬 Bahan: ${data.itemName}\n` +
         `⚖️ Jumlah: ${data.quantity} ${data.unit}\n` +
         `💰 Harga total: Rp${data.price.toLocaleString('id-ID')}\n` +
         `📂 Kategori: ${data.category}\n` +
         `🧊 Penyimpanan: ${data.storageType}\n` +
         `🗓️ Kedaluwarsa ideal: ${data.expiryDateSuggestion}\n\n` +
         `Bagaimana Anda ingin menyimpan catatan ini?\n\n` +
         `[Catat pengeluaran + tambah stok]\n` +
         `[Catat pengeluaran saja]\n` +
         `[Tambah stok saja]\n` +
         `[Ubah detail]\n` +
         `[Batal]`;
}

// Helper functions to be added at the end of the file or in a helper area
function normalizeActionText(text: string): string {
  return text.toLowerCase().trim().replace(/\s+/g, " ");
}

function getPendingDecisionAction(text: string): string | null {
  const normalized = normalizeActionText(text);
  if ([
    "simpan ke wishlist", "masukkan ke wishlist", "masukan ke wishlist", "masuk ke wishlist",
    "masukin wishlist", "tambahkan ke wishlist", "tambah ke wishlist", "simpan wishlist",
    "wishlist", "save wishlist"
  ].includes(normalized)) return "save_to_wishlist";
  
  if ([
    "catat sebagai pengeluaran", "catat pengeluaran", "catat aja", "sudah beli", "jadi beli"
  ].includes(normalized)) return "record_expense";
  
  if ([
    "tambah ke barang kos", "masukkan ke barang kos", "masukan ke barang kos",
    "tambah barang kos", "barang kos saja"
  ].includes(normalized)) return "add_kos_item";

  if ([
    "ubah detail", "edit", "ubah harga", "ganti harga", "ubah barang"
  ].includes(normalized)) return "edit_pending_decision";

  if ([
    "batal", "cancel", "tidak jadi", "ga jadi", "gak jadi", "batalkan"
  ].includes(normalized)) return "cancel_pending_decision";
  
  return null;
}

function formatRupiah(amount: number): string {
  return `Rp${amount.toLocaleString('id-ID')}`;
}

function createWishlistItem(data: any) {
  wishlist.push({
    id: `wl-${Date.now()}`,
    name: data.itemName,
    cost: data.amount,
    category: data.categoryName,
    priority: "Sedang",
    reason: "Disimpan dari pertimbangan pembelian Telegram Bot",
    status: "Direncanakan",
    notes: 'Rencana pembelian via Telegram'
  });
}

function createTransaction(data: any) {
  transactions.unshift({
    id: `tx-${Date.now()}`,
    type: "expense",
    title: data.itemName,
    amount: data.amount,
    category: data.categoryName,
    date: new Date().toISOString().split('T')[0],
    source: "telegram"
  });
}

function createKosItem(data: any) {
  kosItems.unshift({
    id: `ki-${Date.now()}`,
    name: data.itemName,
    category: data.categoryName || 'Lainnya',
    quantity: data.quantity || 1,
    condition: 'Baik',
    location: 'Kamar Kos',
    purchaseDate: new Date().toISOString().split('T')[0],
    estimatedUnitPrice: data.amount / (data.quantity || 1),
    source: 'telegram'
  });
}

function clearPendingDecision(chatId: string) {
  delete telegramPendingActions[chatId];
}

function handlePendingDecisionAction(userInput: string, chatId: string): { handled: boolean; reply: string } | null {
  const activePending = telegramPendingActions[chatId];
  if (!activePending || activePending.type !== 'purchase_consideration' || activePending.status !== "pending") return null;

  const action = getPendingDecisionAction(userInput);
  if (!action) return null;

  const data = activePending.parsedData;
  if (!data) return null;

  if (action === "save_to_wishlist") {
    createWishlistItem(data);
    clearPendingDecision(chatId);
    return {
      handled: true,
      reply: "Siap, rencana pembelian berhasil disimpan ke Wishlist.\n\nBarang: " + data.itemName + "\nEstimasi Harga: " + formatRupiah(data.amount) + "\nKategori: " + data.categoryName + "\n\nBelum dicatat sebagai pengeluaran karena barang ini belum dibeli."
    };
  }

  if (action === "record_expense") {
    createTransaction(data);
    clearPendingDecision(chatId);
    return {
      handled: true,
      reply: "Siap, pembelian berhasil dicatat sebagai pengeluaran.\n\nBarang: " + data.itemName + "\nNominal: " + formatRupiah(data.amount)
    };
  }
  
  if (action === "add_kos_item") {
    createKosItem(data);
    clearPendingDecision(chatId);
    return {
      handled: true,
      reply: "Siap, barang berhasil ditambahkan ke Barang Kos.\n\nBarang: " + data.itemName + "\nEstimasi Harga: " + formatRupiah(data.amount)
    };
  }
  
  if (action === "edit_pending_decision") {
    return {
      handled: true,
      reply: "Silakan kirim detail baru.\n\nContoh: Sepatu running harga 550000"
    };
  }
  
  if (action === "cancel_pending_decision") {
    clearPendingDecision(chatId);
    return {
      handled: true,
      reply: "Baik, rencana pembelian dibatalkan. Tidak ada data yang disimpan."
    };
  }

  // If input doesn't match an action, suggest buttons
  return {
    handled: true,
    reply: "Saya masih nyimpan rencana pembelian terakhir:\n" + data.itemName + " - " + formatRupiah(data.amount) + ".\n\nPilih salah satu:\n- Simpan ke Wishlist\n- Catat sebagai Pengeluaran\n- Tambah ke Barang Kos\n- Ubah Detail\n- Batal"
  };
}

function parseTelegramAndExecute(text: string, chatId: string, username: string): string {
  const queryLower = text.toLowerCase().trim();

  // 0. CHECK FOR PENDING ACTIONS FIRST
  const pendingActionReply = handlePendingDecisionAction(queryLower, chatId);
  if (pendingActionReply && pendingActionReply.handled) {
    return pendingActionReply.reply;
  }
  
  // 1. Connection check
  const conn = telegramConnections.find(c => String(c.chatId) === String(chatId) && c.status === 'connected');
  if (queryLower.startsWith('/connect')) {
    const parts = queryLower.split(' ');
    const code = parts[1] ? parts[1].toUpperCase() : '';
    if (code === pendingTelegramPairingCode) {
      const checkDouble = telegramConnections.find(c => String(c.chatId) === String(chatId));
      if (checkDouble) {
        checkDouble.status = 'connected';
      } else {
        telegramConnections.push({
          id: `tc-${Date.now()}`,
          userProfileId: 'anak-kos-1',
          chatId: String(chatId),
          username: username || 'pengguna_telegram',
          connectedAt: new Date().toISOString(),
          status: 'connected'
        });
      }
      return `🎉 KONEKSI BERHASIL!\nAsisten Bot Telegram AturAja (@${username}) telah terhubung dengan dasbor keuangan dan Kosanku Anda. Sekarang Anda bisa mencatat langsung lewat obrolan ini!`;
    } else {
      return `⚠️ Kode pairing tidak cocok atau kedaluwarsa. Silakan periksa tab "Telegram Bot" di web AturAja untuk melihat kode baru.`;
    }
  }

  if (!conn) {
    return `👋 Halo! Akun Telegram Anda (@${username || 'user'}) belum terhubung dengan akun AturAja.\n\nSilakan buka menu Telegram Bot di dasbor web AturAja Anda, salin kode pairing yang muncul, lalu kirimkan ke sini dengan format:\n\n/connect <KODE_PAIRING> (contoh: /connect KOS-48291).`;
  }

  // —— INTERCEPT ACTIVE PENDING ACTIONS FOR THIS USER'S CHAT ——
  const activePending = telegramPendingActions[chatId];
  if (activePending) {
    const isCancel = ['batal', 'batalkan', 'cancel', 'batal aja', '5'].some(kw => queryLower === kw);
    if (isCancel) {
      delete telegramPendingActions[chatId];
      return `Pencatatan dibatalkan.`;
    }

    // A. Waiting for quantity input
    if (activePending.waitingFor === 'quantity') {
      const numberMatches = queryLower.match(/\d+/g);
      if (!numberMatches || numberMatches.length === 0) {
        return `Mohon masukkan jumlah dan satuan bahan yang valid (contoh: 10 butir atau 2 kg).`;
      }
      const qtyVal = Number(numberMatches[0]);
      const units = ['butir', 'pcs', 'ikat', 'bungkus', 'kg', 'gram', 'gr', 'g', 'pack', 'buah', 'biji', 'lembar', 'botol', 'kaleng', 'kotak', 'liter', 'ml'];
      let matchedUnit = 'pcs';
      for (const u of units) {
        if (queryLower.includes(u)) {
          matchedUnit = u;
          break;
        }
      }
      activePending.parsedData.quantity = qtyVal;
      activePending.parsedData.unit = matchedUnit;
      delete activePending.waitingFor;

      // Recalculate expiry & storage
      const { storageType, expiryDateSuggestion } = getExpiryAndStorage(activePending.parsedData.itemName, activePending.parsedData.category, text);
      activePending.parsedData.storageType = storageType;
      activePending.parsedData.expiryDateSuggestion = expiryDateSuggestion;

      // Check if price is still missing
      if (activePending.parsedData.price === null || activePending.parsedData.price === undefined || activePending.parsedData.price <= 0) {
        activePending.waitingFor = 'price';
        return `Harganya berapa?`;
      }

      return showFoodPurchaseConfirmation(activePending.parsedData);
    }

    // B. Waiting for price input
    if (activePending.waitingFor === 'price') {
      const priceVal = parseIndoAmount(queryLower);
      if (priceVal === null || priceVal <= 0) {
        return `Mohon masukkan harga belanja yang valid (contoh: 50000 atau 50rb).`;
      }
      activePending.parsedData.price = priceVal;
      delete activePending.waitingFor;

      if (activePending.type === 'confirm_purchase_kos_item') {
        const data = activePending.parsedData;
        data.estimatedUnitPrice = Math.round(data.price / (data.quantity || 1));
        return showKosPurchaseConfirmation(data);
      }

      return showFoodPurchaseConfirmation(activePending.parsedData);
    }

    // C. Food Purchase Confirmation Choices
    if (activePending.type === 'confirm_purchase_food_ingredient') {
      // 1. Check for corrections
      if (queryLower.includes('ubah jumlah') || queryLower.includes('ubah jumlah jadi')) {
        const numMatch = queryLower.match(/ubah\s+jumlah\s+(?:jadi\s+)?(\d+)\s*([a-zA-Z]+)?/i);
        if (numMatch) {
          activePending.parsedData.quantity = Number(numMatch[1]);
          if (numMatch[2]) {
            activePending.parsedData.unit = numMatch[2].toLowerCase();
          }
          const { storageType, expiryDateSuggestion } = getExpiryAndStorage(activePending.parsedData.itemName, activePending.parsedData.category, text);
          activePending.parsedData.storageType = storageType;
          activePending.parsedData.expiryDateSuggestion = expiryDateSuggestion;
          return `Rincian pembelian berhasil diubah!\n\n` + showFoodPurchaseConfirmation(activePending.parsedData);
        } else {
          return `Format ubah jumlah salah. Contoh: "ubah jumlah jadi 6 butir"`;
        }
      }

      if (queryLower.includes('ubah harga') || queryLower.includes('ubah harga jadi')) {
        const pricePortion = queryLower.replace(/ubah\s+harga\s+(?:jadi\s+)?/i, '').trim();
        const priceVal = parseIndoAmount(pricePortion);
        if (priceVal !== null && priceVal > 0) {
          activePending.parsedData.price = priceVal;
          return `Rincian pembelian berhasil diubah!\n\n` + showFoodPurchaseConfirmation(activePending.parsedData);
        } else {
          return `Format ubah harga salah. Contoh: "ubah harga jadi 60000"`;
        }
      }

      if (queryLower === 'simpan tanpa pengeluaran' || queryLower === '3' || queryLower.startsWith('tambah stok saja')) {
        const data = activePending.parsedData;
        const exists = checkExistingActiveIngredient(data.itemName);
        if (exists) {
          telegramPendingActions[chatId] = {
            type: 'confirm_merge_stock',
            actionType: 'stock_only',
            parsedData: data,
            existingId: exists.id,
            createdAt: new Date().toISOString(),
            expiresAt: new Date(Date.now() + 5*60*1000).toISOString()
          };
          return `${data.itemName} sudah ada di stok. Mau saya gabungkan jumlahnya atau buat batch baru dengan tanggal kedaluwarsa berbeda?\n\n[Gabungkan stok]\n[Buat batch baru]\n[Batal]`;
        } else {
          executeAddFoodIngredient(data);
          delete telegramPendingActions[chatId];
          return `Siap, sudah saya simpan:\n\nStok bahan:\n• ${data.itemName}: ${data.quantity} ${data.unit}\n• Kategori: ${data.category}\n• Penyimpanan: ${data.storageType}\n• Estimasi kedaluwarsa: ${data.expiryDateSuggestion}\n\nData stok bahan sudah diperbarui.`;
        }
      }

      const isChoice1 = queryLower === '1' || queryLower.includes('catat pengeluaran + tambah stok') || queryLower === 'keduanya' || queryLower === 'ya keduanya';
      const isChoice2 = queryLower === '2' || queryLower.includes('catat pengeluaran saja');
      const isChoice3 = queryLower === '3' || queryLower.includes('tambah stok saja');
      const isChoice4 = queryLower === '4' || queryLower.includes('ubah detail');

      if (isChoice1) {
        const data = activePending.parsedData;
        const exists = checkExistingActiveIngredient(data.itemName);
        if (exists) {
          telegramPendingActions[chatId] = {
            type: 'confirm_merge_stock',
            actionType: 'both',
            parsedData: data,
            existingId: exists.id,
            createdAt: new Date().toISOString(),
            expiresAt: new Date(Date.now() + 5*60*1000).toISOString()
          };
          return `${data.itemName} sudah ada di stok. Mau saya gabungkan jumlahnya atau buat batch baru dengan tanggal kedaluwarsa berbeda?\n\n[Gabungkan stok]\n[Buat batch baru]\n[Batal]`;
        } else {
          executeRecordExpense(data.price, `Beli ${data.itemName} ${data.quantity} ${data.unit}`);
          executeAddFoodIngredient(data);
          delete telegramPendingActions[chatId];
          return `Siap, sudah saya simpan:\n\nPengeluaran:\n• Kategori: Makanan\n• Jumlah: Rp${data.price.toLocaleString('id-ID')}\n• Catatan: Beli ${data.itemName} ${data.quantity} ${data.unit}\n\nStok bahan:\n• ${data.itemName}: ${data.quantity} ${data.unit}\n• Kategori: ${data.category}\n• Penyimpanan: ${data.storageType}\n• Estimasi kedaluwarsa: ${data.expiryDateSuggestion}\n\nData keuangan dan stok bahan sudah diperbarui.`;
        }
      } else if (isChoice2) {
        const data = activePending.parsedData;
        executeRecordExpense(data.price, `Beli ${data.itemName} ${data.quantity} ${data.unit}`);
        delete telegramPendingActions[chatId];
        return `Siap, transaksi pengeluaran berhasil disimpan:\n\nPengeluaran:\n• Kategori: Makanan\n• Jumlah: Rp${data.price.toLocaleString('id-ID')}\n• Catatan: Beli ${data.itemName} ${data.quantity} ${data.unit}\n\nData keuangan sudah diperbarui.`;
      } else if (isChoice3) {
        const data = activePending.parsedData;
        const exists = checkExistingActiveIngredient(data.itemName);
        if (exists) {
          telegramPendingActions[chatId] = {
            type: 'confirm_merge_stock',
            actionType: 'stock_only',
            parsedData: data,
            existingId: exists.id,
            createdAt: new Date().toISOString(),
            expiresAt: new Date(Date.now() + 5*60*1000).toISOString()
          };
          return `${data.itemName} sudah ada di stok. Mau saya gabungkan jumlahnya atau buat batch baru dengan tanggal kedaluwarsa berbeda?\n\n[Gabungkan stok]\n[Buat batch baru]\n[Batal]`;
        } else {
          executeAddFoodIngredient(data);
          delete telegramPendingActions[chatId];
          return `Siap, sudah saya simpan:\n\nStok bahan:\n• ${data.itemName}: ${data.quantity} ${data.unit}\n• Kategori: ${data.category}\n• Penyimpanan: ${data.storageType}\n• Estimasi kedaluwarsa: ${data.expiryDateSuggestion}\n\nData stok bahan sudah diperbarui.`;
        }
      } else if (isChoice4) {
        return `Ketik 'ubah harga jadi [nominal]' atau 'ubah jumlah jadi [jumlah]' untuk memperbaiki rincian pembelian.`;
      }
    }

    // D. Kos Item Purchase Confirmation Choices
    if (activePending.type === 'confirm_purchase_kos_item') {
      // 1. Check for corrections
      if (queryLower.includes('ubah jumlah') || queryLower.includes('ubah jumlah jadi')) {
        const numMatch = queryLower.match(/ubah\s+jumlah\s+(?:jadi\s+)?(\d+)\s*([a-zA-Z]+)?/i);
        if (numMatch) {
          activePending.parsedData.quantity = Number(numMatch[1]);
          if (numMatch[2]) {
            activePending.parsedData.unit = numMatch[2].toLowerCase();
          }
          activePending.parsedData.estimatedUnitPrice = Math.round(activePending.parsedData.price / activePending.parsedData.quantity);
          const data = activePending.parsedData;
          return `Rincian pembelian berhasil diubah!\n\n` +
                 `Pembelian barang kos terdeteksi\n\n` +
                 `Barang: ${data.itemName}\n` +
                 `Jumlah: ${data.quantity} ${data.unit}\n` +
                 `Harga total: Rp${data.price.toLocaleString('id-ID')}\n` +
                 `Estimasi harga satuan: Rp${data.estimatedUnitPrice.toLocaleString('id-ID')}\n` +
                 `Kategori: ${data.category}\n\n` +
                 `Mau saya simpan sebagai apa?\n\n` +
                 `[Catat pengeluaran + tambah ke Barang Kos]\n` +
                 `[Catat pengeluaran saja]\n` +
                 `[Tambah ke Barang Kos saja]\n` +
                 `[Ubah detail]\n` +
                 `[Batal]`;
        } else {
          return `Format ubah jumlah salah. Contoh: "ubah jumlah jadi 1 buah"`;
        }
      }

      if (queryLower.includes('ubah harga') || queryLower.includes('ubah harga jadi')) {
        const pricePortion = queryLower.replace(/ubah\s+harga\s+(?:jadi\s+)?/i, '').trim();
        const priceVal = parseIndoAmount(pricePortion);
        if (priceVal !== null && priceVal > 0) {
          activePending.parsedData.price = priceVal;
          activePending.parsedData.estimatedUnitPrice = Math.round(activePending.parsedData.price / activePending.parsedData.quantity);
          const data = activePending.parsedData;
          return `Rincian pembelian berhasil diubah!\n\n` +
                 `Pembelian barang kos terdeteksi\n\n` +
                 `Barang: ${data.itemName}\n` +
                 `Jumlah: ${data.quantity} ${data.unit}\n` +
                 `Harga total: Rp${data.price.toLocaleString('id-ID')}\n` +
                 `Estimasi harga satuan: Rp${data.estimatedUnitPrice.toLocaleString('id-ID')}\n` +
                 `Kategori: ${data.category}\n\n` +
                 `Mau saya simpan sebagai apa?\n\n` +
                 `[Catat pengeluaran + tambah ke Barang Kos]\n` +
                 `[Catat pengeluaran saja]\n` +
                 `[Tambah ke Barang Kos saja]\n` +
                 `[Ubah detail]\n` +
                 `[Batal]`;
        } else {
          return `Format ubah harga salah. Contoh: "ubah harga jadi 350000"`;
        }
      }

      if (queryLower.includes('ubah kategori') || queryLower.includes('ubah kategori jadi')) {
        const newCategory = queryLower.replace(/ubah\s+kategori\s+(?:jadi\s+)?/i, '').trim();
        if (newCategory) {
          activePending.parsedData.category = newCategory.split(' ').map((word: string) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()).join(' ');
          const data = activePending.parsedData;
          return `Rincian pembelian berhasil diubah!\n\n` +
                 `Pembelian barang kos terdeteksi\n\n` +
                 `Barang: ${data.itemName}\n` +
                 `Jumlah: ${data.quantity} ${data.unit}\n` +
                 `Harga total: Rp${data.price.toLocaleString('id-ID')}\n` +
                 `Estimasi harga satuan: Rp${data.estimatedUnitPrice.toLocaleString('id-ID')}\n` +
                 `Kategori: ${data.category}\n\n` +
                 `Mau saya simpan sebagai apa?\n\n` +
                 `[Catat pengeluaran + tambah ke Barang Kos]\n` +
                 `[Catat pengeluaran saja]\n` +
                 `[Tambah ke Barang Kos saja]\n` +
                 `[Ubah detail]\n` +
                 `[Batal]`;
        }
      }

      if (queryLower.includes('ubah nama') || queryLower.includes('ubah nama jadi')) {
        const newName = queryLower.replace(/ubah\s+nama\s+(?:jadi\s+)?/i, '').trim();
        if (newName) {
          activePending.parsedData.itemName = newName.split(' ').map((word: string) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()).join(' ');
          const data = activePending.parsedData;
          return `Rincian pembelian berhasil diubah!\n\n` +
                 `Pembelian barang kos terdeteksi\n\n` +
                 `Barang: ${data.itemName}\n` +
                 `Jumlah: ${data.quantity} ${data.unit}\n` +
                 `Harga total: Rp${data.price.toLocaleString('id-ID')}\n` +
                 `Estimasi harga satuan: Rp${data.estimatedUnitPrice.toLocaleString('id-ID')}\n` +
                 `Kategori: ${data.category}\n\n` +
                 `Mau saya simpan sebagai apa?\n\n` +
                 `[Catat pengeluaran + tambah ke Barang Kos]\n` +
                 `[Catat pengeluaran saja]\n` +
                 `[Tambah ke Barang Kos saja]\n` +
                 `[Ubah detail]\n` +
                 `[Batal]`;
        }
      }

      const isChoice1 = queryLower === '1' || queryLower.includes('catat pengeluaran + tambah') || queryLower === 'keduanya' || queryLower === 'ya keduanya';
      const isChoice2 = queryLower === '2' || queryLower.includes('catat pengeluaran saja') || queryLower === 'pengeluaran saja';
      const isChoice3 = queryLower === '3' || queryLower.includes('tambah ke barang kos saja') || queryLower === 'barang kos saja';
      const isChoice4 = queryLower === '4' || queryLower.includes('ubah detail');

      const data = activePending.parsedData;

      if (isChoice1) {
        executeRecordExpense(data.price, `Beli ${data.itemName} ${data.quantity} ${data.unit}`, 'Perlengkapan Kos');
        executeAddKosItem(data);
        delete telegramPendingActions[chatId];
        return `Siap, sudah saya simpan:\n\nPengeluaran:\n• Kategori: Perlengkapan Kos\n• Jumlah: Rp${data.price.toLocaleString('id-ID')}\n• Catatan: Beli ${data.itemName} ${data.quantity} ${data.unit}\n\nBarang Kos:\n• Nama: ${data.itemName}\n• Jumlah: ${data.quantity} ${data.unit}\n• Kategori: ${data.category}\n\nData keuangan dan barang kos sudah diperbarui.`;
      } else if (isChoice2) {
        executeRecordExpense(data.price, `Beli ${data.itemName} ${data.quantity} ${data.unit}`, 'Perlengkapan Kos');
        delete telegramPendingActions[chatId];
        return `Siap, transaksi pengeluaran berhasil disimpan:\n\nPengeluaran:\n• Kategori: Perlengkapan Kos\n• Jumlah: Rp${data.price.toLocaleString('id-ID')}\n• Catatan: Beli ${data.itemName} ${data.quantity} ${data.unit}\n\nData keuangan sudah diperbarui.`;
      } else if (isChoice3) {
        executeAddKosItem(data);
        delete telegramPendingActions[chatId];
        return `Siap, barang kos berhasil ditambahkan:\n\nBarang Kos:\n• Nama: ${data.itemName}\n• Jumlah: ${data.quantity} ${data.unit}\n• Kategori: ${data.category}\n\nData barang kos sudah diperbarui.`;
      } else if (isChoice4) {
        return `Ketik 'ubah nama jadi [nama]', 'ubah harga jadi [nominal]', 'ubah jumlah jadi [jumlah]', atau 'ubah kategori jadi [kategori]' untuk memperbaiki rincian pembelian.`;
      }
    }

    // E. Purchase Consideration Choices
    if (activePending.type === 'purchase_consideration') {
      const isWishlist = ['simpan ke wishlist', 'wishlist', 'masukin wishlist', 'simpan wishlist', 'simpan rencana', 'save wishlist'].some(kw => queryLower.includes(kw));
      const isExpense = ['catat sebagai pengeluaran', 'catat pengeluaran', 'catat aja', 'sudah beli', 'jadi beli', 'beli sekarang', 'saya beli', 'gas beli'].some(kw => queryLower.includes(kw));
      const isKos = ['tambah ke barang kos', 'masukin barang kos', 'tambah barang kos', 'simpan barang kos', 'barang kos saja', 'jadikan barang kos'].some(kw => queryLower.includes(kw));
      const isEdit = ['ubah detail', 'edit', 'ubah harga', 'salah harga', 'ganti harga', 'salah barang', 'ubah barang'].some(kw => queryLower.includes(kw));
      
      const data = activePending.parsedData;

      if (isWishlist) {
        wishlist.push({
          id: `wl-${Date.now()}`,
          name: data.itemName,
          cost: data.amount,
          priority: 'Sedang',
          category: data.categoryName,
          status: 'Direncanakan',
          notes: 'Rencana pembelian via Telegram'
        });
        delete telegramPendingActions[chatId];
        return `Siap, rencana pembelian berhasil disimpan ke Wishlist.\n\nBarang: ${data.itemName}\nEstimasi Harga: Rp${data.amount.toLocaleString('id-ID')}\nKategori: ${data.categoryName}\n\nBelum dicatat sebagai pengeluaran karena barang ini belum dibeli.`;
      } else if (isExpense) {
        executeRecordExpense(data.amount, `Beli ${data.itemName}`, data.categoryName);
        delete telegramPendingActions[chatId];
        return `Siap, transaksi pengeluaran berhasil disimpan:\n\nPengeluaran:\n• Kategori: ${data.categoryName}\n• Jumlah: Rp${data.amount.toLocaleString('id-ID')}\n• Catatan: Beli ${data.itemName}\n\nData keuangan sudah diperbarui.`;
      } else if (isKos) {
        kosItems.push({
          id: `ki-${Date.now()}`,
          name: data.itemName,
          category: data.categoryName,
          quantity: 1,
          condition: 'Baik',
          location: 'Kamar Kos',
          purchaseDate: new Date().toISOString().split('T')[0],
          source: 'telegram',
          notes: ''
        });
        delete telegramPendingActions[chatId];
        return `Siap, barang kos berhasil ditambahkan:\n\nBarang Kos:\n• Nama: ${data.itemName}\n• Jumlah: 1 pcs\n• Kategori: ${data.categoryName}\n\nData barang kos sudah diperbarui.`;
      } else if (isEdit) {
        return `Silakan kirim detail baru, contoh: ${data.itemName} running harga 550000.`;
      }
    }
    
    // E. Merge Stock Confirmation Choices
    if (activePending.type === 'confirm_merge_stock') {
      const isMerge = queryLower === '1' || queryLower.includes('gabungkan stok') || queryLower.includes('gabung');
      const isNewBatch = queryLower === '2' || queryLower.includes('buat batch baru') || queryLower.includes('batch baru');

      const data = activePending.parsedData;
      const actType = activePending.actionType;

      if (isMerge) {
        const existing = bahanMakanan.find(bm => bm.id === activePending.existingId);
        if (existing) {
          existing.quantity += data.quantity;
          updateIngredientStatus(existing);
        }
        if (actType === 'both') {
          executeRecordExpense(data.price, `Beli ${data.itemName} ${data.quantity} ${data.unit}`);
        }
        delete telegramPendingActions[chatId];
        return `Stok berhasil digabungkan!\n\n` + 
               (actType === 'both' ? `Pengeluaran:\n• Kategori: Makanan\n• Jumlah: Rp${data.price.toLocaleString('id-ID')}\n• Catatan: Beli ${data.itemName} ${data.quantity} ${data.unit}\n\n` : '') +
               `Stok bahan ter-update:\n• ${existing ? existing.name : data.itemName}: ${existing ? existing.quantity : data.quantity} ${existing ? existing.unit : data.unit}\n\nData ` +
               (actType === 'both' ? 'keuangan dan ' : '') + 'stok bahan sudah diperbarui.';
      } else if (isNewBatch) {
        executeAddFoodIngredient(data);
        if (actType === 'both') {
          executeRecordExpense(data.price, `Beli ${data.itemName} ${data.quantity} ${data.unit}`);
        }
        delete telegramPendingActions[chatId];
        return `Batch baru berhasil dibuat!\n\n` + 
               (actType === 'both' ? `Pengeluaran:\n• Kategori: Makanan\n• Jumlah: Rp${data.price.toLocaleString('id-ID')}\n• Catatan: Beli ${data.itemName} ${data.quantity} ${data.unit}\n\n` : '') +
               `Stok bahan baru:\n• ${data.itemName}: ${data.quantity} ${data.unit} (${data.storageType})\n• Estimasi kedaluwarsa: ${data.expiryDateSuggestion}\n\nData ` +
               (actType === 'both' ? 'keuangan dan ' : '') + 'stok bahan sudah diperbarui.';
      }
    }

    return `Pilihan tidak dikenal. Silakan pilih salah satu opsi:[Catat pengeluaran + tambah stok], [Catat pengeluaran saja], [Tambah stok saja], [Ubah detail] atau [Batal].`;
  }

  // 2. Help commands
  if (queryLower === '/start' || queryLower === '/help' || queryLower === 'bantuan' || queryLower === 'menu') {
    return `🤖 ASISTEN BOT TELEGRAM ATURAJA\n\n` +
      `Selamat datang @${username}! Berikut daftar perintah instan tanpa raw markdown yang bisa saya proses:\n\n` +
      `📦 PENCATATAN KEUANGAN:\n` +
      `- "beli mie goreng 12000" (Mencatat pengeluaran)\n` +
      `- "pemasukan gaji bulanan 1500000" (Mencatat pemasukan)\n` +
      `- "saldo" (Cek ringkasan saldo, pengeluaran dan sisa anggaran)\n` +
      `- "batal" atau "hapus transaksi" (Membatalkan pencatatan pengeluaran terakhir)\n\n` +
      `🍳 KELOLA STOK KOSANKU:\n` +
      `- "tambah bahan Susu UHT 2 pcs" (Menambah stok bahan makanan)\n` +
      `- "tambah barang Sapu Kamar 1" (Menambah inventaris kos)\n` +
      `- "cek bahan" (Melihat bahan makanan hampir kedaluwarsa atau habis)\n` +
      `- "buat resep" (Rekomendasi 2-3 resep pintar dari isi saku dapur kamar Anda)\n` +
      `- "bahan Telur Ayam habis" (Mengosongkan persediaan bahan makanan)`;
  }

  // 3. Balance query
  if (queryLower === 'saldo' || queryLower === 'dompet' || queryLower === 'sisa uang' || queryLower === 'keuangan' || queryLower.includes('saldo saya')) {
    const totalIncome = transactions.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
    const totalExpense = transactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
    const balance = totalIncome - totalExpense;
    return `💰 RINGKASAN DOMPET DAN SALDO ANAK KOS\n\n` +
      `🟢 Total Pemasukan: Rp${totalIncome.toLocaleString('id-ID')}\n` +
      `🔴 Total Pengeluaran: Rp${totalExpense.toLocaleString('id-ID')}\n` +
      `⚖️ Sisa Saldo: Rp${balance.toLocaleString('id-ID')}\n\n` +
      `💡 Tetap hemat dan bijak ya! Gunakan dasbor untuk memasang batas anggaran harian Anda.`;
  }

  // 4. Expiry / Check ingredients
  if (queryLower.includes('cek bahan') || queryLower.includes('cek stok') || queryLower.includes('stok bahan') || queryLower === 'cek makanan') {
    bahanMakanan.forEach(updateIngredientStatus);
    const critical = bahanMakanan.filter(bm => bm.status === 'Kedaluwarsa' || bm.status === 'Segera Dipakai' || bm.quantity <= 0);
    
    if (critical.length === 0) {
      return `🍳 STOK DAPUR AMAN!\nSemua bahan makanan Anda masih segar dan mencukupi sediaannya. Gunakan dasbor untuk resep koki instan.`;
    }

    let report = `⚠️ PERINGATAN STOK DAPUR KOS:\n\n`;
    critical.forEach(bm => {
      let icon = '🟡';
      if (bm.status === 'Kedaluwarsa') icon = '🔴 [KEDALUWARSA]';
      else if (bm.status === 'Segera Dipakai') icon = '🟠 [SEGERA MASAK]';
      else if (bm.quantity <= 0) icon = '❌ [HABIS]';
      
      report += `${icon} ${bm.name} (${bm.quantity} ${bm.unit}) - Kadaluwarsa: ${bm.expiryDate || 'Tidak ada'}\n`;
    });
    return report + `\n💡 Dianjurkan mengetik "buat resep" untuk meramu bahan di atas menjadi makanan lezat penolong saldo Anda!`;
  }

  // 5. Recipe recommendation query
  if (queryLower.includes('resep') || queryLower.includes('buat resep') || queryLower.includes('masak apa')) {
    const available = bahanMakanan.filter(isIngredientAvailable);
    if (available.length === 0) {
      return `🍳 STOK DAPUR KOS ANDA KOSONG!\n\nPersediaan aktif Anda belum memadai. Silakan tambahkan bahan terlebih dahulu di dasbor web atau via perintah:\ntambah bahan Telur 5 butir`;
    }

    const urgentItems = available.filter(bm => bm.status === 'Segera Dipakai').map(bm => bm.name.toLowerCase());

    const scoredRecipes = defaultRecipesPool.map(recipe => {
      let matchCount = 0;
      let urgentMatchCount = 0;
      const missingIngredients: string[] = [];

      recipe.stockDeductionEstimate.forEach(estimate => {
        const hasMatch = available.find(bm => 
          bm.name.toLowerCase() === estimate.name.toLowerCase() ||
          bm.name.toLowerCase().includes(estimate.name.toLowerCase()) ||
          estimate.name.toLowerCase().includes(bm.name.toLowerCase())
        );

        if (hasMatch && hasMatch.quantity >= estimate.quantity) {
          matchCount++;
          if (urgentItems.includes(hasMatch.name.toLowerCase())) {
            urgentMatchCount++;
          }
        } else {
          missingIngredients.push(estimate.name);
        }
      });

      const score = (matchCount * 2.0) + (urgentMatchCount * 3.5) - (missingIngredients.length * 1.5);
      return { recipe, score, missingIngredients };
    });

    scoredRecipes.sort((a, b) => b.score - a.score);

    const activeRecipes = scoredRecipes.map(sr => sr.recipe);
    lastTelegramRecipes[chatId] = activeRecipes;

    let output = `--- REKOMENDASI RESEP ---\n`;
    output += `Mencari ide resep dari stok aktif kamarmu...\n\n`;

    activeRecipes.forEach((recipe, idx) => {
      const sr = scoredRecipes[idx];
      output += `${idx + 1}. ${recipe.title}\n`;
      
      const depDetails = recipe.stockDeductionEstimate.map(est => `${est.name} (x${est.quantity})`).join(', ');
      output += `- Bahan terpakai: ${depDetails}\n`;
      output += `- Cara masak: ${recipe.description}\n`;
      
      const cal = recipe.nutritionEstimate.calories;
      const pro = recipe.nutritionEstimate.protein;
      const carb = recipe.nutritionEstimate.carbs;
      const fat = recipe.nutritionEstimate.fat;
      output += `- Estimasi Gizi: ±${cal} (Protein: ±${pro}, Karbohidrat: ±${carb}, Lemak: ±${fat})\n`;

      if (sr.missingIngredients.length > 0) {
        output += `⚠️ PERINGATAN: Stok [${sr.missingIngredients.join(', ')}] tidak mencukupi!\n`;
        output += `- Saran belanja di warung: beli ${sr.missingIngredients.map(item => `${item} seharga ±Rp3.000`).join(', ')} di minimarket terdekat.\n`;
      }
      output += `\n`;
    });

    output += `[PILIH RESEP]\nKetik "detail 1", "detail 2" atau "detail 3" untuk melihat instruksi masak per langkah dan sisa saldo stok pantry kamar Anda!`;
    return output;
  }

  // 5C. Handlers for recipe details
  if (queryLower.startsWith('detail ')) {
    const numPart = queryLower.replace('detail', '').trim();
    const idx = parseInt(numPart) - 1;

    const activeRecipes = lastTelegramRecipes[chatId];
    if (!activeRecipes || !activeRecipes[idx]) {
      return `❌ Resep tidak terdeteksi. Silakan ketik perintah "buat resep" terlebih dahulu untuk menginisiasi pencarian koki pintar.`;
    }

    const recipe = activeRecipes[idx];
    let output = `--- DETAIL INSTAN: ${recipe.title.toUpperCase()} ---\n\n`;
    output += `Porsi: ${recipe.portion} | Waktu: ${recipe.cookingTime}\n`;
    output += `Mode Alat: ${recipe.cookingMode} | Tingkat Kesulitan: ${recipe.difficulty}\n\n`;

    output += `📋 LANGKAH PERSIAPAN CONKRET:\n`;
    recipe.preparationSteps.forEach((step, sIdx) => {
      output += `${sIdx + 1}. ${step}\n`;
    });
    output += `\n`;

    output += `👨‍🍳 TAHAPAN MEMASAK:\n`;
    recipe.cookingSteps.forEach((step, sIdx) => {
      output += `${sIdx + 1}. ${step}\n`;
    });
    output += `\n`;

    output += `📊 ESTIMASI KANDUNGAN GIZI:\n`;
    output += `- Kalori: ±${recipe.nutritionEstimate.calories}\n`;
    output += `- Protein: ±${recipe.nutritionEstimate.protein}\n`;
    output += `- Karbohidrat: ±${recipe.nutritionEstimate.carbs}\n`;
    output += `- Lemak: ±${recipe.nutritionEstimate.fat}\n\n`;

    output += `🛒 RINCIAN PENGURASAN STOK KAMAR:\n`;
    recipe.stockDeductionEstimate.forEach(est => {
      const dbMatch = bahanMakanan.find(bm => 
        bm.name.toLowerCase() === est.name.toLowerCase() ||
        bm.name.toLowerCase().includes(est.name.toLowerCase()) ||
        est.name.toLowerCase().includes(bm.name.toLowerCase())
      );
      const currentVal = dbMatch ? dbMatch.quantity : 0;
      const unit = dbMatch ? dbMatch.unit : est.unit;
      const finalVal = Math.max(0, currentVal - est.quantity);
      
      output += `- ${est.name}: Stok Saat Ini ${currentVal} ${unit} | Dipakai ${est.quantity} ${unit} | Sisa setelah masak: ${finalVal} ${unit}\n`;
    });
    output += `\n`;

    output += `🔥 KONFIRMASI MASAK:\n`;
    output += `Ketik "masak ${idx + 1}" untuk secara permanen mengurangi bahan di atas dari stok kamar kos Anda!`;

    return output;
  }

  // 5D. Handlers for confirming cooking
  if (queryLower.startsWith('masak ')) {
    const numPart = queryLower.replace('masak', '').trim();
    const idx = parseInt(numPart) - 1;

    const activeRecipes = lastTelegramRecipes[chatId];
    if (!activeRecipes || !activeRecipes[idx]) {
      return `❌ Resep tidak diidentifikasi. Silakan ketik perintah "buat resep" kembali untuk meregenerasi menu Anda.`;
    }

    const recipe = activeRecipes[idx];
    let output = `🎉 [MASAK BERHASIL!] POTONG STOK TERKONFIRMASI!\n\n`;
    output += `Anda memasak: ${recipe.title}\n`;
    output += `Berikut adalah status pembaruan sediaan kamar Anda:\n\n`;

    recipe.stockDeductionEstimate.forEach(est => {
      let dbMatch = bahanMakanan.find(bm => bm.name.toLowerCase() === est.name.toLowerCase());
      if (!dbMatch) {
        dbMatch = bahanMakanan.find(bm => 
          bm.name.toLowerCase().includes(est.name.toLowerCase()) ||
          est.name.toLowerCase().includes(bm.name.toLowerCase())
        );
      }

      if (dbMatch) {
        const oldQty = dbMatch.quantity;
        const amtToSub = Math.min(dbMatch.quantity, est.quantity);
        dbMatch.quantity = Math.max(0, dbMatch.quantity - amtToSub);
        updateIngredientStatus(dbMatch);
        output += `✓ ${dbMatch.name}: Dari ${oldQty} menjadi ${dbMatch.quantity} ${dbMatch.unit} (Status: ${dbMatch.status})\n`;
      } else {
        output += `✗ ${est.name}: Tidak ditemukan dalam persediaan terdaftar!\n`;
      }
    });

    const cookedHistory: Recipe = {
      ...recipe,
      id: `rec-hist-tele-${Date.now()}`,
      createdAt: new Date().toISOString(),
      source: 'telegram',
      saved: false
    };
    recipes.unshift(cookedHistory);

    output += `\n🍳 Selamat menikmati hidangan buatan sendiri! Data saku tersinkron secara murni ke dasbor AturAja + Kosanku Anda.`;
    return output;
  }

  // 6. Delete last transaction (Cancel)
  if (queryLower === 'batal' || queryLower === 'hapus transaksi' || queryLower.includes('hapus transaksi terakhir') || queryLower.includes('tarik dana')) {
    if (transactions.length === 0) {
      return `❌ Anda belum mencatat transaksi apa pun saat ini pada hari ini.`;
    }
    const last = transactions[0];
    transactions.shift();
    deletedTransactionsStack.push(last);

    if (last.type === 'expense') {
      const b = budgets.find(b => b.category.toLowerCase() === last.category.toLowerCase());
      if (b) b.spent = Math.max(0, b.spent - last.amount);
    }
    return `❌ TRANSAKSI DIBATALKAN!\nMembatalkan kuitansi pencatatan terakhir: ${last.type === 'expense' ? 'Pengeluaran' : 'Pemasukan'} ${last.category} - ${last.description} sebesar Rp${last.amount.toLocaleString('id-ID')} telah sukses dihapus dari database saku Anda.`;
  }

  // 7. Mark ingredient finished
  if (queryLower.includes('habis')) {
    const target = bahanMakanan.find(bm => queryLower.includes(bm.name.toLowerCase()));
    if (target) {
      target.quantity = 0;
      updateIngredientStatus(target);
      return `✅ Persediaan ${target.name} telah sukses ditandai habis. Dasbor Anda otomatis diperbarui seutuhnya.`;
    }
  }

  // —— PARSE INTENT ON INCOMING COMMANDS ——
  const detectedIntent = parseTelegramIntent(text);

  if (detectedIntent === 'purchase_consideration') {
    const itemName = extractItemName(text) || 'Barang';
    const price = parsePriceAndQuantity(text)?.price || 0;
    const category = detectCategoryForKosItem(itemName);
    const status = calculateStatus();
    
    telegramPendingActions[chatId] = {
      type: 'purchase_consideration',
      parsedData: {
        itemName,
        categoryName: category,
        amount: price,
        quantity: 1,
        status: 'pending'
      },
      status: 'pending',
      createdAt: new Date().toISOString()
    };
    
    // TimbangDulu Analysis
    const isAman = (status.saldoSaku - price) > (status.dailyBudget * 3); // Simple heuristic
    let rekomendasi = "";
    if (isAman) {
      rekomendasi = "Masih aman, tetapi pastikan kebutuhan pokok sudah terpenuhi.";
    } else if (status.saldoSaku > price) {
      rekomendasi = "Boleh dipertimbangkan, tetapi sebaiknya tunda jika bukan kebutuhan mendesak.";
    } else {
      rekomendasi = "Sebaiknya ditunda karena pembelian ini berisiko mengganggu budget harian.";
    }

    return `Saya tangkap ini sebagai rencana pembelian, bukan transaksi yang sudah terjadi. Saya cek dulu dampaknya ke budget kamu.\n\n` +
           `Rencana Pembelian:\n- Barang: ${itemName}\n- Harga: Rp${price.toLocaleString('id-ID')}\n- Kategori: ${category}\n\n` +
           `Analisis Budget:\n- Saldo Saku: Rp${status.saldoSaku.toLocaleString('id-ID')}\n- Sisa Budget Hari Ini: Rp${status.todayRemainingBudget.toLocaleString('id-ID')}\n- Status: ${isAman ? 'Aman' : 'Waspada/Sebaiknya Ditunda'}\n\n` +
           `Rekomendasi: ${rekomendasi}\n\n` +
           `Mau diapakan dengan rencana pembelian ini?\n\n` +
           `[Simpan ke Wishlist]\n[Catat sebagai Pengeluaran]\n[Tambah ke Barang Kos]\n[Ubah Detail]\n[Batal]`;
  }

  if (detectedIntent === 'purchase_food_ingredient') {
    const parsed = parsePriceAndQuantity(text);
    const itemName = extractItemName(text) || 'Bahan Makanan';
    const category = detectCategoryForIngredient(itemName);
    const storageExpiry = getExpiryAndStorage(itemName, category, text);

    const parsedData = {
      itemName,
      price: parsed.price,
      quantity: parsed.quantity,
      unit: parsed.unit || 'pcs',
      category,
      storageType: storageExpiry.storageType,
      expiryDateSuggestion: storageExpiry.expiryDateSuggestion
    };

    if (parsedData.quantity === null || parsedData.quantity === undefined || parsedData.quantity <= 0) {
      telegramPendingActions[chatId] = {
        type: 'confirm_purchase_food_ingredient',
        parsedData,
        waitingFor: 'quantity',
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString()
      };
      return `Jumlah bahannya berapa?`;
    }

    if (parsedData.price === null || parsedData.price === undefined || parsedData.price <= 0) {
      telegramPendingActions[chatId] = {
        type: 'confirm_purchase_food_ingredient',
        parsedData,
        waitingFor: 'price',
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString()
      };
      return `Harganya berapa?`;
    }

    telegramPendingActions[chatId] = {
      type: 'confirm_purchase_food_ingredient',
      parsedData,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString()
    };

    return showFoodPurchaseConfirmation(parsedData);
  }

  if (detectedIntent === 'purchase_kos_item') {
    const parsed = parsePriceAndQuantity(text);
    const itemName = extractItemName(text) || 'Barang Kos';
    const category = detectCategoryForKosItem(itemName);
    const quantity = parsed.quantity || 1;
    const price = parsed.price || 0;
    const estimatedUnitPrice = quantity > 0 ? Math.round(price / quantity) : price;

    const parsedData = {
      itemName,
      price,
      quantity,
      unit: parsed.unit || 'pcs',
      category,
      estimatedUnitPrice
    };

    if (parsedData.price === null || parsedData.price === undefined || parsedData.price <= 0) {
      telegramPendingActions[chatId] = {
        type: 'confirm_purchase_kos_item',
        parsedData,
        waitingFor: 'price',
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString()
      };
      return `Harganya berapa?`;
    }

    telegramPendingActions[chatId] = {
      type: 'confirm_purchase_kos_item',
      parsedData,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString()
    };

    return showKosPurchaseConfirmation(parsedData);
  }

  // 8. Add food ingredient parser (Direct)
  if (detectedIntent === 'add_food_ingredient') {
    const cleanText = text.replace(/tambah\s+bahan/i, '').trim();
    const regex = /^(.*?)\s*(\d+)\s*([a-zA-Z]+)?$/i;
    const match = cleanText.match(regex);
    if (match) {
      const name = match[1].trim();
      const qty = Number(match[2]);
      const unit = match[3] ? match[3].toLowerCase() : 'pcs';
      const category = detectCategoryForIngredient(name);
      const storageExpiry = getExpiryAndStorage(name, category, text);

      const parsedData = {
        itemName: name,
        price: 0,
        quantity: qty,
        unit,
        category,
        storageType: storageExpiry.storageType,
        expiryDateSuggestion: storageExpiry.expiryDateSuggestion
      };

      const exists = checkExistingActiveIngredient(name);
      if (exists) {
        telegramPendingActions[chatId] = {
          type: 'confirm_merge_stock',
          actionType: 'stock_only',
          parsedData,
          existingId: exists.id,
          createdAt: new Date().toISOString(),
          expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString()
        };
        return `${name} sudah ada di stok. Mau saya gabungkan jumlahnya atau buat batch baru dengan tanggal kedaluwarsa berbeda?\n\n[Gabungkan stok]\n[Buat batch baru]\n[Batal]`;
      } else {
        executeAddFoodIngredient(parsedData);
        return `🥦 BAHAN MAKANAN DIREKAM!\nBerhasil menambah ${name} (${qty} ${unit}) dalam kategori ${category} ke dalam inventaris kos Anda.`;
      }
    }
  }

  // 9. Add Kos item (Direct)
  if (detectedIntent === 'add_kos_item') {
    const cleanText = text.replace(/tambah\s+barang/i, '').trim();
    const regex = /^(.*?)\s*(\d+)$/i;
    const match = cleanText.match(regex);
    if (match) {
      const name = match[1].trim();
      const qty = Number(match[2]);

      const newItem: KosItem = {
        id: `ki-tele-${Date.now()}`,
        name,
        category: 'Lainnya',
        quantity: qty,
        condition: 'Baik',
        location: 'Kamar Kos',
        purchaseDate: new Date().toISOString().split('T')[0],
        source: 'telegram',
        notes: 'Dicatat kilat via bot Telegram'
      };

      kosItems.unshift(newItem);
      return `📦 BARANG KOS REKAPITULASI!\nBerhasil mencatat ${name} sebanyak ${qty} pcs ke dalam buku inventaris kamar kos Anda.`;
    }
  }

  // 10. Financial Record Expense / Income (Fallback parser)
  let isIncome = false;
  if (queryLower.startsWith('pemasukan') || queryLower.includes('pemasukan') || queryLower.includes('dapat uang') || queryLower.includes('gaji')) {
    isIncome = true;
  }

  const numberMatches = queryLower.match(/\d+/g);
  if (numberMatches && numberMatches.length > 0) {
    const amountNum = Number(numberMatches[numberMatches.length - 1]);
    const cleanNumbers = text.replace(new RegExp(String(amountNum), 'g'), '').trim();
    let descName = cleanNumbers.replace(/beli|pemasukan|catat|bayar|pengeluaran/gi, '').trim();
    
    if (!descName) descName = isIncome ? 'Pemasukan Kas' : 'Pengeluaran Umum';

    let cat = 'Makanan';
    if (isIncome) {
      cat = descName.toLowerCase().includes('gaji') ? 'Gaji' : 'Sampingan';
    } else {
      if (descName.toLowerCase().includes('gojek') || descName.toLowerCase().includes('grab') || descName.toLowerCase().includes('bensin') || descName.toLowerCase().includes('ojek')) {
        cat = 'Transportasi';
      } else if (descName.toLowerCase().includes('film') || descName.toLowerCase().includes('spotify') || descName.toLowerCase().includes('nonton') || descName.toLowerCase().includes('kopi') || descName.toLowerCase().includes('game')) {
        cat = 'Hiburan';
      } else if (descName.toLowerCase().includes('wifi') || descName.toLowerCase().includes('listrik') || descName.toLowerCase().includes('pln') || descName.toLowerCase().includes('pulsa')) {
        cat = 'Tagihan';
      }
    }

    const newTx: Transaction = {
      id: `tx-tele-${Date.now()}`,
      date: new Date().toISOString().split('T')[0],
      type: isIncome ? 'income' : 'expense',
      category: cat,
      amount: amountNum,
      description: descName,
      source: 'telegram'
    };

    transactions.unshift(newTx);
    if (!isIncome) {
      const budget = budgets.find((b) => b.category.toLowerCase() === cat.toLowerCase());
      if (budget) budget.spent += amountNum;
    }

    return `📝 TRANSAKSI TERCATAT!\n\n${isIncome ? 'Pemasukan' : 'Pengeluaran'} telah terekam:\nKategori: ${cat}\nCatatan: "${descName}"\nJumlah: Rp${amountNum.toLocaleString('id-ID')}\n\nDasbor AturAja langsung menyinkronkan data saku ini.`;
  }

  // Ultimate Fallback
  return `🤖 Maaf @${username}, perintah tidak dipahami secara otomatis.\nKetik "bantuan" untuk panduan format lengkap mencatat pengeluaran, pemasukan, bahan makanan, barang kos, cek expiry atau resep pintar!`;
}

// Telegram Webhook receiver API
app.post('/api/telegram/webhook', async (req, res) => {
  const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
  
  if (webhookSecret) {
    const incomingSecret = req.headers["x-telegram-bot-api-secret-token"];
    if (incomingSecret !== webhookSecret) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
  }

  const update = req.body;
  if (!update || !update.message) {
    return res.json({ success: true });
  }

  const message = update.message;
  const text = message.text || '';
  const chatId = String(message.chat.id);
  const fromUser = message.from || {};
  const username = fromUser.username || fromUser.first_name || 'pengguna_kos';

  console.log(`Telegram Bot Hook Input - Chat: ${chatId}, Msg: "${text}"`);
  const replyOutput = parseTelegramAndExecute(text, chatId, username);

  // If there is an active bot token configured, dispatch back to Telegram API
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (token) {
    try {
      const sendUrl = `https://api.telegram.org/bot${token}/sendMessage`;
      await fetch(sendUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: replyOutput,
          parse_mode: 'Markdown'
        })
      });
    } catch (err) {
      console.error('Failed to send Telegram sendMessage back to active client:', err);
    }
  }

  res.json({ success: true, replyOutput });
});

// Telegram Simulator message delivery
app.post('/api/telegram/send-message', (req, res) => {
  const { text, username, chatId } = req.body;
  const normalizedUser = username || 'anak_kos_premium';
  const normalizedChatId = chatId || 'ts-chat-819213';

  // 1. Log simulated user message
  const userMsg: TelegramSimulatedMessage = {
    id: `ts-u-${Date.now()}`,
    sender: 'user',
    text,
    timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
  };
  telegramSimMessages.push(userMsg);

  // 2. Compute response
  const responseText = parseTelegramAndExecute(text, normalizedChatId, normalizedUser);

  // 3. Log simulated bot response
  const botMsg: TelegramSimulatedMessage = {
    id: `ts-b-${Date.now()}`,
    sender: 'bot',
    text: responseText,
    timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
  };
  telegramSimMessages.push(botMsg);

  res.json({
    success: true,
    userMessage: userMsg,
    botResponse: botMsg,
    simulatedMessages: telegramSimMessages,
    state: {
      transactions,
      budgets,
      kosItems,
      bahanMakanan,
      telegramConnections
    }
  });
});

app.get('/api/telegram/messages', (req, res) => {
  res.json({ success: true, messages: telegramSimMessages });
});


// INTEGRATE VITE IN DEVELOPMENT, SERVE COMPILED HTML IN PRODUCTION
const startServer = async () => {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
    console.log('Vite loaded in Development mode via Express Middleware Connection.');
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
    console.log('Production server listening with static compression.');
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Atur aja Server successfully running on http://localhost:${PORT}`);
  });
};

startServer().catch((error) => {
  console.error('Server failed to start:', error);
});

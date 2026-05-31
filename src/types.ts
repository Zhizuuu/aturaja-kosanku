/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Transaction {
  id: string;
  createdAt?: string; // Optional timestamp
  date: string; // YYYY-MM-DD
  type: 'income' | 'expense';
  category: string;
  amount: number;
  description: string;
  source?: 'web' | 'telegram'; // Source of transaction
  notes?: string;
}

export interface Budget {
  id: string;
  category: string;
  limit: number;
  spent: number;
  monthlyLimit?: number; // compat
  used?: number; // compat
  status?: "Aman" | "Waspada" | "Melebihi Limit";
  type?: "needs" | "wants" | "savings";
}

export interface Bill {
  id: string;
  name: string;
  amount: number;
  dueDate: string; // YYYY-MM-DD
  category: string;
  status: 'Lunas' | 'Belum Lunas';
}

export interface WishlistItem {
  id: string;
  name: string;
  cost: number;
  priority: 'Tinggi' | 'Sedang' | 'Rendah';
  category: string;
  status: 'Direncanakan' | 'Dibeli';
  notes?: string;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string; // YYYY-MM-DD
  deadline: string; // YYYY-MM-DD (compat)
  priority: 'Tinggi' | 'Sedang' | 'Rendah';
  notes?: string;
  history: { id: string; date: string; amount: number; type: 'deposit' | 'withdrawal' }[]; // compat
  createdAt: string;
  updatedAt: string;
  status: 'Active' | 'Archived';
}

export interface SavingMovement {
  id: string;
  savingGoalId: string;
  type: 'deposit' | 'withdraw';
  amount: number;
  date: string;
  note: string;
  source: 'manual' | 'telegram';
  createdAt: string;
}

export interface FinancialSummary {
  totalIncome: number;
  totalExpense: number;
  saldoSaku: number;
  totalSavings: number;
  totalAssets: number;
  dailyBudget: number;
  todayExpense: number;
  todayRemainingBudget: number;
}

export interface InventoryItem {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  status: 'Banyak' | 'Cukup' | 'Hampir Habis' | 'Habis';
  expiryDate?: string;
}

export interface KosItem {
  id: string;
  name: string;
  category: string; // Elektronik, Alat Mandi, Alat Tidur, Alat Makan, Alat Masak, Kebersihan, Dokumen, Lainnya
  quantity: number;
  condition: string; // Baik, Perlu Diganti, Rusak, Habis
  location: string;
  purchaseDate: string; // YYYY-MM-DD
  purchasePrice?: number;
  estimatedUnitPrice?: number;
  source: 'web' | 'telegram';
  notes: string;
}

export interface BahanMakanan {
  id: string;
  name: string;
  category: string; // Karbohidrat, Protein, Sayur, Buah, Bumbu, Makanan Instan, Minuman, Frozen, Lainnya
  quantity: number;
  unit: string; // gram, kg, butir, pcs, bungkus, ikat, sendok, liter, ml
  storageType: string; // Suhu Ruang, Kulkas, Freezer, Lemari/Rak
  dateAdded: string; // YYYY-MM-DD
  expiryDate: string; // YYYY-MM-DD
  expirySource: 'Otomatis' | 'Manual';
  status: 'Aman' | 'Segera Dipakai' | 'Kedaluwarsa' | 'Hampir Habis' | 'Habis';
  source: 'web' | 'telegram';
  notes: string;
}

export interface RecipeNutrition {
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
  fiber: string;
  sodium: string;
  note: string;
}

export interface StockDeductionItem {
  name: string;
  quantity: number;
  unit: string;
}

export interface TimeBreakdown {
  preparation: string;
  cooking: string;
  total: string;
}

export interface Recipe {
  id: string;
  createdAt: string;
  title: string;
  description: string;
  cookingMode: string;
  portion: string;
  cookingTime: string;
  difficulty: string;
  ingredientsUsed: string[];
  spicesUsed: string[];
  excludedIngredients: string[];
  cookingSteps: string[];
  kosTips: string;
  nutritionEstimate: RecipeNutrition;
  source: 'web' | 'telegram';
  saved?: boolean;
  
  // New fields for Chef AI & Resep improvement:
  whySuitable?: string;
  toolsNeeded?: string[];
  optionalIngredients?: string[];
  preparationSteps?: string[];
  timeBreakdown?: TimeBreakdown;
  difficultyExplanation?: string;
  substitutions?: string[];
  mistakesToAvoid?: string[];
  stockDeductionEstimate?: StockDeductionItem[];
}

export interface TelegramConnection {
  id: string;
  userProfileId: string;
  chatId: string;
  username: string;
  connectedAt: string;
  status: 'connected' | 'disconnected';
}

export interface Decision {
  id: string;
  date: string;
  itemName: string;
  cost: number;
  decisionResult: 'Aman Dibeli' | 'Boleh Dibeli Dengan Catatan' | 'Sebaiknya Ditunda' | 'Tidak Disarankan';
  aiRecommendation: string;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: string; // hh:mm
  metadata?: {
    type?: 'transaction_added' | 'decision_made' | 'general';
    transaction?: Partial<Transaction>;
    decision?: Partial<Decision>;
    status?: 'processed' | 'waiting' | 'saved' | 'corrected' | 'cancelled' | 'terkirim' | 'dipahami' | 'menunggu_konfirmasi' | 'berhasil_dicatat' | 'berhasil_dibatalkan' | 'dibatalkan' | 'gagal_proses' | 'perlu_koreksi';
    pendingActionType?: 'purchase_evaluation' | 'transaction_confirmation' | 'savings_withdrawal' | 'emergency_fund_withdrawal' | 'delete_transaction';
  };
}

export interface FinancialSummary {
  totalIncome: number;
  totalExpense: number;
  balance: number;
  dailyRemainingBudget: number;
  daysToNextSalary: number;
  unpaidBillsSum?: number;
}

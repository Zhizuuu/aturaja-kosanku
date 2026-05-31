import { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  CreditCard,
  Sliders,
  Heart,
  PiggyBank,
  MessageSquare,
  TrendingUp,
  Settings,
  Menu,
  X,
  RefreshCw,
  CheckCircle,
  Home,
  ShieldCheck,
  Zap,
  Info,
  Box,
  ShoppingBag,
  ChefHat,
  Bot,
  Calendar
} from 'lucide-react';

import { 
  Transaction, 
  Budget, 
  Bill, 
  WishlistItem, 
  SavingsGoal, 
  InventoryItem, 
  Decision, 
  ChatMessage, 
  FinancialSummary,
  KosItem,
  BahanMakanan,
  Recipe,
  TelegramConnection
} from './types';

import DashboardOverview from './components/DashboardOverview';
import TransaksiView from './components/TransaksiView';
import AnggaranView from './components/AnggaranView';
import WishlistView from './components/WishlistView';
import TabunganView from './components/TabunganView';
import AsistenView from './components/AsistenView';
import LaporanView from './components/LaporanView';
import PengaturanView from './components/PengaturanView';
import WelcomeSplash from './components/WelcomeSplash';

import BarangKosView from './components/BarangKosView';
import BahanMakananView from './components/BahanMakananView';
import ResepAIView from './components/ResepAIView';
import TelegramBotView from './components/TelegramBotView';

export default function App() {
  // Navigation State
  const [activeTab, setActiveTab] = useState<'welcome' | 'dashboard' | 'transactions' | 'budgets' | 'wishlist' | 'savings' | 'assistant' | 'reports' | 'settings' | 'barang_kos' | 'bahan_makanan' | 'resep_ai' | 'telegram_bot'>('welcome');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // User Profile metadata
  const [profileType, setProfileType] = useState<'Personal' | 'Freelancer' | 'Keluarga' | 'Bisnis Kecil'>('Personal');

  // Application Data States
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [wishlist, setWishlist] = useState<WishlistItem[]>([]);
  const [savingsGoals, setSavingsGoals] = useState<SavingsGoal[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [decisions, setDecisions] = useState<Decision[]>([]);
  const [chats, setChats] = useState<ChatMessage[]>([]);
  
  // Kosanku states
  const [kosItems, setKosItems] = useState<KosItem[]>([]);
  const [bahanMakanan, setBahanMakanan] = useState<BahanMakanan[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [telegramConnections, setTelegramConnections] = useState<TelegramConnection[]>([]);
  const [pairingCode, setPairingCode] = useState<string>('KOS-48291');

  const [summary, setSummary] = useState<FinancialSummary>({
    totalIncome: 0,
    totalExpense: 0,
    balance: 0,
    dailyRemainingBudget: 0,
    daysToNextSalary: 12,
    unpaidBillsSum: 0
  });

  const [isLoading, setIsLoading] = useState(true);
  const [isTyping, setIsTyping] = useState(false);
  const [saveSuccessNotify, setSaveSuccessNotify] = useState<string | null>(null);

  // Fetch all initial data from server
  const loadDatabase = async () => {
    try {
      setIsLoading(true);
      const res = await fetch('/api/data');
      if (!res.ok) throw new Error('Failed to retrieve resource state');
      const payload = await res.json();
      
      setTransactions(payload.transactions);
      setBudgets(payload.budgets);
      setBills(payload.bills);
      setWishlist(payload.wishlist);
      setSavingsGoals(payload.savingsGoals);
      setInventory(payload.inventory);
      setDecisions(payload.decisions);
      setChats(payload.chats);
      setSummary(payload.summary);

      // Set Kosanku states, falling back gracefully to empty arrays if undefined
      setKosItems(payload.kosItems || []);
      setBahanMakanan(payload.bahanMakanan || []);
      setRecipes(payload.recipes || []);
      setTelegramConnections(payload.telegramConnections || []);
      if (payload.pairingCode) {
        setPairingCode(payload.pairingCode);
      }
    } catch (e) {
      console.error('Database connection error:', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDatabase();
  }, []);

  // Post new Telegram chat message
  const handleSendTelegramMessage = async (text: string) => {
    try {
      setIsTyping(true);
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text })
      });
      if (!res.ok) throw new Error('Chat failed');
      const payload = await res.json();
      
      // Update our synchronized state as parsed by Gemini AI on the backend
      setChats(payload.chats);
      setTransactions(payload.transactions);
      setDecisions(payload.decisions);
      setBudgets(payload.budgets);
      
      // Fast refresh other parameters
      const statusRes = await fetch('/api/data');
      const updatedData = await statusRes.json();
      setSummary(updatedData.summary);
      setBills(updatedData.bills);
      setWishlist(updatedData.wishlist);
      setInventory(updatedData.inventory);
      setSavingsGoals(updatedData.savingsGoals);

    } catch (e) {
      console.error('Chat error:', e);
    } finally {
      setIsTyping(false);
    }
  };

  // Reset entire simulation to original states
  const handleResetData = async () => {
    try {
      const res = await fetch('/api/reset', { method: 'POST' });
      if (res.ok) {
        showSuccessNotification('Sesi pembukuan baru berhasil diaktifkan!');
        await loadDatabase();
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Manual Transaction submission helper
  const handleAddTransaction = async (txData: any) => {
    try {
      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(txData)
      });
      if (res.ok) {
        showSuccessNotification('Transaksi dicatat successfully!');
        await loadDatabase();
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Toggle bills status
  const handleToggleBill = async (id: string) => {
    try {
      const res = await fetch('/api/bills/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });
      if (res.ok) {
        showSuccessNotification('Status pelunasan tagihan terbayar otomatis!');
        await loadDatabase();
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Checkout wishlist item into expense
  const handleBuyWishlist = async (id: string) => {
    try {
      const res = await fetch('/api/wishlist/buy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });
      if (res.ok) {
        showSuccessNotification('Wishlist dicetak rill menjadi pengeluaran!');
        await loadDatabase();
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Add wishlist manually
  const handleAddWishlist = async (wlData: any) => {
    try {
      const res = await fetch('/api/wishlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(wlData)
      });
      if (res.ok) {
        showSuccessNotification('Rencana belanja baru tersimpan!');
        await loadDatabase();
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Update fridge pantry levels
  const handleUpdateInventory = async (id: string, qty: number) => {
    try {
      const res = await fetch('/api/inventory/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, quantity: qty })
      });
      if (res.ok) {
        await loadDatabase();
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Deposit towards specific saving target
  const handleContributeSaving = async (id: string, amt: number) => {
    try {
      const res = await fetch('/api/savings/contribute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, amount: amt })
      });
      if (res.ok) {
        showSuccessNotification('Setoran tabungan teralokasi murni!');
        await loadDatabase();
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Success Notification Banner
  const showSuccessNotification = (msg: string) => {
    setSaveSuccessNotify(msg);
    setTimeout(() => {
      setSaveSuccessNotify(null);
    }, 3000);
  };

  // Render navigation item helpers for clean markup
  const menuItems = [
    { id: 'dashboard' as const, label: 'Dashboard', icon: LayoutDashboard },
    { id: 'transactions' as const, label: 'Transaksi', icon: CreditCard },
    { id: 'budgets' as const, label: 'Pos Anggaran', icon: Sliders },
    { id: 'wishlist' as const, label: 'Wishlist', icon: Heart },
    { id: 'savings' as const, label: 'Tabungan', icon: PiggyBank },
    { id: 'barang_kos' as const, label: 'Barang Kos', icon: Box },
    { id: 'bahan_makanan' as const, label: 'Bahan Makanan', icon: ShoppingBag },
    { id: 'resep_ai' as const, label: 'Resep AI', icon: ChefHat },
    { id: 'telegram_bot' as const, label: 'Telegram Bot', icon: Bot },
    { id: 'reports' as const, label: 'Riwayat', icon: TrendingUp },
    { id: 'settings' as const, label: 'Pengaturan', icon: Settings },
  ];

  return (
    <div className={`min-h-screen bg-[#F7F7FA] text-gray-900 font-sans flex flex-col md:flex-row`} id="app-viewport">
      
      {/* 1. DESKTOP HOVER SIDEBAR (HIDDEN IF SPLASH WELCOME ACTIVE) */}
      {activeTab !== 'welcome' && (
        <aside className="hidden md:flex flex-col w-64 bg-white border-r border-gray-200 p-6 flex-none justify-between text-gray-500" id="app-sidebar">
          
          <div className="space-y-8">
            {/* Branding Logo Block */}
            <div className="flex items-center gap-2.5">
              <div className="text-xl font-serif font-bold text-indigo-700 tracking-tight">AK</div>
              <div>
                <h1 className="font-sans font-bold text-base text-gray-900 tracking-tight">
                  AturAja Kosanku
                </h1>
                <span className="text-[10px] text-indigo-600 font-semibold tracking-wider block">Satu dashboard untuk hidup anak kos.</span>
              </div>
            </div>

            {/* Link Rows */}
            <nav className="space-y-1.5 font-sans" id="sidebar-nav">
              
              <button
                onClick={() => setActiveTab('welcome')}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-xs rounded-xl font-medium text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition cursor-pointer"
                id="sidebar-welcome-trigger"
              >
                <Home className="w-4 h-4 text-gray-400" />
                <span>Dashboard</span>
              </button>

              <div className="h-px bg-gray-200 my-2"></div>

              {menuItems.map((item) => {
                const SelectedIcon = item.icon;
                const isSelected = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    id={`nav-${item.id}`}
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full flex items-center gap-3 px-4 py-2.5 text-xs rounded-xl font-medium transition cursor-pointer ${
                      isSelected
                        ? 'bg-indigo-50 text-indigo-700 font-semibold'
                        : 'text-gray-500 hover:text-gray-900 hover:bg-gray-100'
                    }`}
                  >
                    <SelectedIcon className={`w-4 h-4 ${isSelected ? 'text-indigo-700' : 'text-gray-400'}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="space-y-3">
            {/* Sidebar Bottom Tagline */}
            <div className="text-center py-2 px-3 bg-gray-50 rounded-xl border border-gray-100">
              <span className="text-[11px] font-medium text-gray-600">“Satu dashboard untuk hidup anak kos yang lebih teratur.”</span>
            </div>

            {/* Sidebar bottom micro-brand bar */}
            <div className="bg-white border border-gray-200 p-3.5 rounded-xl space-y-1 shadow-sm">
              <span className="text-[9px] font-semibold text-gray-400 uppercase block tracking-wider">Metode Penyimpanan</span>
              <div className="flex items-center gap-1.5 text-[11px] text-green-700">
                <span className="w-1.5 h-1.5 rounded-full bg-green-600 inline-block"></span>
                <span>Data tersimpan otomatis</span>
              </div>
            </div>
          </div>

        </aside>
      )}

      {/* 2. MOBILE HEADER & DRAWER ACCORDION (HIDDEN IF SPLASH WELCOME ACTIVE) */}
      {activeTab !== 'welcome' && (
        <header className="md:hidden bg-white border-b border-gray-200 px-5 py-4 flex items-center justify-between text-gray-900" id="app-mobile-header">
          <div className="flex items-center gap-2.5">
            <h1 className="font-bold text-base text-gray-900 tracking-wide">AturAja Kosanku</h1>
          </div>

          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-1.5 rounded-xl bg-gray-50 text-gray-500 border border-gray-100 cursor-pointer"
            id="btn-mobile-trigger"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </header>
      )}

      {/* Mobile Menu Panel */}
      {mobileMenuOpen && activeTab !== 'welcome' && (
        <div className="md:hidden bg-[#FFFDF7] border-b border-[#E8DEC8] px-5 py-4 space-y-1 animate-fadeIn z-50 absolute top-[58px] left-0 w-full text-[#1F2A1F] shadow-lg" id="mobile-nav-panel">
          <button
            onClick={() => {
              setActiveTab('welcome');
              setMobileMenuOpen(false);
            }}
            className="w-full flex items-center gap-3 px-4 py-2.5 text-xs rounded-xl text-[#6B675E] font-medium"
          >
            <Home className="w-4 h-4 text-[#2F6B3F]" />
            Halaman Utama
          </button>
          
          <div className="h-px bg-[#E8DEC8] my-1"></div>

          {menuItems.map((item) => {
            const SelectedIcon = item.icon;
            const isSelected = activeTab === item.id;
            return (
              <button
                key={item.id}
                id={`m-nav-${item.id}`}
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-4 py-2.5 text-xs rounded-xl font-medium leading-snug ${
                  isSelected ? 'bg-[#E7F3E8] text-[#2F6B3F] font-semibold border-l-4 border-[#2F6B3F]' : 'text-[#6B675E]'
                }`}
              >
                <SelectedIcon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Success Notification Banner */}
      {saveSuccessNotify && (
        <div className="fixed top-5 right-5 z-55 bg-white border border-[#CDE5CE] p-4 rounded-xl shadow-xl flex items-center gap-2.5 max-w-sm animate-fadeIn text-[#1F2A1F]" id="success-notify">
          <CheckCircle className="w-5 h-5 text-emerald-600 flex-none" />
          <p className="text-xs font-medium">{saveSuccessNotify}</p>
        </div>
      )}

      {/* 3. MAIN WORKSPACE CONTAINER */}
      <main className="flex-1 overflow-y-auto" id="app-main-content">
        
        {isLoading ? (
          <div className="flex flex-col items-center justify-center min-h-[50vh] space-y-3 p-8" id="main-loader">
            <RefreshCw className="w-7 h-7 text-[#2F6B3F] animate-spin" />
            <p className="text-xs text-[#6B675E] font-medium">Menyelaraskan data sesi transaksi...</p>
          </div>
        ) : (
          <div className={`${activeTab === 'welcome' ? '' : 'p-4 md:p-8 space-y-6'}`}>
            
            {/* WELCOME LANDING PAGE */}
            {activeTab === 'welcome' && (
              <WelcomeSplash 
                onStartDemo={() => setActiveTab('dashboard')}
                onNavigateToResources={() => setActiveTab('transactions')}
              />
            )}

            {/* DASBOR RINGKASAN TIMBANGDULU AI */}
            {activeTab === 'dashboard' && (
              <div className="space-y-6 animate-fadeIn">
                <div>
                  <h2 className="font-serif text-2xl font-bold tracking-tight text-[#1F2A1F]">Dasbor Ringkasan Finansial</h2>
                  <p className="text-xs text-[#6B675E] mt-1">Status neraca saku harian, pengawasan anggaran limit bulanan, dan audit pertimbangan AI.</p>
                </div>

                <DashboardOverview
                  summary={summary}
                  budgets={budgets}
                  decisions={decisions}
                  transactions={transactions}
                  profileType={profileType}
                  bahanMakanan={bahanMakanan}
                  kosItems={kosItems}
                  recipes={recipes}
                  telegramConnections={telegramConnections}
                  setActiveTab={setActiveTab}
                />
              </div>
            )}

            {/* MODUL CATAT TRANSAKSI MANUALLY & RECOUNT CRUD */}
            {activeTab === 'transactions' && (
              <div className="space-y-6 animate-fadeIn">
                <div>
                  <h2 className="font-serif text-2xl font-bold tracking-tight text-[#1F2A1F]">Pembukuan Transaksi Mandiri</h2>
                  <p className="text-xs text-[#6B675E] mt-1">Formulir catat pemasukan / pengeluaran kas dengan validasi input, edit kategori, amandemen, dan fitur hapus dengan tombol pembatalan.</p>
                </div>

                <TransaksiView
                  transactions={transactions}
                  onAddTransaction={handleAddTransaction}
                  onRefresh={loadDatabase}
                />
              </div>
            )}

            {/* POS ANGGARAN & ALERT METERS */}
            {activeTab === 'budgets' && (
              <div className="space-y-6 animate-fadeIn">
                <div>
                  <h2 className="font-serif text-2xl font-bold tracking-tight text-[#1F2A1F]">Batas Alokasi Anggaran (Budget)</h2>
                  <p className="text-xs text-[#6B675E] mt-1">Pantau batas anggaran dan cegah pengeluaran berlebih berdasarkan formulasi 50/30/20.</p>
                </div>

                <AnggaranView
                  budgets={budgets}
                  summary={summary}
                  onRefresh={loadDatabase}
                />
              </div>
            )}

            {/* WISHLIST GOALS TIMBANG DULU */}
            {activeTab === 'wishlist' && (
              <div className="space-y-6 animate-fadeIn">
                <div>
                  <h2 className="font-serif text-2xl font-bold tracking-tight text-[#1F2A1F]">Wishlist Rencana Belanja</h2>
                  <p className="text-xs text-[#6B675E] mt-1">Cek kelayakan belanja sebelum membeli.</p>
                </div>

                <WishlistView
                  wishlist={wishlist}
                  onAddWishlist={handleAddWishlist}
                  onBuyWishlist={handleBuyWishlist}
                  onRefresh={loadDatabase}
                />
              </div>
            )}

            {/* SAVINGS TARGET STATUS PLANNER */}
            {activeTab === 'savings' && (
              <div className="space-y-6 animate-fadeIn">
                <div>
                  <h2 className="font-serif text-2xl font-bold tracking-tight text-[#1F2A1F]">Tabungan Rencana Masa Depan</h2>
                  <p className="text-xs text-[#6B675E] mt-1">Kunci sisa anggaran untuk tabungan.</p>
                </div>

                <TabunganView
                  savingsGoals={savingsGoals}
                  onContributeSaving={handleContributeSaving}
                  onRefresh={loadDatabase}
                />
              </div>
            )}

            {/* INVENTARIS BARANG KOS */}
            {activeTab === 'barang_kos' && (
              <div className="space-y-6 animate-fadeIn">
                <div>
                  <h2 className="font-serif text-2xl font-bold tracking-tight text-[#1F2A1F]">Inventaris Kamar Kosanku</h2>
                  <p className="text-xs text-[#6B675E] mt-1">Kelola perabot, kelayakan elektronik, alat makan, dan perlengkapan mandi kamar kos Anda.</p>
                </div>

                <BarangKosView
                  kosItems={kosItems}
                  onRefresh={loadDatabase}
                  showToast={showSuccessNotification}
                />
              </div>
            )}

            {/* BAHAN MAKANAN DAPUR */}
            {activeTab === 'bahan_makanan' && (
              <div className="space-y-6 animate-fadeIn">
                <div>
                  <h2 className="font-serif text-2xl font-bold tracking-tight text-[#1F2A1F]">Persediaan Bahan Dapur Kosanku</h2>
                  <p className="text-xs text-[#6B675E] mt-1">Kawal sisa stok sayur, kulkas, telur bumbu harian, serta asisten pelacak kedaluwarsa otomatis.</p>
                </div>

                <BahanMakananView
                  bahanMakanan={bahanMakanan}
                  onRefresh={loadDatabase}
                  showToast={showSuccessNotification}
                  onNavigateToRecipes={() => setActiveTab('resep_ai')}
                />
              </div>
            )}

            {/* REKOMENDASI AI RESEP CHEF KOSANKU */}
            {activeTab === 'resep_ai' && (
              <div className="space-y-6 animate-fadeIn">
                <div>
                  <h2 className="font-serif text-2xl font-bold tracking-tight text-[#1F2A1F]">Chef AI Kosanku</h2>
                  <p className="text-xs text-[#6B675E] mt-1">Buat resep sederhana dari bahan makanan dan bumbu yang masih tersedia di kosmu.</p>
                </div>

                <ResepAIView
                  recipes={recipes}
                  bahanMakanan={bahanMakanan}
                  onRefresh={loadDatabase}
                  showToast={showSuccessNotification}
                />
              </div>
            )}

            {/* INTEGRASI BOT TELEGRAM & SANDBOX INTERAKTIF */}
            {activeTab === 'telegram_bot' && (
              <div className="space-y-6 animate-fadeIn">
                <div>
                  <h2 className="font-serif text-2xl font-bold tracking-tight text-[#1F2A1F]">Hubungkan Telegram Bot</h2>
                  <p className="text-xs text-[#6B675E] mt-1">Tautkan akun AturAja saku Anda ke bot Telegram untuk pencatatan instan, cek makanan kedaluwarsa, atau tanyakan tips hemat lewat HP.</p>
                </div>

                <TelegramBotView
                  connections={telegramConnections}
                  pairingCode={pairingCode}
                  onRefresh={loadDatabase}
                  showToast={showSuccessNotification}
                />
              </div>
            )}

            {/* AUDIT LAPORAN & EXPORTERS */}
            {activeTab === 'reports' && (
              <div className="space-y-6 animate-fadeIn">
                <div>
                  <h2 className="font-serif text-2xl font-bold tracking-tight text-[#1F2A1F]">Riwayat & Laporan Lengkap</h2>
                  <p className="text-xs text-[#6B675E] mt-1">Cetak pembukuan mutasi saku Anda dan pantau performa hemat bulanan Anda.</p>
                </div>

                <LaporanView
                  transactions={transactions}
                  budgets={budgets}
                  summary={summary}
                />
              </div>
            )}

            {/* CUSTOM PROFILES & TECH SPECS SPEECHES */}
            {activeTab === 'settings' && (
              <div className="space-y-6 animate-fadeIn">
                <div>
                  <h2 className="font-serif text-2xl font-bold tracking-tight text-[#1F2A1F]">Pengaturan Sesi Aplikasi</h2>
                  <p className="text-xs text-[#6B675E] mt-1">Sesuaikan tipe profil keuangan, kliring database lokal, dan pengaktifan mode demo.</p>
                </div>

                <PengaturanView
                  profileType={profileType}
                  onChangeProfile={(t) => setProfileType(t)}
                  onResetSimulation={handleResetData}
                />
              </div>
            )}

          </div>
        )}

      </main>

    </div>
  );
}

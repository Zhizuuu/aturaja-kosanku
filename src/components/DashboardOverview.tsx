import { useState } from 'react';
import {
  TrendingUp,
  Wallet,
  AlertTriangle,
  Clock,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Box,
  ShoppingBag,
  ChefHat,
  PlusCircle,
  ArrowRight
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell, 
  Legend 
} from 'recharts';
import { FinancialSummary, Budget, Decision, Transaction, BahanMakanan, KosItem, Recipe, TelegramConnection } from '../types';
import { getExpensesByDay, getExpensesByCategory, getBudgetUsage, formatRupiah, getDailyBudgetSummary } from '../utils';

interface DashboardOverviewProps {
  summary: FinancialSummary;
  budgets: Budget[];
  decisions: Decision[];
  transactions: Transaction[];
  profileType: string;
  bahanMakanan?: BahanMakanan[];
  kosItems?: KosItem[];
  recipes?: Recipe[];
  telegramConnections?: TelegramConnection[];
  setActiveTab?: (tab: any) => void;
}

export default function DashboardOverview({
  summary,
  budgets,
  decisions,
  transactions,
  profileType,
  bahanMakanan = [],
  kosItems = [],
  recipes = [],
  telegramConnections = [],
  setActiveTab
}: DashboardOverviewProps) {
  
  // Stats Counters
  const activeBalance = summary.balance ?? 0;
  const bahanMendekatiExpired = bahanMakanan.filter((b) => b.status === 'Segera Dipakai' || b.status === 'Kedaluwarsa');
  
  const handleTabClick = (tab: string) => {
    setActiveTab?.(tab);
  };

  // Custom Logic with Helpers
  const hasTransactions = transactions.length > 0;
  
  const dailyDataReal = getExpensesByDay(transactions, 7);
  const pieDataReal = getExpensesByCategory(transactions);
  const budgetUsage = getBudgetUsage(budgets, transactions);
  const dailySummary = getDailyBudgetSummary(transactions, summary.balance || 0, summary.unpaidBillsSum || 0);

  const dailyData = hasTransactions 
    ? dailyDataReal 
    : [{day: 'Min', amount: 0}, {day: 'Sen', amount: 0}, {day: 'Sel', amount: 0}, {day: 'Rab', amount: 0}, {day: 'Kam', amount: 0}, {day: 'Jum', amount: 0}, {day: 'Sab', amount: 0}];

  const pieData = pieDataReal.length > 0 ? pieDataReal : [
    { name: 'Makanan', value: 400 },
    { name: 'Transport', value: 300 },
    { name: 'Tagihan', value: 300 },
    { name: 'Hiburan', value: 200 },
  ];
  const COLORS = ['#818cf8', '#34d399', '#fbbf24', '#f87171', '#a78bfa', '#2dd4bf'];

  const getStatusColor = (percent: number) => {
    if (percent > 90) return 'bg-red-500';
    if (percent > 75) return 'bg-yellow-500';
    return 'bg-indigo-500';
  };


  return (
    <div className="space-y-6" id="dashboard-overview-root">
      
      {/* Title */}
      <div>
        <h2 className="font-sans text-2xl font-bold tracking-tight text-gray-900">Dashboard AturAja Kosanku</h2>
        <p className="text-sm text-gray-500 mt-1">Pantau uang saku, transaksi, stok bahan, barang kos, dan rekomendasi harian dalam satu tempat.</p>
      </div>

      {/* KPI Stats Grid */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4" id="stats-summary-cards">
        {[
          { label: 'Saldo Saku', value: formatRupiah(summary.saldoSaku) },
          { label: 'Total Tabungan', value: formatRupiah(summary.totalSavings) },
          { label: 'Total Aset', value: formatRupiah(summary.totalAssets) },
          { label: 'Pengeluaran Bulan Ini', value: formatRupiah(summary.totalExpense) },
          { label: 'Budget Harian', value: formatRupiah(summary.dailyBudget) },
          { label: 'Sisa Budget Hari Ini', value: formatRupiah(summary.todayRemainingBudget) },
        ].map((stat, i) => (
          <div key={i} className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col gap-1">
            <span className="text-[10px] text-gray-500 font-medium uppercase tracking-wider">{stat.label}</span>
            <h4 className="text-sm font-bold text-gray-900">{stat.value}</h4>
          </div>
        ))}
      </section>

      {/* Charts Section */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Bar Chart */}
        <div className="lg:col-span-2 bg-white p-6 rounded-xl shadow-sm border border-gray-100">
           <h3 className="text-sm font-bold text-gray-900 mb-4">Tren Pengeluaran Harian</h3>
           <div className="h-64">
             <ResponsiveContainer width="100%" height="100%">
               <BarChart data={dailyData}>
                 <XAxis dataKey="day" axisLine={false} tickLine={false} />
                 <YAxis axisLine={false} tickLine={false} tickFormatter={(value) => `Rp${value/1000}k`} />
                 <Tooltip />
                 <Bar dataKey="amount" fill="#6366f1" radius={[4, 4, 0, 0]} />
               </BarChart>
             </ResponsiveContainer>
           </div>
        </div>

        {/* Pie Chart */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
           <h3 className="text-sm font-bold text-gray-900 mb-4">Komposisi Pengeluaran</h3>
           <div className="h-64">
             <ResponsiveContainer width="100%" height="100%">
               <PieChart>
                 <Pie data={pieData} innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                   {pieData.map((entry, index) => (
                     <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                   ))}
                 </Pie>
                 <Tooltip />
                 <Legend />
               </PieChart>
             </ResponsiveContainer>
           </div>
        </div>
      </section>

      {/* Bottom Section */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Bottom Left: Budget */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 space-y-4">
           <h3 className="text-sm font-bold text-gray-900">Pemakaian Anggaran Bulanan</h3>
           <div className="space-y-4">
              {budgetUsage.map((budget) => {
                const percentRaw = budget.limit > 0 ? (budget.spent / budget.limit) * 100 : 0;
                const percent = Math.min(100, Math.max(0, Math.round(percentRaw)));
                return (
                <div key={budget.category} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-gray-600">{budget.category}</span>
                    <span className="font-semibold text-gray-900">{formatRupiah(budget.spent)} / {formatRupiah(budget.limit)}</span>
                  </div>
                  <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div className={`h-full ${getStatusColor(percentRaw)} rounded-full`} style={{ width: `${percent}%` }}></div>
                  </div>
                </div>
              )})}
           </div>
        </div>

        {/* Bottom Right: Actions */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 space-y-4">
           <h3 className="text-sm font-bold text-gray-900">Rekomendasi & Aksi</h3>
           <div className="bg-indigo-50 p-4 rounded-xl flex items-start gap-4">
             <div className="p-2 bg-indigo-100 rounded-lg text-indigo-700">
               <Sparkles className="w-5 h-5" />
             </div>
             <div>
                <h4 className="text-sm font-bold text-indigo-900">Masak Sawi Hari Ini</h4>
                <p className="text-xs text-indigo-700 mt-1">Stok sawi di kulkas hampir kedaluwarsa. Gunakan untuk masak tumis sawi lezat.</p>
             </div>
           </div>

           <div className="grid grid-cols-2 gap-3 pt-2">
            <button onClick={() => handleTabClick('transactions')} className="text-xs p-3 px-4 rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700 flex items-center justify-center gap-2">Catat Transaksi <ArrowRight className="w-4 h-4"/></button>
            <button onClick={() => handleTabClick('resep_ai')} className="text-xs p-3 px-4 rounded-lg bg-green-700 text-white font-medium hover:bg-green-800 flex items-center justify-center gap-2">Cek Resep AI <ArrowRight className="w-4 h-4"/></button>
           </div>
        </div>
      </section>
    </div>
  );
}

import React, { useState, useMemo } from 'react';
import { 
  Trash2, 
  Edit2, 
  Undo, 
  Tag, 
  Plus, 
  Search,
  Download,
  Calendar,
  CheckCircle,
  X,
  FileMinus,
  AlertTriangle
} from 'lucide-react';
import { Transaction } from '../types';

interface TransaksiViewProps {
  transactions: Transaction[];
  onAddTransaction: (data: any) => Promise<void>;
  onRefresh: () => Promise<void>;
}

export default function TransaksiView({ transactions, onAddTransaction, onRefresh }: TransaksiViewProps) {
  // Manual form states
  const [txType, setTxType] = useState<'income' | 'expense'>('expense');
  const [txCategory, setTxCategory] = useState('Makanan');
  const [txAmount, setTxAmount] = useState('');
  const [txDesc, setTxDesc] = useState('');
  const [txDate, setTxDate] = useState(new Date().toISOString().split('T')[0]);
  
  // Validation / Alerts
  const [formError, setFormError] = useState<string | null>(null);
  const [undoTx, setUndoTx] = useState<Transaction | null>(null);
  
  // Advanced search and filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'income' | 'expense'>('all');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterDate, setFilterDate] = useState<'all' | 'today' | 'this_week' | 'this_month'>('all');
  const [sortBy, setSortBy] = useState<'latest' | 'oldest' | 'highest' | 'lowest'>('latest');

  // Deletion Confirmation Modal States
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);

  // Edit states
  const [editingTxId, setEditingTxId] = useState<string | null>(null);
  const [editCategory, setEditCategory] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editDate, setEditDate] = useState('');

  // Submit new manual tx
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    
    // Convert logic
    const amountVal = typeof txAmount === 'string' ? parseInt(txAmount.replace(/[^0-9]/g, ''), 10) : Number(txAmount);
    
    if (isNaN(amountVal) || amountVal <= 0) {
      setFormError('Masukkan jumlah nominal transaksi yang valid.');
      return;
    }
    if (!txDesc.trim()) {
      setFormError('Keterangan transaksi harus diisi.');
      return;
    }
    
    try {
      await onAddTransaction({
        type: txType,
        category: txCategory,
        amount: amountVal,
        description: txDesc,
        date: txDate
      });
      
      setTxAmount('');
      setTxDesc('');
      setTxDate(new Date().toISOString().split('T')[0]);
    } catch (err) {
      setFormError('Gagal menambahkan transaksi. Coba lagi.');
    }
  };

  // Safe deletion modal trigger
  const requestDelete = (tx: Transaction) => {
    setConfirmDeleteId(tx.id);
    setDeletingTx(tx);
  };

  // Perform deletion
  const handleConfirmDelete = async () => {
    if (!confirmDeleteId) return;
    try {
      const res = await fetch(`/api/transactions/${confirmDeleteId}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        const payload = await res.json();
        setUndoTx(payload.transaction);
        onRefresh();
        
        const currentId = confirmDeleteId;
        setTimeout(() => {
          setUndoTx(current => current?.id === currentId ? null : current);
        }, 8000);
      }
    } catch (err) {
      console.error('Delete error:', err);
    } finally {
      setConfirmDeleteId(null);
      setDeletingTx(null);
    }
  };

  // Trigger Undo
  const handleUndoDelete = async () => {
    if (!undoTx) return;
    try {
      const res = await fetch('/api/transactions/undo', {
        method: 'POST'
      });
      if (res.ok) {
        setUndoTx(null);
        onRefresh();
      }
    } catch (err) {
      console.error('Undo error:', err);
    }
  };

  // Start Editing modal
  const startEditing = (tx: Transaction) => {
    setEditingTxId(tx.id);
    setEditCategory(tx.category);
    setEditAmount(tx.amount.toString());
    setEditDesc(tx.description);
    setEditDate(tx.date);
  };

  // Save changes
  const saveTxEdit = async (id: string) => {
    const amountVal = typeof editAmount === 'string' ? parseInt(editAmount.replace(/[^0-9]/g, ''), 10) : Number(editAmount);

    if (isNaN(amountVal) || amountVal <= 0 || !editDesc.trim()) {
      alert('Isi nominal dan deskripsi yang valid.');
      return;
    }
    try {
      const res = await fetch(`/api/transactions/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: editCategory,
          amount: amountVal,
          description: editDesc,
          date: editDate
        })
      });
      if (res.ok) {
        setEditingTxId(null);
        onRefresh();
      }
    } catch (err) {
      console.error('Edit error:', err);
    }
  };

  // Filter & Sort Logic
  const filteredTransactions = useMemo(() => {
    return transactions
      .filter((t) => {
        const matchesQuery = t.description.toLowerCase().includes(searchQuery.toLowerCase()) || 
                             t.category.toLowerCase().includes(searchQuery.toLowerCase());
        
        const matchesType = filterType === 'all' ? true : t.type === filterType;
        const matchesCategory = filterCategory === 'all' ? true : t.category.toLowerCase() === filterCategory.toLowerCase();
        
        let matchesDate = true;
        if (filterDate !== 'all') {
          const txTime = new Date(t.date).getTime();
          const now = new Date();
          now.setHours(0,0,0,0);
          
          if (filterDate === 'today') {
            const todayStr = now.toISOString().split('T')[0];
            matchesDate = t.date === todayStr;
          } else if (filterDate === 'this_week') {
            const oneWeekAgo = now.getTime() - 7 * 24 * 60 * 60 * 1000;
            matchesDate = txTime >= oneWeekAgo;
          } else if (filterDate === 'this_month') {
            const oneMonthAgo = now.getTime() - 30 * 24 * 60 * 60 * 1000;
            matchesDate = txTime >= oneMonthAgo;
          }
        }
        
        return matchesQuery && matchesType && matchesCategory && matchesDate;
      })
      .sort((a, b) => {
        if (sortBy === 'latest') {
          return new Date(b.date).getTime() - new Date(a.date).getTime();
        } else if (sortBy === 'oldest') {
          return new Date(a.date).getTime() - new Date(b.date).getTime();
        } else if (sortBy === 'highest') {
          return b.amount - a.amount;
        } else {
          return a.amount - b.amount;
        }
      });
  }, [transactions, searchQuery, filterType, filterCategory, filterDate, sortBy]);

  const handleExportCSV = () => {
    if (filteredTransactions.length === 0) {
      alert('Tidak ada transaksi untuk diekspor.');
      return;
    }
    
    let csvContent = 'ID,Tanggal,Tipe,Kategori,Jumlah (Rp),Keterangan\n';
    
    filteredTransactions.forEach((t) => {
      const row = `"${t.id}","${t.date}","${t.type}","${t.category}",${t.amount},"${t.description.replace(/"/g, '""')}"`;
      csvContent += row + '\n';
    });
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `AturAja_Ekspor_Transaksi_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const distinctCategories = useMemo(() => {
    const list = new Set<string>();
    transactions.forEach(t => list.add(t.category));
    return Array.from(list);
  }, [transactions]);

  return (
    <div className="space-y-6" id="tx-view-root">
      
      {/* 8-second Dismissible Undo toast */}
      {undoTx && (
        <div className="bg-[#FFFDF7] border-2 border-[#2F6B3F] p-4 rounded-2xl flex items-center justify-between shadow-md animate-fadeIn text-[#1F2A1F] text-xs font-sans" id="undo-banner">
          <div className="flex items-center gap-3">
            <CheckCircle className="w-5 h-5 text-[#2F6B3F] flex-none" />
            <span>Berhasil Dihapus: <strong>"{undoTx.description}"</strong> (Rp{undoTx.amount.toLocaleString('id-ID')}). Ingin membatalkannya?</span>
          </div>
          <button 
            onClick={handleUndoDelete}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-[#E7F3E8] hover:bg-[#CDE5CE] rounded-xl text-[#2F6B3F] font-bold cursor-pointer transition text-xs"
          >
            <Undo className="w-4 h-4" />
            <span>Urungkan Pembuangan</span>
          </button>
        </div>
      )}

      {/* Confirmation Deletion Modal overlay */}
      {confirmDeleteId && deletingTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white border border-[#E8DEC8] rounded-3xl p-6 max-w-sm w-full space-y-4 shadow-xl animate-scaleIn">
            <div className="flex items-center gap-3 text-red-650">
              <AlertTriangle className="w-6 h-6 flex-none text-red-500 animate-pulse" />
              <h4 className="font-serif text-md font-bold text-[#1F2A1F]">Konfirmasi Hapus Transaksi</h4>
            </div>
            <p className="text-xs text-[#6B675E] leading-relaxed font-sans">
              Apakah Anda yakin ingin menghapus transaksi <strong>"{deletingTx.description}"</strong> senilai <strong>Rp{deletingTx.amount.toLocaleString('id-ID')}</strong>? Tindakan ini akan langsung memulihkan pagu limit anggaran Anda.
            </p>
            <div className="flex justify-end gap-2 text-xs">
              <button
                onClick={() => { setConfirmDeleteId(null); setDeletingTx(null); }}
                className="px-4 py-2.5 bg-white border border-[#E8DEC8] text-[#6B675E] rounded-xl font-semibold"
              >
                Batal
              </button>
              <button
                onClick={handleConfirmDelete}
                className="px-4 py-2.5 bg-red-600 border border-red-700 text-white font-bold rounded-xl cursor-pointer hover:bg-red-700"
              >
                Hapus Transaksi
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left column: Manual Transaction entry form */}
        <div className="lg:col-span-4" id="manual-tx-form-container">
          <div className="bg-white border border-[#E8DEC8] rounded-3xl p-5 shadow-xs space-y-4">
            <div>
              <h3 className="font-serif text-lg font-bold text-[#1F2A1F] tracking-tight">Catat Transaksi Baru</h3>
              <p className="text-[10px] text-[#2F6B3F] font-bold mt-0.5 tracking-wider uppercase">Pencatatan Instan Kosanku</p>
            </div>

            {formError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 leading-relaxed">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4 text-xs text-[#1F2A1F]">
              <div>
                <label className="block text-[10px] font-bold text-[#2F6B3F] uppercase tracking-wider mb-1.5">Tipe Aliran Uang</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTxType('expense');
                      setTxCategory('Makanan');
                    }}
                    className={`py-2 text-xs font-bold rounded-xl border cursor-pointer text-center transition duration-150 ${
                      txType === 'expense'
                        ? 'bg-orange-50 border-orange-200 text-[#D97706] shadow-xs'
                        : 'bg-[#FFFDF7] border-[#E8DEC8] text-[#6B675E] hover:text-[#1F2A1F]'
                    }`}
                  >
                    Pengeluaran (-)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTxType('income');
                      setTxCategory('Gaji');
                    }}
                    className={`py-2 text-xs font-bold rounded-xl border cursor-pointer text-center transition duration-150 ${
                      txType === 'income'
                        ? 'bg-[#E7F3E8] border-[#2F6B3F]/20 text-[#2F6B3F] shadow-xs'
                        : 'bg-[#FFFDF7] border-[#E8DEC8] text-[#6B675E] hover:text-[#1F2A1F]'
                    }`}
                  >
                    Pemasukan (+)
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-[#2F6B3F] uppercase tracking-wider mb-1.5">Kategori Transaksi</label>
                <select
                  value={txCategory}
                  onChange={(e) => setTxCategory(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FFFDF7] border border-[#E8DEC8] text-[#1F2A1F] focus:outline-none focus:border-[#2F6B3F] font-sans"
                  id="tx-select-category"
                >
                  {txType === 'expense' ? (
                    <>
                      <option value="Makanan">Makanan</option>
                      <option value="Transportasi">Transportasi</option>
                      <option value="Hiburan">Hiburan</option>
                      <option value="Tagihan">Tagihan</option>
                      <option value="Lainnya">Lainnya</option>
                    </>
                  ) : (
                    <>
                      <option value="Gaji">Uang Saku / Bulanan</option>
                      <option value="Sampingan">Magang & Freelance</option>
                      <option value="Lainnya">Sektor Lainnya</option>
                    </>
                  )}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-[#2F6B3F] uppercase tracking-wider mb-1.5">Nominal (Rupiah)</label>
                <div className="relative">
                  <span className="absolute left-3.5 top-2.5 text-xs text-[#6B675E] font-bold">Rp</span>
                  <input
                    type="number"
                    required
                    placeholder="Contoh: 15000"
                    value={txAmount}
                    onChange={(e) => setTxAmount(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#FFFDF7] border border-[#E8DEC8] text-[#1F2A1F] font-mono placeholder-[#6B675E]/40 focus:outline-none focus:border-[#2F6B3F]"
                    id="tx-input-amount"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-[#2F6B3F] uppercase tracking-wider mb-1.5">Tanggal Pembayaran</label>
                <input
                  type="date"
                  required
                  value={txDate}
                  onChange={(e) => setTxDate(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FFFDF7] border border-[#E8DEC8] text-[#1F2A1F] font-mono focus:outline-none focus:border-[#2F6B3F]"
                  id="tx-input-date"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-[#2F6B3F] uppercase tracking-wider mb-1.5">Catatan / Keterangan Memo</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Beli telur ketengan & garam dapur"
                  maxLength={40}
                  value={txDesc}
                  onChange={(e) => setTxDesc(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FFFDF7] border border-[#E8DEC8] text-[#1F2A1F] placeholder-[#6B675E]/40 focus:outline-none focus:border-[#2F6B3F]"
                  id="tx-input-description"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3.5 mt-2 rounded-xl text-xs font-bold text-white bg-[#2F6B3F] hover:bg-[#20492B] border border-[#23512F] cursor-pointer transition shadow-xs flex items-center justify-center gap-1.5"
                id="btn-tx-submit"
              >
                <Plus className="w-4 h-4 text-white" />
                <span>Simpan Transaksi</span>
              </button>
            </form>
          </div>
        </div>

        {/* Right column: Search, Sorting, Filters, Export, and History */}
        <div className="lg:col-span-8 flex flex-col space-y-4" id="all-transactions-list">
          
          {/* Header row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#E8DEC8] pb-3 gap-3">
            <div>
              <h3 className="font-serif text-lg font-bold text-[#1F2A1F]">Riwayat Catatan Arus Keuangan</h3>
              <p className="text-xs text-[#6B675E] mt-0.5">Kelola data pengeluaran harian dan pemasukan saku bulanan teratur.</p>
            </div>
            
            <button
              onClick={handleExportCSV}
              className="flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-[#FAF7EF] border border-[#E8DEC8] rounded-xl text-[#6B675E] hover:text-[#1F2A1F] font-bold transition text-xs flex-none cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#2F6B3F]" />
              <span>Ekspor ke CSV</span>
            </button>
          </div>

          {/* Search & Filters */}
          <div className="bg-white border border-[#E8DEC8] rounded-3xl p-4.5 space-y-3.5 shadow-xs">
            {/* Search query */}
            <div className="relative">
              <Search className="absolute left-3 top-3 w-4 h-4 text-[#6B675E]" />
              <input
                type="text"
                placeholder="Cari transaksi berdasarkan nama atau kategori..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-[#FAF7EF] border border-[#E8DEC8] rounded-xl text-xs text-[#1F2A1F] placeholder-[#6B675E]/45 focus:outline-none focus:border-[#2F6B3F] font-sans"
              />
            </div>

            {/* Grid of filters */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs text-[#1F2A1F] font-sans">
              
              <div className="space-y-1">
                <span className="text-[9px] font-bold text-[#2F6B3F] uppercase tracking-wider block">ALIRAN KAS</span>
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value as any)}
                  className="w-full bg-[#FAF7EF] border border-[#E8DEC8] px-2 py-1.5 rounded-lg text-[#1F2A1F]"
                >
                  <option value="all">Semua Tipe</option>
                  <option value="income">Pemasukan (+)</option>
                  <option value="expense">Pengeluaran (-)</option>
                </select>
              </div>

              <div className="space-y-1">
                <span className="text-[9px] font-bold text-[#2F6B3F] uppercase tracking-wider block">KATEGORI</span>
                <select
                  value={filterCategory}
                  onChange={(e) => setFilterCategory(e.target.value)}
                  className="w-full bg-[#FAF7EF] border border-[#E8DEC8] px-2 py-1.5 rounded-lg text-[#1F2A1F]"
                >
                  <option value="all">Semua Kategori</option>
                  {distinctCategories.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <span className="text-[9px] font-bold text-[#2F6B3F] uppercase tracking-wider block">RENTANG WAKTU</span>
                <select
                  value={filterDate}
                  onChange={(e) => setFilterDate(e.target.value as any)}
                  className="w-full bg-[#FAF7EF] border border-[#E8DEC8] px-2 py-1.5 rounded-lg text-[#1F2A1F]"
                >
                  <option value="all">Semua Waktu</option>
                  <option value="today">Hari Ini</option>
                  <option value="this_week">7 Hari Terakhir</option>
                  <option value="this_month">30 Hari Terakhir</option>
                </select>
              </div>

              <div className="space-y-1">
                <span className="text-[9px] font-bold text-[#2F6B3F] uppercase tracking-wider block">URUTKAN BERDASARKAN</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  className="w-full bg-[#FAF7EF] border border-[#E8DEC8] px-2 py-1.5 rounded-lg text-[#1F2A1F]"
                >
                  <option value="latest">Tanggal Terbaru</option>
                  <option value="oldest">Tanggal Terlama</option>
                  <option value="highest">Nominal Terbesar</option>
                  <option value="lowest">Nominal Terkecil</option>
                </select>
              </div>

            </div>
          </div>

          {/* Render List items */}
          <div className="space-y-3 max-h-[580px] overflow-y-auto pr-1">
            {filteredTransactions.length === 0 ? (
              <div className="bg-white border border-[#E8DEC8] rounded-3xl py-12 text-center text-[#6B675E] space-y-4 shadow-xs">
                <FileMinus className="w-10 h-10 mx-auto text-[#6B675E]/30" />
                <p className="text-xs font-sans">Belum ada transaksi terekam pada kriteria pencarian ini.</p>
              </div>
            ) : (
              filteredTransactions.map((t) => (
                <div
                  key={t.id}
                  className={`bg-white border ${editingTxId === t.id ? 'border-amber-500 ring-1 ring-amber-500' : 'border-[#E8DEC8]'} hover:border-[#2F6B3F]/40 rounded-2xl p-4 transition duration-150 shadow-xs`}
                  id={`tx-card-${t.id}`}
                >
                  {editingTxId === t.id ? (
                    /* EDITING OVERLAY IN-LINE */
                    <div className="space-y-3.5 text-xs text-[#1F2A1F] animate-fadeIn">
                      <div className="flex justify-between items-center pb-2 border-b border-[#FAF7EF]">
                        <span className="font-bold text-xs text-[#2F6B3F] uppercase">Koreksi Data Riwayat</span>
                        <button onClick={() => setEditingTxId(null)} className="p-1 rounded-lg hover:bg-[#FAF7EF] text-[#6B675E]">
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[9.5px] font-bold text-[#6B675E] uppercase mb-1">Kategori</label>
                          <select
                            value={editCategory}
                            onChange={(e) => setEditCategory(e.target.value)}
                            className="w-full bg-[#FFFDF7] border border-[#E8DEC8] px-3 py-2 rounded-lg text-[#1F2A1F] focus:outline-none"
                          >
                            {t.type === 'expense' ? (
                              <>
                                <option value="Makanan">Makanan</option>
                                <option value="Transportasi">Transportasi</option>
                                <option value="Hiburan">Hiburan</option>
                                <option value="Tagihan">Tagihan</option>
                                <option value="Lainnya">Lainnya</option>
                              </>
                            ) : (
                              <>
                                <option value="Gaji">Uang Saku / Bulanan</option>
                                <option value="Sampingan">Magang & Freelance</option>
                                <option value="Lainnya">Sektor Lainnya</option>
                              </>
                            )}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[9.5px] font-bold text-[#6B675E] uppercase mb-1">Nominal (Rupiah)</label>
                          <input
                            type="number"
                            value={editAmount}
                            onChange={(e) => setEditAmount(e.target.value)}
                            className="w-full bg-[#FFFDF7] border border-[#E8DEC8] px-3 py-2 rounded-lg text-[#1F2A1F] font-mono focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[9.5px] font-bold text-[#6B675E] uppercase mb-1">Keterangan / Memo</label>
                          <input
                            type="text"
                            value={editDesc}
                            onChange={(e) => setEditDesc(e.target.value)}
                            className="w-full bg-[#FFFDF7] border border-[#E8DEC8] px-3 py-2 rounded-lg text-[#1F2A1F] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[9.5px] font-bold text-[#6B675E] uppercase mb-1">Tanggal</label>
                          <input
                            type="date"
                            value={editDate}
                            onChange={(e) => setEditDate(e.target.value)}
                            className="w-full bg-[#FFFDF7] border border-[#E8DEC8] px-3 py-2 rounded-lg text-[#1F2A1F] font-mono focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="flex gap-2 justify-end pt-2">
                        <button
                          onClick={() => setEditingTxId(null)}
                          className="px-4 py-2 bg-white border border-[#E8DEC8] rounded-xl text-[#6B675E] hover:text-[#1F2A1F] text-xs font-semibold"
                        >
                          Batal
                        </button>
                        <button
                          onClick={() => saveTxEdit(t.id)}
                          className="px-5 py-2 bg-[#2F6B3F] hover:bg-[#20492B] border border-[#23512F] text-white font-bold rounded-xl text-xs cursor-pointer transition shadow-xs"
                        >
                          Simpan Amandemen
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* NORMAL DETAILED TRANSACTIONS */
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      
                      <div className="flex items-center gap-3.5">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm ${
                          t.type === 'income'
                            ? 'bg-[#E7F3E8] text-[#2F6B3F] border border-[#2F6B3F]/10'
                            : 'bg-orange-50 text-[#D97706] border border-orange-100'
                        }`}>
                          {t.type === 'income' ? '+' : '-'}
                        </div>
                        
                        <div className="space-y-1">
                          <p className="text-sm font-bold text-[#1F2A1F] leading-snug font-serif">{t.description}</p>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 text-[10px] bg-[#FAF7EF] text-[#2F6B3F] border border-[#E8DEC8] px-2 py-0.5 rounded-lg">
                              <Tag className="w-3 h-3 text-[#2F6B3F]" />
                              {t.category}
                            </span>
                            <span className="text-[10.5px] text-[#6B675E] font-mono flex items-center gap-1">
                              <Calendar className="w-3.5 h-3.5 opacity-70 text-[#2F6B3F]" />
                              {t.date}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Right side elements */}
                      <div className="flex items-center justify-between sm:justify-end gap-5 border-t border-[#FAF7EF] pt-3 sm:pt-0 sm:border-0">
                        <span className={`font-serif font-bold text-md w-32 sm:text-right ${
                          t.type === 'income' ? 'text-[#2F6B3F]' : 'text-red-700'
                        }`}>
                          {t.type === 'income' ? '+' : '-'} Rp{t.amount.toLocaleString('id-ID')}
                        </span>
                        
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => startEditing(t)}
                            className="p-2 rounded-xl bg-white border border-[#E8DEC8] hover:bg-[#FAF7EF] text-[#6B675E] hover:text-[#2F6B3F] transition cursor-pointer"
                            title="Koreksi transaksi"
                            id={`btn-edit-tx-${t.id}`}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          
                          <button
                            onClick={() => requestDelete(t)}
                            className="p-2 rounded-xl bg-white border border-[#E8DEC8] hover:bg-red-50 text-[#6B675E] hover:text-red-700 transition cursor-pointer"
                            title="Hapus transaksi"
                            id={`btn-delete-tx-${t.id}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

      </div>

    </div>
  );
}

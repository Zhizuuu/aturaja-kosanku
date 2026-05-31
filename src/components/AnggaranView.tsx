import React, { useState } from 'react';
import { Budget } from '../types';
import { 
  ShieldAlert, 
  CheckCircle, 
  Flame, 
  Edit2, 
  Check, 
  X,
  PiggyBank
} from 'lucide-react';

interface AnggaranViewProps {
  budgets: Budget[];
  summary: any;
  onRefresh?: () => Promise<void>;
}

export default function AnggaranView({ budgets, summary, onRefresh }: AnggaranViewProps) {
  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLimitVal, setEditLimitVal] = useState<string>('');
  const [updating, setUpdating] = useState(false);

  // Add category state
  const [showAddForm, setShowAddForm] = useState(false);
  const [addCatCategory, setAddCatCategory] = useState('');
  const [addCatLimit, setAddCatLimit] = useState('');
  const [addCatType, setAddCatType] = useState('needs');

  // Delete category state
  const [deleteCatId, setDeleteCatId] = useState<string | null>(null);

  const needsCategories = ['Makanan', 'Transportasi', 'Tagihan'];
  const wantsCategories = ['Hiburan', 'Lainnya'];

  const needsBudgets = budgets.filter(b => b.type === 'needs' || (!b.type && needsCategories.includes(b.category)));
  const wantsBudgets = budgets.filter(b => b.type === 'wants' || (!b.type && wantsCategories.includes(b.category)));

  const totalNeedsLimit = needsBudgets.reduce((s, b) => s + b.limit, 0);
  const totalNeedsSpent = needsBudgets.reduce((s, b) => s + b.spent, 0);
  const totalWantsLimit = wantsBudgets.reduce((s, b) => s + b.limit, 0);
  const totalWantsSpent = wantsBudgets.reduce((s, b) => s + b.spent, 0);

  const totalSavingsAktual = summary?.totalSavings || 0;
  const totalTargetTabungan = 20000000; // Placeholder until passed properly
  
  const handleStartEdit = (b: Budget) => {
    setEditingId(b.id);
    setEditLimitVal(String(b.limit));
  };

  const handleSaveLimit = async (id: string) => {
    if (!editLimitVal || isNaN(Number(editLimitVal)) || Number(editLimitVal) <= 0) {
      alert('Masukkan limit bulanan yang valid.');
      return;
    }

    setUpdating(true);
    try {
      const res = await fetch(`/api/budgets/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ limit: Number(editLimitVal) })
      });

      if (res.ok) {
        setEditingId(null);
        if (onRefresh) await onRefresh();
      } else {
        alert('Gagal memperbarui limit anggaran.');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setUpdating(false);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addCatCategory.trim() || !addCatLimit || Number(addCatLimit) <= 0) return;
    setUpdating(true);
    try {
      const res = await fetch('/api/budgets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          category: addCatCategory, 
          limit: Number(addCatLimit), 
          type: addCatType 
        })
      });
      if (res.ok) {
        setAddCatCategory('');
        setAddCatLimit('');
        setShowAddForm(false);
        if (onRefresh) await onRefresh();
      } else {
        const payload = await res.json();
        alert(`Gagal menambah: ${payload.error}`);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setUpdating(false);
    }
  };

  const handleDeleteCategory = async () => {
    if (!deleteCatId) return;
    setUpdating(true);
    try {
      const res = await fetch(`/api/budgets/${deleteCatId}`, { method: 'DELETE' });
      if (res.ok) {
        setDeleteCatId(null);
        if (onRefresh) await onRefresh();
      }
    } catch(err) {
      console.error(err);
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="space-y-6" id="budget-view-root">
      
      {deleteCatId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white border border-[#E8DEC8] rounded-3xl p-6 max-w-sm w-full space-y-4 shadow-xl text-center">
            <ShieldAlert className="w-10 h-10 text-red-500 mx-auto" />
            <h4 className="font-serif text-lg font-bold text-[#1F2A1F]">Hapus Pos Anggaran</h4>
            <p className="text-xs text-[#6B675E]">Apakah Anda yakin? Seluruh transaksi yang memakai kategori ini akan otomatis dipindahkan ke kategori <strong>Lainnya</strong>.</p>
            <div className="flex justify-center gap-3 pt-4">
              <button disabled={updating} onClick={() => setDeleteCatId(null)} className="px-5 py-2 bg-white border border-[#E8DEC8] text-[#6B675E] font-semibold rounded-xl text-xs hover:bg-gray-50">Batal</button>
              <button disabled={updating} onClick={handleDeleteCategory} className="px-5 py-2 bg-red-600 text-white font-bold rounded-xl text-xs hover:bg-red-700">Ya, Hapus</button>
            </div>
          </div>
        </div>
      )}

      {showAddForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white border border-[#E8DEC8] rounded-3xl p-6 max-w-sm w-full space-y-4 shadow-xl">
             <div className="flex justify-between items-center mb-2">
                <h4 className="font-serif text-lg font-bold text-[#1F2A1F]">Tambah Pos Anggaran</h4>
                <button onClick={() => setShowAddForm(false)} className="text-[#6B675E] hover:text-[#2F6B3F]"><X className="w-5 h-5" /></button>
             </div>
             <form onSubmit={handleAddCategory} className="space-y-4">
                <div>
                   <label className="block text-[10px] font-bold text-[#2F6B3F] uppercase tracking-wider mb-1.5">Nama Pos / Kategori</label>
                   <input type="text" required value={addCatCategory} onChange={e => setAddCatCategory(e.target.value)} placeholder="Contoh: Belanja Bulanan" className="w-full px-3 py-2.5 rounded-xl bg-[#FFFDF7] border border-[#E8DEC8] text-xs font-sans focus:outline-none" />
                </div>
                <div>
                   <label className="block text-[10px] font-bold text-[#2F6B3F] uppercase tracking-wider mb-1.5">Limit Rupiah</label>
                   <input type="number" required value={addCatLimit} onChange={e => setAddCatLimit(e.target.value)} placeholder="Contoh: 500000" className="w-full px-3 py-2.5 rounded-xl bg-[#FFFDF7] border border-[#E8DEC8] text-xs font-mono focus:outline-none" />
                </div>
                <div>
                   <label className="block text-[10px] font-bold text-[#2F6B3F] uppercase tracking-wider mb-1.5">Tipe Alokasi</label>
                   <select value={addCatType} onChange={e => setAddCatType(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-[#FFFDF7] border border-[#E8DEC8] text-xs font-sans focus:outline-none">
                      <option value="needs">Kebutuhan Pokok (Needs)</option>
                      <option value="wants">Keinginan & Sekunder (Wants)</option>
                   </select>
                </div>
                <button type="submit" disabled={updating} className="w-full py-3 mt-2 rounded-xl text-xs font-bold text-white bg-[#2F6B3F] transition hover:bg-[#20492B]">Simpan Pos Baru</button>
             </form>
          </div>
        </div>
      )}

      {/* Dynamic Alerts Banner */}
      <div className="flex justify-between items-end">
        <div className="flex-1">
          {(() => {
        const overLimitBudgets = budgets.filter(b => b.spent > b.limit);
        const warningBudgets = budgets.filter(b => b.spent >= b.limit * 0.8 && b.spent <= b.limit);
        
        if (overLimitBudgets.length > 0) {
          return (
            <div className="bg-red-50 border border-red-200 p-4 rounded-2xl flex items-start gap-3.5 text-red-700 text-xs shadow-xs animate-fadeIn" id="budget-fatal-alert">
              <Flame className="w-5 h-5 text-red-500 mt-0.5 flex-none animate-bounce" />
              <div>
                <strong className="text-sm font-serif font-bold text-red-800 block">Pemberitahuan: Anggaran Melebihi Batas!</strong>
                <p className="mt-1 leading-relaxed text-[#6B675E]">
                  Pos pengeluaran berikut telah melewati rencana limit bulanan: <strong>{overLimitBudgets.map(b => b.category).join(', ')}</strong>. Sebaiknya rem sejenak pos pengeluaran di atas atau naikkan target limit alokasinya.
                </p>
              </div>
            </div>
          );
        } else if (warningBudgets.length > 0) {
          return (
            <div className="bg-amber-50 border border-amber-200 p-4 rounded-2xl flex items-start gap-3.5 text-amber-700 text-xs shadow-xs animate-fadeIn" id="budget-warning-alert">
              <ShieldAlert className="w-5 h-5 text-amber-500 mt-0.5 flex-none" />
              <div>
                <strong className="text-sm font-serif font-bold text-amber-800 block">Awas: Porsi Anggaran Kritis!</strong>
                <p className="mt-1 leading-relaxed text-[#6B675E]">
                  Alokasi pembayaran pos <strong>{warningBudgets.map(b => b.category).join(', ')}</strong> sudah terpakai di atas 80%. Batasi transaksi tambahan di minggu ini agar kas terjaga aman sampai tanggal gajian berikutnya.
                </p>
              </div>
            </div>
          );
        } else {
          return (
            <div className="bg-[#E7F3E8] border border-[#2F6B3F]/20 p-4 rounded-2xl flex items-start gap-3.5 text-[#2F6B3F] text-xs shadow-xs animate-fadeIn" id="budget-safe-alert">
              <CheckCircle className="w-5 h-5 text-[#2F6B3F] mt-0.5 flex-none" />
              <div>
                <strong className="text-sm font-serif font-bold text-[#1F2A1F] block">Rencana Pengeluaran Sehat & Terkendali!</strong>
                <p className="mt-1 leading-relaxed text-[#6B675E]">
                  Bagus sekali! Seluruh pos pengeluaran kamar kosan terekam di kuota batas aman. Pertahankan cara belanja bijak ini demi menumpuk pundi dana impian dengan cepat.
                </p>
              </div>
            </div>
          );
        }
      })()}
        </div>
        <div className="flex-none pt-4 sm:pt-0 sm:pl-4">
           <button
             onClick={() => setShowAddForm(true)}
             className="w-full sm:w-auto px-4 py-2 bg-white border border-[#2F6B3F] text-[#2F6B3F] font-bold rounded-xl text-xs hover:bg-[#E7F3E8] transition whitespace-nowrap cursor-pointer shadow-xs"
           >
             + Tambah Pos Anggaran
           </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left column: Categorized progress blocks following 50/30/20 format - 8 columns */}
        <div className="lg:col-span-8 space-y-6" id="budget-categorized-list">
          
          {/* Group 1: 50% Needs block */}
          <div className="space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#E8DEC8] pb-2 gap-2">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold px-2 py-0.5 bg-[#E7F3E8] border border-[#2F6B3F]/15 text-[#2F6B3F] rounded uppercase">
                  50% Alokasi
                </span>
                <h4 className="font-serif text-[#1F2A1F] text-sm font-bold">Pengeluaran Pokok Esensial (Needs)</h4>
              </div>
              <span className="text-xs font-mono text-[#6B675E]">
                Terpakai: Rp{totalNeedsSpent.toLocaleString('id-ID')} / Rp{totalNeedsLimit.toLocaleString('id-ID')}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {needsBudgets.map((b) => {
                const spentPercent = Math.round((b.spent / b.limit) * 100);
                const isOver = b.spent > b.limit;
                const isWarn = spentPercent >= 80 && spentPercent <= 100;
                const isEditing = editingId === b.id;

                return (
                  <div 
                    key={b.id}
                    className={`bg-white border rounded-3xl p-4.5 flex flex-col justify-between h-44 relative transition duration-150 ${
                      isOver ? 'border-red-200' : isWarn ? 'border-amber-200' : 'border-[#E8DEC8] hover:border-[#2F6B3F]/30'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-serif text-sm font-bold text-[#1F2A1F] block">{b.category}</span>
                          {!isEditing && b.category !== 'Lainnya' && (
                            <button
                               onClick={() => setDeleteCatId(b.id)}
                               className="text-red-400 hover:text-red-600 transition p-1 opacity-0 group-hover:opacity-100"
                               title="Hapus pos anggaran"
                            >
                               <X className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                        
                        {!isEditing && (
                          <button
                            onClick={() => handleStartEdit(b)}
                            className="text-[#6B675E] hover:text-[#2F6B3F] transition p-1"
                            title="Edit alokasi anggaran"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-[#6B675E] text-[11px]">Anggaran Pokok</span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          isOver ? 'bg-red-50 text-red-750' :
                          isWarn ? 'bg-amber-50 text-amber-700' :
                          'bg-[#FAF7EF] text-[#2F6B3F]'
                        }`}>
                          {spentPercent}% Terpakai
                        </span>
                      </div>
                    </div>

                    {/* Progress sliders */}
                    <div className="space-y-2">
                      {isEditing ? (
                        <div className="flex items-center gap-1.5 bg-[#FAF7EF] p-1.5 rounded-xl border border-[#E8DEC8]">
                          <span className="text-[10px] font-bold text-[#6B675E] pl-1.5">Rp</span>
                          <input
                            type="number"
                            value={editLimitVal}
                            onChange={(e) => setEditLimitVal(e.target.value)}
                            className="bg-transparent border-0 text-[#1F2A1F] focus:outline-none w-full text-xs font-bold font-mono"
                          />
                          <button
                            onClick={() => handleSaveLimit(b.id)}
                            disabled={updating}
                            className="p-1 text-[#2F6B3F] hover:bg-[#E7F3E8] rounded transition cursor-pointer"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            className="p-1 text-[#6B675E] hover:bg-stone-100 rounded transition cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="w-full bg-[#FAF7EF] rounded-full h-2 overflow-hidden border border-[#E8DEC8]">
                            <div 
                              className={`h-full rounded-full transition-all duration-150 ${
                                isOver ? 'bg-red-500' : isWarn ? 'bg-orange-500' : 'bg-[#2F6B3F]'
                              }`}
                              style={{ width: `${Math.min(spentPercent, 100)}%` }}
                            ></div>
                          </div>
                          
                          <div className="flex justify-between items-center font-mono text-[10.5px] text-[#6B675E]">
                            <span>Sisa: Rp{Math.max(0, b.limit - b.spent).toLocaleString('id-ID')}</span>
                            <span>Limit: Rp{b.limit.toLocaleString('id-ID')}</span>
                          </div>
                        </>
                      )}
                    </div>

                    <div className="text-[10.5px] border-t border-[#FAF7EF] pt-2.5 flex justify-between items-center text-[#6B675E]">
                      <span>KONDISI POS:</span>
                      <strong className={isOver ? 'text-red-700' : isWarn ? 'text-[#D97706]' : 'text-[#2F6B3F]'}>
                        {isOver ? '🚨 MELEBIHI' : isWarn ? '⚠️ WASPADA' : '✓ AMAN'}
                      </strong>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Group 2: 30% Wants block */}
          <div className="space-y-3.5 pt-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#E8DEC8] pb-2 gap-2">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold px-2 py-0.5 bg-orange-50 border border-orange-200 text-orange-600 rounded uppercase">
                  30% Alokasi
                </span>
                <h4 className="font-serif text-[#1F2A1F] text-sm font-bold">Keinginan & Jajan Santai (Wants)</h4>
              </div>
              <span className="text-xs font-mono text-[#6B675E]">
                Terpakai: Rp{totalWantsSpent.toLocaleString('id-ID')} / Rp{totalWantsLimit.toLocaleString('id-ID')}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {wantsBudgets.map((b) => {
                const spentPercent = Math.round((b.spent / b.limit) * 100);
                const isOver = b.spent > b.limit;
                const isWarn = spentPercent >= 80 && spentPercent <= 100;
                const isEditing = editingId === b.id;

                return (
                  <div 
                    key={b.id}
                    className={`bg-white border rounded-3xl p-4.5 flex flex-col justify-between h-44 relative transition duration-155 ${
                      isOver ? 'border-red-200' : isWarn ? 'border-amber-200' : 'border-[#E8DEC8] hover:border-[#2F6B3F]/30'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                           <span className="font-serif text-sm font-bold text-[#1F2A1F] block">{b.category}</span>
                           {!isEditing && b.category !== 'Lainnya' && (
                            <button
                               onClick={() => setDeleteCatId(b.id)}
                               className="text-red-400 hover:text-red-600 transition p-1 opacity-0 group-hover:opacity-100"
                               title="Hapus pos anggaran"
                            >
                               <X className="w-3 h-3" />
                            </button>
                           )}
                        </div>
                        {!isEditing && (
                          <button
                            onClick={() => handleStartEdit(b)}
                            className="text-[#6B675E] hover:text-[#2F6B3F] transition p-1"
                            title="Edit alokasi anggaran"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-[#6B675E] text-[11px]">Anggaran Kebutuhan Sekunder</span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          isOver ? 'bg-red-50 text-red-700' :
                          isWarn ? 'bg-amber-50 text-amber-700' :
                          'bg-[#FAF7EF] text-orange-600'
                        }`}>
                          {spentPercent}% Terpakai
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {isEditing ? (
                        <div className="flex items-center gap-1.5 bg-[#FAF7EF] p-1.5 rounded-xl border border-[#E8DEC8]">
                          <span className="text-[10px] font-bold text-[#6B675E] pl-1.5">Rp</span>
                          <input
                            type="number"
                            value={editLimitVal}
                            onChange={(e) => setEditLimitVal(e.target.value)}
                            className="bg-transparent border-0 text-[#1F2A1F] focus:outline-none w-full text-xs font-bold font-mono"
                          />
                          <button
                            onClick={() => handleSaveLimit(b.id)}
                            disabled={updating}
                            className="p-1 text-[#2F6B3F] hover:bg-[#E7F3E8] rounded transition cursor-pointer"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            className="p-1 text-[#6B675E] hover:bg-stone-100 rounded transition cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="w-full bg-[#FAF7EF] rounded-full h-2 overflow-hidden border border-[#E8DEC8]">
                            <div 
                              className={`h-full rounded-full transition-all duration-150 ${
                                isOver ? 'bg-red-500' : isWarn ? 'bg-orange-500' : 'bg-orange-400'
                              }`}
                              style={{ width: `${Math.min(spentPercent, 100)}%` }}
                            ></div>
                          </div>
                          
                          <div className="flex justify-between items-center font-mono text-[10.5px] text-[#6B675E]">
                            <span>Sisa: Rp{Math.max(0, b.limit - b.spent).toLocaleString('id-ID')}</span>
                            <span>Limit: Rp{b.limit.toLocaleString('id-ID')}</span>
                          </div>
                        </>
                      )}
                    </div>

                    <div className="text-[10.5px] border-t border-[#FAF7EF] pt-2.5 flex justify-between items-center text-[#6B675E]">
                      <span>KONDISI POS:</span>
                      <strong className={isOver ? 'text-red-700' : isWarn ? 'text-[#D97706]' : 'text-orange-500'}>
                        {isOver ? '🚨 MELEBIHI' : isWarn ? '⚠️ WASPADA' : '✓ AMAN'}
                      </strong>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Group 3: 20% savings representation block */}
          <div className="space-y-3.5 pt-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#E8DEC8] pb-2 gap-2">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold px-2 py-0.5 bg-blue-50 border border-blue-200 text-blue-650 rounded uppercase">
                  20% Alokasi
                </span>
                <h4 className="font-serif text-[#1F2A1F] text-sm font-bold">Celengan Dingin & Investasi (Savings)</h4>
              </div>
              <span className="text-xs font-mono text-[#6B675E] uppercase tracking-wide">Diprioritaskan Awal</span>
            </div>

            <div className="bg-white border border-[#E8DEC8] rounded-3xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex gap-3.5 items-start">
                <PiggyBank className="w-5 h-5 text-[#2F6B3F] mt-0.5 flex-none" />
                <div>
                  <h5 className="font-serif text-sm font-bold text-[#1F2A1F]">Amankan Hasil Tabungan di Awal Bulan</h5>
                  <p className="text-[11.5px] text-[#6B675E] mt-1 leading-relaxed">
                    Sistem Kosanku memandu Anda menyisihkan sisa uang gajian bersih ke dalam dompet tabungan impian agar aman dari pengeluaran impulsif tak terduga.
                  </p>
                </div>
              </div>

              <div className="bg-[#FAF7EF] border border-[#E8DEC8] p-3.5 rounded-xl flex-none text-left sm:text-right font-mono text-xs w-full sm:w-auto">
                <span className="text-[#6B675E] text-[10px] block font-bold">Total Tabungan Terkumpul</span>
                <strong className="text-[#2F6B3F] text-sm font-bold">Rp{totalSavingsAktual.toLocaleString('id-ID')}</strong>
              </div>
            </div>
          </div>

        </div>

        {/* Right Side: Kaidah educational budgeting rule - 4 columns */}
        <div className="lg:col-span-4" id="budget-rules-sidebar">
          <div className="bg-[#FFFDF7] border border-[#E8DEC8] rounded-3xl p-5 shadow-sm space-y-4">
            <div>
              <h3 className="font-serif text-md font-bold text-[#1F2A1F] tracking-tight">Pedoman Alokasi 50/30/20</h3>
              <p className="text-[10px] text-[#2F6B3F] font-bold mt-0.5 tracking-wider">TEORI FINANSIAL COZY</p>
            </div>

            <div className="space-y-3.5 text-xs text-[#6B675E] leading-relaxed">
              <p>
                Sistem pembukuan AturAja membagi pos uang jajan saku Anda memakai porsi ideal berikut agar keuangan tetap sehat tanpa harus mengorbankan nutrisi harian:
              </p>

              <div className="p-3 bg-white border border-[#E8DEC8] rounded-2xl flex items-start gap-2.5">
                <span className="text-[#2F6B3F] font-serif font-bold text-sm bg-[#E7F3E8] px-2.5 py-1 rounded-lg">50%</span>
                <div>
                  <strong className="text-[#1F2A1F] block font-bold">Keleluasaan Pokok (Needs)</strong>
                  <p className="text-[11px] text-[#6B675E] mt-1">Uang kosan harian, isi bensin, token listrik, makan primer di warung tegal, dan bumbu bumbu dasar masak.</p>
                </div>
              </div>

              <div className="p-3 bg-white border border-[#E8DEC8] rounded-2xl flex items-start gap-2.5">
                <span className="text-orange-600 font-serif font-bold text-sm bg-orange-55 px-2.5 py-1 rounded-lg">30%</span>
                <div>
                  <strong className="text-[#1F2A1F] block font-bold">Keinginan Hiburan (Wants)</strong>
                  <p className="text-[11px] text-[#6B675E] mt-1">Jajan kopi susu kekinian, nobar akhir pekan, biaya asimilasi wishlist sekunder, dan paket internet premium.</p>
                </div>
              </div>

              <div className="p-3 bg-white border border-[#E8DEC8] rounded-2xl flex items-start gap-2.5">
                <span className="text-blue-600 font-serif font-bold text-sm bg-blue-50 px-2.5 py-1 rounded-lg">20%</span>
                <div>
                  <strong className="text-[#1F2A1F] block font-bold">Simpanan Masa Depan (Savings)</strong>
                  <p className="text-[11px] text-[#6B675E] mt-1">Dipakai murni ditaruh ke celengan darurat dingin untuk kebutuhan mendadak semester depan atau pulang kampung.</p>
                </div>
              </div>

              <div className="p-3 bg-[#FAF7EF] border border-[#E8DEC8] rounded-2xl text-[11px] text-[#6B675E] space-y-1.5">
                <strong className="block text-[#1F2A1F] font-serif font-bold">💡 Tips Menjaga Limit:</strong>
                <p className="leading-relaxed">
                  Gunakan tombol pensil kecil pada setiap kartu sebelah kiri untuk menyesuaikan pagu limit pengeluaran sesuai kemampuan pemasukan jajan bulanan Anda saat ini.
                </p>
              </div>
            </div>
          </div>
        </div>

      </div>

    </div>
  );
}

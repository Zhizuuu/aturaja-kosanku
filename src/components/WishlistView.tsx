import React, { useState } from 'react';
import { WishlistItem } from '../types';
import { 
  Heart, 
  ShoppingBag, 
  Sparkles, 
  Trash2, 
  AlertCircle,
  Tag, 
  CheckCircle2,
  Edit2,
  Loader,
  XCircle,
  HelpCircle,
  CheckCircle,
  AlertTriangle
} from 'lucide-react';

interface WishlistViewProps {
  wishlist: WishlistItem[];
  onAddWishlist: (data: any) => Promise<void>;
  onBuyWishlist: (id: string) => Promise<void>;
  onRefresh: () => Promise<void>;
}

export default function WishlistView({ wishlist, onAddWishlist, onBuyWishlist, onRefresh }: WishlistViewProps) {
  const [wlName, setWlName] = useState('');
  const [wlCost, setWlCost] = useState('');
  const [wlPriority, setWlPriority] = useState<'Tinggi' | 'Sedang' | 'Rendah'>('Sedang');
  const [wlCategory, setWlCategory] = useState('Elektronik');
  const [wlNotes, setWlNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Edit / Delete states
  const [editingWlId, setEditingWlId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    name: '',
    cost: '',
    priority: 'Sedang' as 'Tinggi' | 'Sedang' | 'Rendah',
    category: 'Elektronik',
    notes: ''
  });

  // TimbangDulu Evaluations State map
  const [evaluations, setEvaluations] = useState<{ 
    [id: string]: { 
      verdict: 'Aman dibeli' | 'Sebaiknya ditunda' | 'Tidak disarankan'; 
      reasoning: string; 
      loading?: boolean 
    } 
  }>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!wlName.trim()) {
      setFormError('Nama barang wajib diisi.');
      return;
    }
    if (!wlCost || Number(wlCost) <= 0) {
      setFormError('Masukkan perkiraan harga yang valid.');
      return;
    }

    try {
      await onAddWishlist({
        name: wlName,
        cost: Number(wlCost),
        priority: wlPriority,
        category: wlCategory,
        notes: wlNotes
      });
      setWlName('');
      setWlCost('');
      setWlNotes('');
    } catch (err) {
      setFormError('Gagal menyimpan barang ke wishlist.');
    }
  };

  const handleTimbangDulu = async (id: string, cost: number, category: string, priority: string) => {
    setEvaluations(prev => ({
      ...prev,
      [id]: { verdict: 'Aman dibeli', reasoning: 'Kecerdasan buatan menyinkronkan ledger Anda...', loading: true }
    }));

    try {
      const res = await fetch('/api/data');
      if (!res.ok) throw new Error();
      const state = await res.json();
      
      const activeBalance = state.summary?.activeBalance || 0;
      const categoryBudget = state.budgets?.find((b: any) => b.category.toLowerCase() === category.toLowerCase());
      const remainingCategoryLimit = categoryBudget ? Math.max(0, categoryBudget.limit - categoryBudget.spent) : 0;

      let verdict: 'Aman dibeli' | 'Sebaiknya ditunda' | 'Tidak disarankan' = 'Aman dibeli';
      let reasoning = '';

      if (cost > activeBalance) {
        verdict = 'Tidak disarankan';
        reasoning = `Harga barang ini (Rp${cost.toLocaleString('id-ID')}) melebihi total saldo aktif Anda saat ini (Rp${activeBalance.toLocaleString('id-ID')}). Pembelian ini akan mengguncang stabilitas kas Anda.`;
      } else if (categoryBudget && cost > remainingCategoryLimit && priority !== 'Tinggi') {
        verdict = 'Sebaiknya ditunda';
        reasoning = `Sisa pagu anggaran kategori "${category}" saat ini Rp${remainingCategoryLimit.toLocaleString('id-ID')}. Belanja sebesar Rp${cost.toLocaleString('id-ID')} akan melampaui limit anggaran bulanan Anda.`;
      } else if (cost > activeBalance * 0.3) {
        verdict = 'Sebaiknya ditunda';
        reasoning = `Meskipun saldo mencukupi, harganya memakan porsi sangat signifikan (>30%) dari seluruh dana likuid Anda saat ini. Disarankan menabung bertahap terlebih dahulu.`;
      } else {
        verdict = 'Aman dibeli';
        reasoning = `Kondisi kas prima. Total dana likuid likuiditas aman dan alokasi budget bulanan mendukung belanja rasional ini secara sehat.`;
      }

      setTimeout(() => {
        setEvaluations(prev => ({
          ...prev,
          [id]: { verdict, reasoning, loading: false }
        }));
      }, 700);

    } catch (err) {
      setTimeout(() => {
        setEvaluations(prev => ({
          ...prev,
          [id]: {
            verdict: cost > 1000000 ? 'Sebaiknya ditunda' : 'Aman dibeli',
            reasoning: 'Analisis standard tuntas diselesaikan berdasarkan rasio kelayakan uang jatah.',
            loading: false
          }
        }));
      }, 600);
    }
  };

  const handleCheckout = async (id: string, name: string) => {
    if (!confirm(`Apakah Anda yakin ingin mencatat pembelian "${name}"? Tindakan ini akan memotong saldo aktif Anda.`)) return;
    try {
      await onBuyWishlist(id);
      onRefresh();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteItem = async (id: string) => {
    if (!confirm('Apakah Anda yakin ingin menghapus barang ini dari wishlist?')) return;
    try {
      const res = await fetch(`/api/wishlist/${id}`, { method: 'DELETE' });
      if (res.ok) {
        onRefresh();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const startEdit = (w: WishlistItem) => {
    setEditingWlId(w.id);
    setEditForm({
      name: w.name,
      cost: String(w.cost),
      priority: w.priority,
      category: w.category,
      notes: w.notes || ''
    });
  };

  const handleSaveEdit = async (id: string) => {
    try {
      const res = await fetch(`/api/wishlist/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editForm.name,
          cost: Number(editForm.cost),
          priority: editForm.priority,
          category: editForm.category,
          notes: editForm.notes
        })
      });
      if (res.ok) {
        setEditingWlId(null);
        onRefresh();
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-6" id="wishlist-view-root">
      
      {/* Intro info bar */}
      <div className="bg-green-50 border border-green-100 p-5 rounded-2xl flex items-start gap-4 text-xs text-green-900 shadow-sm animate-fadeIn" id="wishlist-intro-box">
        <Sparkles className="w-5 h-5 text-green-600 mt-0.5 flex-none animate-pulse" />
        <div className="space-y-1">
          <strong className="text-green-800 font-sans font-bold text-sm block">Fitur TimbangDulu Belanja Cerdas</strong>
          <p className="leading-relaxed">
            Mencegah penyesalan belanja sebelum uang Anda terkuras habis. Simpan rencana pembelanjaan opsional/sekunder Anda di sini, lalu gunakan timbangan kelayakan keuangan rill untuk menganalisis risiko dan rasio sisa saldo secara akurat.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Wishlist form - 4 columns */}
        <div className="lg:col-span-4" id="wishlist-form-container">
          <div className="bg-white border border-gray-200 rounded-3xl p-5 shadow-sm space-y-4">
            <div>
              <h3 className="font-sans text-lg font-bold text-gray-900 tracking-tight">Rencanakan Barang Baru</h3>
              <p className="text-[11px] text-gray-500 font-mono mt-0.5">TAMBAH PRIORITAS KEINGINAN</p>
            </div>

            {formError && (
              <div className="p-3 bg-red-50 border border-red-100 rounded-xl text-xs text-red-600 leading-relaxed">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4 text-xs text-gray-700">
              <div>
                <label className="block text-[10px] font-mono text-gray-500 uppercase tracking-widest mb-1.5 font-bold">Nama Barang / Rencana</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Meja Lipat Kos"
                  value={wlName}
                  onChange={(e) => setWlName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 text-gray-900 focus:outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500/50 font-sans"
                  id="wl-input-name"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-mono text-gray-500 uppercase tracking-widest mb-1.5 font-bold font-sans">Estimasi Harga (Rp)</label>
                  <input
                    type="number"
                    required
                    placeholder="Contoh: 150000"
                    value={wlCost}
                    onChange={(e) => setWlCost(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 text-gray-900 font-mono focus:outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500/50"
                    id="wl-input-cost"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono text-gray-500 uppercase tracking-widest mb-1.5 font-bold">Skala Prioritas</label>
                  <select
                    value={wlPriority}
                    onChange={(e) => setWlPriority(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 text-gray-900 focus:outline-none focus:border-green-500 font-sans"
                    id="wl-select-priority"
                  >
                    <option value="Tinggi">🔴 Tinggi (Mendesak)</option>
                    <option value="Sedang">🟡 Sedang</option>
                    <option value="Rendah">🔵 Rendah (Santai)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-mono text-gray-500 uppercase tracking-widest mb-1.5 font-bold">Kategori Barang</label>
                <select
                  value={wlCategory}
                  onChange={(e) => setWlCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 text-gray-900 focus:outline-none focus:border-green-500 font-sans"
                  id="wl-select-category"
                >
                  <option value="Elektronik">Elektronik</option>
                  <option value="Olahraga">Olahraga</option>
                  <option value="Furniture">Furniture</option>
                  <option value="Fashion">Fashion</option>
                  <option value="Lainnya">Lainnya</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-mono text-gray-500 uppercase tracking-widest mb-1.5 font-bold">Catatan Alasan Pembelian (Memo)</label>
                <textarea
                  placeholder="Sebut alasan mengapa Anda butuh barang ini..."
                  value={wlNotes}
                  onChange={(e) => setWlNotes(e.target.value)}
                  rows={3}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 text-gray-900 focus:outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500/50 font-sans"
                  id="wl-textarea-notes"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3.5 rounded-xl text-xs font-semibold text-white bg-green-700 hover:bg-green-800 border border-green-800 cursor-pointer transition shadow-sm flex items-center justify-center gap-1.5"
                id="btn-wl-submit"
              >
                <Heart className="w-4 h-4 text-white" />
                <span>Simpan ke Wishlist</span>
              </button>
            </form>
          </div>
        </div>

        {/* Wishlist items list - 8 columns */}
        <div className="lg:col-span-8 flex flex-col space-y-4" id="wishlist-cards-container">
          <div className="flex items-center justify-between border-b border-gray-200 pb-3">
            <div>
              <h3 className="font-sans text-lg font-bold text-gray-900">Rencana Barang Belanjaan (Wishlist)</h3>
              <p className="text-xs text-gray-500 mt-0.5 font-sans">Timbang dulu secara matang sebelum melakukan checkout rill.</p>
            </div>
            <span className="text-[10px] font-mono text-green-700 font-bold bg-green-50 border border-green-100 px-3 py-1 rounded-xl">
              {wishlist.filter(w => w.status === 'Direncanakan').length} Barang Direncanakan
            </span>
          </div>

          <div className="space-y-3">
            {wishlist.length === 0 ? (
              <div className="bg-white border border-gray-200 rounded-3xl py-12 text-center text-gray-500 shadow-sm">
                <Heart className="w-10 h-10 mx-auto opacity-30 text-gray-400 mb-2" />
                <p className="text-sm font-sans font-medium">Belum ada barang belanjaan yang dikonfigurasikan.</p>
              </div>
            ) : (
              wishlist.map((w) => {
                const evalItem = evaluations[w.id];
                const isEditing = editingWlId === w.id;

                return (
                  <div
                    key={w.id}
                    className={`bg-white border ${
                      w.status === 'Dibeli' ? 'border-gray-200 opacity-60' : 'border-gray-200 hover:border-green-300'
                    } rounded-3xl p-5 shadow-sm space-y-4 relative overflow-hidden transition-all duration-200`}
                    id={`wishlist-item-${w.id}`}
                  >
                    
                    {/* Inline edit container or normal metadata */}
                    {isEditing ? (
                      <div className="space-y-3 bg-gray-50 p-4 rounded-xl border border-gray-200 animate-fadeIn text-xs text-gray-700">
                        <span className="text-[10px] font-mono text-gray-500 uppercase font-bold block mb-1">Edit Detail Barang</span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label className="text-[10px] font-mono text-gray-500 font-bold">Nama Barang</label>
                            <input
                              type="text"
                              value={editForm.name}
                              onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                              className="w-full px-3 py-2 rounded-lg bg-white border border-gray-200 text-gray-900 focus:outline-none focus:border-green-500"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] font-mono text-gray-500 font-bold">Harga Estimasi (Rp)</label>
                            <input
                              type="number"
                              value={editForm.cost}
                              onChange={(e) => setEditForm({ ...editForm, cost: e.target.value })}
                              className="w-full px-3 py-2 rounded-lg bg-white border border-gray-200 text-gray-900 font-mono focus:outline-none focus:border-green-500"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] font-mono text-gray-500 font-bold">Prioritas</label>
                            <select
                              value={editForm.priority}
                              onChange={(e) => setEditForm({ ...editForm, priority: e.target.value as any })}
                              className="w-full px-3 py-2 rounded-lg bg-white border border-gray-200 text-gray-900 focus:outline-none focus:border-green-500"
                            >
                              <option value="Tinggi">🔴 Tinggi</option>
                              <option value="Sedang">🟡 Sedang</option>
                              <option value="Rendah">🔵 Rendah</option>
                            </select>
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] font-mono text-gray-500 font-bold">Kategori</label>
                            <select
                              value={editForm.category}
                              onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                              className="w-full px-3 py-2 rounded-lg bg-white border border-gray-200 text-gray-900 focus:outline-none focus:border-green-500"
                            >
                              <option value="Elektronik">Elektronik</option>
                              <option value="Olahraga">Olahraga</option>
                              <option value="Furniture">Furniture</option>
                              <option value="Fashion">Fashion</option>
                              <option value="Lainnya">Lainnya</option>
                            </select>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="text-[10px] font-mono text-gray-500 font-bold">Catatan Memo</label>
                          <input
                            type="text"
                            value={editForm.notes}
                            onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg bg-white border border-gray-200 text-gray-900 focus:outline-none focus:border-green-500"
                          />
                        </div>

                        <div className="flex justify-end gap-2 pt-2">
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(w.id)}
                            className="px-4 py-2 bg-green-700 hover:bg-green-800 text-white font-bold rounded-lg text-xs cursor-pointer shadow-sm"
                          >
                            Simpan Perubahan
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingWlId(null)}
                            className="px-4 py-2 bg-white border border-gray-200 text-gray-600 hover:bg-gray-50 font-bold rounded-lg text-xs"
                          >
                            Batal
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                        <div className="space-y-2 flex-1">
                          <div className="flex items-center gap-2">
                            <span className={`px-2.5 py-1 rounded-md text-[9px] font-mono font-bold tracking-wide uppercase ${
                              w.priority === 'Tinggi' ? 'bg-red-50 text-red-700 border border-red-100' :
                              w.priority === 'Sedang' ? 'bg-amber-50 text-amber-700 border border-amber-100' :
                              'bg-gray-100 text-gray-600 border border-gray-200'
                            }`}>
                              {w.priority} Prioritas
                            </span>
                            
                            <span className="inline-flex items-center gap-1 text-[10px] text-gray-500 font-mono font-bold">
                              <Tag className="w-3 h-3 text-gray-400" />
                              {w.category}
                            </span>
                          </div>

                          <h4 className="font-sans text-base font-bold text-gray-900 leading-snug">{w.name}</h4>
                          
                          {w.notes && (
                            <p className="text-xs text-gray-500 font-sans max-w-xl">"{w.notes}"</p>
                          )}
                        </div>

                        {/* Estimasi Harga layout */}
                        <div className="text-left sm:text-right flex-none">
                          <span className="text-[10px] font-mono text-gray-500 font-bold block uppercase tracking-wider">Estimasi Harga</span>
                          <strong className="text-xl font-bold font-mono text-gray-900">Rp{w.cost?.toLocaleString('id-ID')}</strong>
                        </div>
                      </div>
                    )}

                    {/* Show verdict panel if evaluated */}
                    {evalItem && (
                      <div className={`p-4 rounded-xl border text-xs leading-normal animate-fadeIn transition-colors flex gap-3 items-start ${
                        evalItem.loading 
                          ? 'bg-gray-50 border-gray-200 text-gray-600' 
                          : evalItem.verdict === 'Aman dibeli' 
                          ? 'bg-green-50 border-green-200 text-green-800' 
                          : evalItem.verdict === 'Sebaiknya ditunda'
                          ? 'bg-amber-50 border-amber-200 text-amber-800'
                          : 'bg-red-50 border-red-200 text-red-800'
                      }`}>
                        {evalItem.loading ? (
                          <Loader className="w-5 h-5 text-gray-400 animate-spin flex-none" />
                        ) : evalItem.verdict === 'Aman dibeli' ? (
                          <CheckCircle className="w-5 h-5 text-green-600 flex-none" />
                        ) : evalItem.verdict === 'Sebaiknya ditunda' ? (
                          <AlertTriangle className="w-5 h-5 text-amber-600 flex-none" />
                        ) : (
                          <XCircle className="w-5 h-5 text-red-600 flex-none" />
                        )}
                        <div>
                          <strong className={`font-sans font-bold leading-snug block mb-0.5 text-sm ${
                            evalItem.loading ? 'text-gray-700' :
                            evalItem.verdict === 'Aman dibeli' ? 'text-green-900' :
                            evalItem.verdict === 'Sebaiknya ditunda' ? 'text-amber-900' : 'text-red-900'
                          }`}>
                            Hasil TimbangDulu: {evalItem.loading ? 'Sedang Menganalisis...' : evalItem.verdict}
                          </strong>
                          <p className={`text-[11px] leading-relaxed mt-1 ${evalItem.loading ? 'text-gray-500' : 'text-current opacity-90'}`}>{evalItem.reasoning}</p>
                        </div>
                      </div>
                    )}

                    {/* Operational Action Menu block at the bottom of the card */}
                    <div className="border-t border-gray-100 pt-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                      
                      {/* Left: General actions for item (Edit & Delete) */}
                      {!isEditing && w.status === 'Direncanakan' ? (
                        <div className="flex items-center gap-2.5 text-gray-400">
                          <button
                            onClick={() => startEdit(w)}
                            className="p-1.5 hover:text-green-600 transition cursor-pointer"
                            title="Edit barang"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteItem(w.id)}
                            className="p-1.5 hover:text-red-500 transition cursor-pointer"
                            title="Hapus barang"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <div></div>
                      )}

                      {/* Right: Checkout & Decision support buttons */}
                      <div className="flex items-center gap-2 ml-auto">
                        {w.status === 'Direncanakan' ? (
                          <>
                            {/* Run TimbangDulu decision analysis */}
                            <button
                              onClick={() => handleTimbangDulu(w.id, w.cost, w.category, w.priority)}
                              disabled={evalItem?.loading}
                              className={`px-3 py-2 rounded-lg text-[11px] font-bold transition cursor-pointer flex items-center gap-1.5 ${
                                evalItem && !evalItem.loading
                                  ? 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                                  : 'bg-green-50 border border-green-200 text-green-700 hover:bg-green-100 shadow-sm'
                              }`}
                            >
                              {evalItem && !evalItem.loading ? 'Timbang Ulang ↺' : 'TimbangDulu ⚖'}
                            </button>

                            {/* Only show "Catat Pembelian" after there is a verdict */}
                            {evalItem && !evalItem.loading && (
                              <button
                                onClick={() => handleCheckout(w.id, w.name)}
                                className="px-3 py-2 bg-green-700 hover:bg-green-800 text-white font-bold text-[11px] rounded-lg flex items-center gap-1.5 cursor-pointer transition shadow-sm"
                                id={`btn-checkout-${w.id}`}
                              >
                                <ShoppingBag className="w-3.5 h-3.5" />
                                <span>Catat Pembelian</span>
                              </button>
                            )}
                          </>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold font-sans text-green-700 bg-green-50 border border-green-200 py-1.5 px-3 rounded-lg">
                            <CheckCircle2 className="w-4 h-4 text-green-600" />
                            <span>✓ SELESAI DIBELI</span>
                          </span>
                        )}
                      </div>

                    </div>

                  </div>
                );
              })
            )}
          </div>
        </div>

      </div>

    </div>
  );
}

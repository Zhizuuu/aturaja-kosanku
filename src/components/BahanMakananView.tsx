import React, { useState } from 'react';
import { BahanMakanan } from '../types';
import {
  AlertCircle,
  Calendar,
  Plus,
  Search,
  Trash2,
  Edit2,
  ShoppingBag,
  X,
  CookingPot,
  Layers,
  ShieldAlert,
  Sparkles,
  Inbox
} from 'lucide-react';

interface Props {
  bahanMakanan: BahanMakanan[];
  onRefresh: () => Promise<void>;
  showToast: (msg: string) => void;
  onNavigateToRecipes?: () => void;
}

export default function BahanMakananView({ bahanMakanan, onRefresh, showToast, onNavigateToRecipes }: Props) {
  const [search, setSearch] = useState('');
  const [selectedStorage, setSelectedStorage] = useState('Semua');
  const [selectedStatus, setSelectedStatus] = useState('Semua');
  const [selectedCategory, setSelectedCategory] = useState('Semua');

  // Form states
  const [showAddForm, setShowAddForm] = useState(false);
  const [isEditing, setIsEditing] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    category: 'Protein',
    quantity: 1,
    unit: 'pcs',
    storageType: 'Kulkas',
    dateAdded: new Date().toISOString().split('T')[0],
    expiryDate: '',
    expirySource: 'Otomatis' as const,
    notes: '',
  });

  const categories = ['Semua', 'Karbohidrat', 'Protein', 'Sayur', 'Buah', 'Bumbu', 'Makanan Instan', 'Minuman', 'Frozen', 'Lainnya'];
  const storageTypes = ['Semua', 'Suhu Ruang', 'Kulkas', 'Freezer', 'Lemari/Rak'];
  const units = ['pcs', 'gram', 'kg', 'butir', 'bungkus', 'ikat', 'liter', 'ml', 'siung'];

  const filteredIngredients = bahanMakanan.filter((bm) => {
    const matchSearch =
      bm.name.toLowerCase().includes(search.toLowerCase()) ||
      bm.notes.toLowerCase().includes(search.toLowerCase());
    const matchStorage = selectedStorage === 'Semua' || bm.storageType === selectedStorage;
    const matchStatus = selectedStatus === 'Semua' || bm.status === selectedStatus;
    const matchCat = selectedCategory === 'Semua' || bm.category === selectedCategory;
    return matchSearch && matchStorage && matchStatus && matchCat;
  });

  // Calculate statistics
  const totalBahanCount = bahanMakanan.filter((bm) => bm.quantity > 0).length;
  const expiredCount = bahanMakanan.filter((bm) => bm.status === 'Kedaluwarsa' && bm.quantity > 0).length;
  const urgentCount = bahanMakanan.filter((bm) => bm.status === 'Segera Dipakai' && bm.quantity > 0).length;
  const lowStockCount = bahanMakanan.filter((bm) => bm.status === 'Hampir Habis' && bm.quantity > 0).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name) {
      showToast('Nama bahan makanan wajib diisi!');
      return;
    }

    try {
      const url = isEditing
        ? `/api/user/anak-kos-1/ingredients/${isEditing}`
        : '/api/user/anak-kos-1/ingredients';
      const method = isEditing ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (!res.ok) throw new Error('API request failed');
      const data = await res.json();
      if (data.success) {
        showToast(
          isEditing
            ? 'Bahan makanan berhasil diperbarui!'
            : 'Bahan makanan baru berhasil disimpan!'
        );
        setShowAddForm(false);
        setIsEditing(null);
        setFormData({
          name: '',
          category: 'Protein',
          quantity: 1,
          unit: 'pcs',
          storageType: 'Kulkas',
          dateAdded: new Date().toISOString().split('T')[0],
          expiryDate: '',
          expirySource: 'Otomatis',
          notes: '',
        });
        await onRefresh();
      }
    } catch (err) {
      console.error(err);
      showToast('Gagal memproses data bahan makanan.');
    }
  };

  const handleEdit = (bm: BahanMakanan) => {
    setIsEditing(bm.id);
    setFormData({
      name: bm.name,
      category: bm.category,
      quantity: bm.quantity,
      unit: bm.unit,
      storageType: bm.storageType,
      dateAdded: bm.dateAdded,
      expiryDate: bm.expiryDate,
      expirySource: bm.expirySource as any,
      notes: bm.notes,
    });
    setShowAddForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Hapus "${name}" dari persediaan dapur Kosanku?`)) return;

    try {
      const res = await fetch(`/api/user/anak-kos-1/ingredients/${id}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('API delete failed');
      const data = await res.json();
      if (data.success) {
        showToast(`"${name}" telah dihapus.`);
        await onRefresh();
      }
    } catch (err) {
      console.error(err);
      showToast('Gagal menghapus bahan makanan.');
    }
  };

  const handleQuickDeplete = async (bm: BahanMakanan) => {
    try {
      const res = await fetch(`/api/user/anak-kos-1/ingredients/${bm.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quantity: 0 }),
      });
      if (res.ok) {
        showToast(`Stok "${bm.name}" telah ditandai habis.`);
        await onRefresh();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const getStatusBadgeStyles = (status: string) => {
    switch (status) {
      case 'Aman':
        return 'bg-[#E7F3E8] text-[#2F6B3F] border border-[#2F6B3F]/20';
      case 'Segera Dipakai':
        return 'bg-orange-50 text-orange-700 border border-orange-200 font-bold';
      case 'Kedaluwarsa':
        return 'bg-red-50 text-red-700 border border-red-200 font-bold';
      case 'Hampir Habis':
        return 'bg-[#FCF8E3] text-[#D97706] border border-amber-200';
      case 'Habis':
        return 'bg-stone-100 text-[#6B675E] border border-stone-200';
      default:
        return 'bg-stone-50 text-[#6B675E] border border-stone-200';
    }
  };

  // Safe Expiry list filter for prioritize usage
  const expiringSoonList = bahanMakanan.filter(
    (b) => b.quantity > 0 && b.status === 'Segera Dipakai'
  );

  return (
    <div className="space-y-6" id="bahan-makanan-view-container">
      
      {/* 1. STATS OVERVIEW CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Total Active Items */}
        <div className="bg-white border border-[#E8DEC8] p-4 rounded-2xl flex items-center gap-3.5 shadow-xs">
          <div className="w-10 h-10 bg-[#E7F3E8] rounded-xl flex items-center justify-center text-[#2F6B3F] flex-none">
            <ShoppingBag className="w-5 h-5 text-[#2F6B3F]" />
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-[#6B675E] tracking-wider block">Ada Stok Kos</span>
            <span className="text-md md:text-lg font-serif font-bold text-[#1F2A1F] leading-tight">
              {totalBahanCount} Jenis
            </span>
          </div>
        </div>

        {/* Expired alert */}
        <div className="bg-white border border-[#E8DEC8] p-4 rounded-2xl flex items-center gap-3.5 shadow-xs">
          <div className="w-10 h-10 bg-red-50 rounded-xl flex items-center justify-center text-red-650 flex-none">
            <AlertCircle className="w-5 h-5 text-red-500" />
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-[#6B675E] tracking-wider block">Kedaluwarsa</span>
            <span className={`text-md md:text-lg font-serif font-bold leading-tight ${expiredCount > 0 ? 'text-red-650' : 'text-[#1F2A1F]'}`}>
              {expiredCount} Bahan
            </span>
          </div>
        </div>

        {/* Segera dimasak urgent */}
        <div className="bg-white border border-[#E8DEC8] p-4 rounded-2xl flex items-center gap-3.5 shadow-xs">
          <div className="w-10 h-10 bg-orange-50 rounded-xl flex items-center justify-center text-orange-600 flex-none">
            <CookingPot className="w-5 h-5 text-orange-550" />
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-[#6B675E] tracking-wider block">Segera Masak</span>
            <span className="text-md md:text-lg font-serif font-bold text-orange-600 leading-tight">
              {urgentCount} Bahan
            </span>
          </div>
        </div>

        {/* Almost Empty alerts */}
        <div className="bg-white border border-[#E8DEC8] p-4 rounded-2xl flex items-center gap-3.5 shadow-xs">
          <div className="w-10 h-10 bg-[#FFFDF7] rounded-xl flex items-center justify-center text-amber-500 flex-none border border-[#E8DEC8]">
            <Layers className="w-5 h-5 text-amber-500" />
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-[#6B675E] tracking-wider block">Hampir Habis</span>
            <span className="text-md md:text-lg font-serif font-bold text-[#D97706] leading-tight">
              {lowStockCount} Bahan
            </span>
          </div>
        </div>

      </div>

      {/* 2. COMMAND HEADER PANEL */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-6 rounded-3xl border border-[#E8DEC8] shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 bg-[#E7F3E8] border border-[#2F6B3F]/20 rounded-xl flex items-center justify-center">
            <Sparkles className="w-6 h-6 text-[#2F6B3F]" />
          </div>
          <div>
            <h3 className="font-serif text-lg font-bold text-[#1F2A1F]">Daftar Bahan Makanan Kos</h3>
            <p className="text-xs text-[#6B675E] mt-1">Pantau sisa kesegaran isian kulkas & rak kamar demi merencana menu sehat hemat.</p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto self-stretch md:self-auto">
          {onNavigateToRecipes && urgentCount > 0 && (
            <button
              onClick={onNavigateToRecipes}
              className="flex items-center justify-center gap-2 bg-[#E7F3E8] hover:bg-[#CDE5CE] text-[#2F6B3F] px-4 py-2.5 rounded-xl font-bold text-xs cursor-pointer transition"
            >
              <CookingPot className="w-4 h-4" />
              Pakai {urgentCount} Bahan, Cook Now!
            </button>
          )}

          <button
            onClick={() => {
              if (showAddForm) {
                setShowAddForm(false);
                setIsEditing(null);
              } else {
                setShowAddForm(true);
              }
            }}
            className="flex items-center justify-center gap-2 bg-[#2F6B3F] hover:bg-[#20492B] text-white px-4 py-2.5 rounded-xl font-bold text-xs cursor-pointer transition shadow-xs"
          >
            {showAddForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {showAddForm ? 'Batalkan Form' : 'Catat Stok Bahan'}
          </button>
        </div>
      </div>

      {/* 3. DEDICATED "PAKAI DULU" SECTION FOR EXPIRING INGREDIENTS */}
      {expiringSoonList.length > 0 && (
        <section className="bg-amber-50 border border-amber-200 p-6 rounded-3xl space-y-4" id="pakai-dulu-section">
          <div className="flex justify-between items-center pb-2 border-b border-amber-200/40">
            <div className="flex items-center gap-2 text-amber-900">
              <span className="w-2.5 h-2.5 bg-orange-500 rounded-full inline-block animate-pulse"></span>
              <h4 className="font-serif text-md font-bold text-amber-800">🥬 Prioritas Masak (Pakai Dulu)</h4>
            </div>
            <span className="text-[11px] font-bold text-orange-700 bg-orange-100 px-2 py-0.5 rounded-md">
              Harus Segera Dimasak
            </span>
          </div>

          <p className="text-xs text-amber-900 leading-relaxed">
            Bahan makanan di bawah ini di dapur kos Anda sudah mendekati masa optimalnya. Segera gunakan untuk memasak hari ini agar tidak layu atau terbuang!
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {expiringSoonList.map((item) => (
              <div
                key={item.id}
                className="bg-white border border-amber-200 p-4 rounded-2xl flex flex-col justify-between shadow-xs"
              >
                <div>
                  <strong className="text-sm font-bold text-[#1F2A1F] block">{item.name}</strong>
                  <span className="text-xs text-[#6B675E] block mt-1">
                    Stok: {item.quantity} {item.unit} ({item.storageType})
                  </span>
                </div>
                
                <div className="mt-4 flex justify-between items-center pt-2 border-t border-amber-50">
                  <span className="text-[10px] text-orange-600 font-bold bg-orange-50 px-2 py-0.5 rounded">
                    Sisa waktu tipis
                  </span>

                  {onNavigateToRecipes && (
                    <button
                      onClick={onNavigateToRecipes}
                      className="text-xs text-[#2F6B3F] hover:underline font-bold"
                    >
                      Masak ini
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4. FORM WRAPPER FOR INGREDIENTS ADD / EDIT */}
      {showAddForm && (
        <form onSubmit={handleSubmit} className="bg-white border border-[#E8DEC8] p-6 rounded-3xl space-y-5 animate-slideDown shadow-sm" id="ingredient-form">
          <h4 className="font-serif text-md font-bold text-[#1F2A1F] uppercase tracking-wider pb-1 border-b border-[#FAF7EF]">
            {isEditing ? '✏️ Pembetulan Informasi Bahan' : '🥦 Catat Pemasukan Bahan Baru'}
          </h4>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4.5">
            {/* Nama Bahan */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-[#2F6B3F] uppercase block tracking-wider">Nama Bahan Makanan</label>
              <input
                type="text"
                placeholder="Contoh: Wortel, Telur, Sawi Manis, Daun Bawang"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full bg-[#FFFDF7] border border-[#E8DEC8] rounded-xl px-4 py-2.5 text-xs text-[#1F2A1F] focus:outline-none focus:border-[#2F6B3F]"
              />
            </div>

            {/* Kategori */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-[#2F6B3F] uppercase block tracking-wider">Kategori Bahan</label>
              <select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="w-full bg-[#FFFDF7] border border-[#E8DEC8] rounded-xl px-4 py-2.5 text-xs text-[#1F2A1F] focus:outline-none focus:border-[#2F6B3F]"
              >
                {categories.slice(1).map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            {/* Kuantitas */}
            <div className="space-y-1.5 grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[10px] font-bold text-[#2F6B3F] uppercase block tracking-wider">Jumlah</label>
                <input
                  type="number"
                  min="0.1"
                  step="any"
                  value={formData.quantity}
                  onChange={(e) => setFormData({ ...formData, quantity: Number(e.target.value) })}
                  className="w-full bg-[#FFFDF7] border border-[#E8DEC8] rounded-xl px-4 py-2.5 text-xs text-[#1F2A1F] focus:outline-none focus:border-[#2F6B3F]"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-[#2F6B3F] uppercase block tracking-wider">Satuan</label>
                <select
                  value={formData.unit}
                  onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                  className="w-full bg-[#FFFDF7] border border-[#E8DEC8] rounded-xl px-3 py-2.5 text-xs text-[#1F2A1F] focus:outline-none focus:border-[#2F6B3F]"
                >
                  {units.map((unit) => (
                    <option key={unit} value={unit}>{unit}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Tipe Penyimpanan */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-[#2F6B3F] uppercase block tracking-wider">Tipe Lokasi Simpan</label>
              <select
                value={formData.storageType}
                onChange={(e) => setFormData({ ...formData, storageType: e.target.value })}
                className="w-full bg-[#FFFDF7] border border-[#E8DEC8] rounded-xl px-4 py-2.5 text-xs text-[#1F2A1F] focus:outline-none focus:border-[#2F6B3F]"
              >
                {storageTypes.slice(1).map((stor) => (
                  <option key={stor} value={stor}>{stor}</option>
                ))}
              </select>
            </div>

            {/* Input Tanggal Masuk */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-[#2F6B3F] uppercase block tracking-wider">Tanggal Masuk</label>
              <input
                type="date"
                value={formData.dateAdded}
                onChange={(e) => setFormData({ ...formData, dateAdded: e.target.value })}
                className="w-full bg-[#FFFDF7] border border-[#E8DEC8] rounded-xl px-4 py-2.5 text-xs text-[#1F2A1F] focus:outline-none focus:border-[#2F6B3F] font-mono"
              />
            </div>

            {/* Metode Input Expiry */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-[#2F6B3F] uppercase block tracking-wider">Metode Kedaluwarsa</label>
              <select
                value={formData.expirySource}
                onChange={(e) => setFormData({ ...formData, expirySource: e.target.value as any })}
                className="w-full bg-[#FFFDF7] border border-[#E8DEC8] rounded-xl px-4 py-2.5 text-xs text-[#1F2A1F] focus:outline-none focus:border-[#2F6B3F]"
              >
                <option value="Otomatis">💡 Otomatis (Estimasi Cerdas Kosanku)</option>
                <option value="Manual">📆 Manual (Ketik Tanggal Sendiri)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4.5">
            {/* Tanggal Expiry Manual */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-[#2F6B3F] uppercase block tracking-wider">
                Tanggal Kedaluwarsa {formData.expirySource === 'Otomatis' && '(Terestimasi Otomatis)'}
              </label>
              <input
                type="date"
                value={formData.expiryDate}
                disabled={formData.expirySource === 'Otomatis'}
                onChange={(e) => setFormData({ ...formData, expiryDate: e.target.value })}
                className={`w-full border rounded-xl px-4 py-2.5 text-xs text-[#1F2A1F] focus:outline-none focus:border-[#2F6B3F] font-mono ${
                  formData.expirySource === 'Otomatis'
                    ? 'bg-[#FAF7EF] border-[#E8DEC8] text-[#6B675E] cursor-not-allowed'
                    : 'bg-[#FFFDF7] border-[#E8DEC8]'
                }`}
              />
              {formData.expirySource === 'Otomatis' && (
                <p className="text-[11px] text-[#6B675E] leading-relaxed">
                  Asisten akan mengalokasikan masa simpan optimal berdasarkan kategori sayur / protein secara otomatis.
                </p>
              )}
            </div>

            {/* Notes */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-[#2F6B3F] uppercase block tracking-wider">Catatan Khusus (Merek/Tempat)</label>
              <input
                type="text"
                placeholder="Contoh: Sumpit di rak atas, taruh sayur bagian bawah sejuk..."
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                className="w-full bg-[#FFFDF7] border border-[#E8DEC8] rounded-xl px-4 py-3 text-xs text-[#1F2A1F] focus:outline-none focus:border-[#2F6B3F]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-[#FAF7EF] pt-4">
            <button
              type="button"
              onClick={() => {
                setShowAddForm(false);
                setIsEditing(null);
              }}
              className="px-4 py-2 bg-white border border-[#E8DEC8] text-[#6B675E] hover:text-[#1F2A1F] rounded-xl text-xs font-semibold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 bg-[#2F6B3F] hover:bg-[#20492B] text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
            >
              {isEditing ? 'Simpan Koreksi' : 'Tambahkan Ke Persediaan'}
            </button>
          </div>
        </form>
      )}

      {/* 5. SEARCH AND FILTERS GRID */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 bg-white p-4 rounded-2xl border border-[#E8DEC8] shadow-xs">
        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 text-[#6B675E] absolute left-3 w-4.5 h-4.5 top-3" />
          <input
            type="text"
            placeholder="Cari wortel, mie, telur..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[#FAF7EF] border border-[#E8DEC8] rounded-xl pl-10 pr-3 py-2 text-xs text-[#1F2A1F] focus:outline-none focus:border-[#2F6B3F] transition-all"
          />
        </div>

        {/* Category selector */}
        <div>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="w-full bg-[#FAF7EF] border border-[#E8DEC8] rounded-xl px-3 py-2 text-xs text-[#1F2A1F] focus:outline-none focus:border-[#2F6B3F]"
          >
            <option value="Semua">📦 Kategori: Semua</option>
            {categories.slice(1).map((cat) => (
              <option key={cat} value={cat}>📁 {cat}</option>
            ))}
          </select>
        </div>

        {/* Storage Type filter */}
        <div>
          <select
            value={selectedStorage}
            onChange={(e) => setSelectedStorage(e.target.value)}
            className="w-full bg-[#FAF7EF] border border-[#E8DEC8] rounded-xl px-3 py-2 text-xs text-[#1F2A1F] focus:outline-none focus:border-[#2F6B3F]"
          >
            <option value="Semua">❄️ Lokasi: Semua</option>
            {storageTypes.slice(1).map((stor) => (
              <option key={stor} value={stor}>🚪 {stor}</option>
            ))}
          </select>
        </div>

        {/* Status filter */}
        <div>
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="w-full bg-[#FAF7EF] border border-[#E8DEC8] rounded-xl px-3 py-2 text-xs text-[#1F2A1F] focus:outline-none focus:border-[#2F6B3F]"
          >
            <option value="Semua">🟢 Status Kesegaran: Semua</option>
            <option value="Aman">👌 Segar / Aman</option>
            <option value="Segera Dipakai">🟠 Segera Dipakai (Urgent)</option>
            <option value="Kedaluwarsa">🔴 Kedaluwarsa</option>
            <option value="Hampir Habis">🟡 Hampir Habis</option>
            <option value="Habis">❌ Habis</option>
          </select>
        </div>
      </div>

      {/* 6. WARNING NOTIFICATION BANNER IF THERE ARE EXPIRED ITEMS */}
      {expiredCount > 0 && (
        <div className="bg-red-50 border border-red-200 px-5 py-4 rounded-2xl flex items-start gap-3 text-red-700 shadow-xs" id="expiry-warning-banner">
          <ShieldAlert className="w-5 h-5 flex-none mt-0.5 text-red-550 animate-bounce" />
          <div className="text-xs">
            <h5 className="font-bold uppercase tracking-wide text-[10px]">Pemberitahuan Kesehatan Dapur</h5>
            <p className="text-[#6B675E] mt-1">Ada <strong className="text-red-700">{expiredCount} bahan</strong> terdata sudah melewati tanggal kedaluwarsa. Kami sarankan segera mengeluarkan atau menggantinya demi asupan nutrisi yang sehat.</p>
          </div>
        </div>
      )}

      {/* 7. MAIN INGREDIENT LISTING CARDS */}
      {filteredIngredients.length === 0 ? (
        <div className="bg-white border border-[#E8DEC8] p-12 text-center rounded-3xl flex flex-col items-center space-y-4 shadow-xs">
          <Inbox className="w-10 h-10 text-[#6B675E]/30" />
          <div>
            <p className="font-serif font-bold text-[#1F2A1F] text-md">Persediaan tidak ditemukan</p>
            <p className="text-xs text-[#6B675E] mt-1">Kosongkan pencarian atau tekan tombol "Catat Stok Bahan" untuk menambahkan persediaan kos pertamamu.</p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" id="bahan-makanan-grid">
          {filteredIngredients.map((bm) => (
            <div
              key={bm.id}
              className={`bg-white border p-5 rounded-2xl flex flex-col justify-between space-y-4 shadow-xs hover:shadow-xs transition duration-150 ${
                bm.status === 'Kedaluwarsa'
                  ? 'border-red-200 bg-red-50/20'
                  : bm.status === 'Segera Dipakai'
                  ? 'border-orange-200'
                  : 'border-[#E8DEC8]'
              }`}
            >
              {/* Card top details */}
              <div className="space-y-2.5">
                <div className="flex justify-between items-start gap-4">
                  <span className="text-[9px] font-bold text-[#2F6B3F] bg-[#E7F3E8] border border-[#2F6B3F]/10 px-2 py-0.5 rounded-lg uppercase">
                    {bm.category}
                  </span>

                  <div className="flex items-center gap-1">
                    {bm.source === 'telegram' && (
                      <span className="text-[8px] font-bold text-sky-700 bg-sky-50 border border-sky-200 px-1.5 py-0.5 rounded uppercase">
                        Telegram
                      </span>
                    )}
                    <span className={`text-[9px] font-bold px-2 py-0.5 rounded ${getStatusBadgeStyles(bm.status)}`}>
                      {bm.status === 'Kedaluwarsa' ? 'Kedaluwarsa ❌' : bm.status === 'Segera Dipakai' ? 'Cepat Masak ⏳' : bm.status}
                    </span>
                  </div>
                </div>

                <h4 className={`font-serif text-sm font-bold text-[#1F2A1F] tracking-wide truncate ${bm.status === 'Kedaluwarsa' ? 'line-through text-[#6B675E]' : ''}`}>
                  {bm.name}
                </h4>

                {bm.notes && (
                  <p className="text-[11.5px] text-[#6B675E] font-sans italic line-clamp-1">
                    “{bm.notes}”
                  </p>
                )}
              </div>

              {/* Data specifications and Action buttons */}
              <div className="space-y-3 pt-3 border-t border-[#FAF7EF]">
                <div className="grid grid-cols-3 gap-2.5 text-[10px] text-[#6B675E]">
                  <div className="space-y-0.5">
                    <span className="text-[#6B675E] text-[8px] block uppercase font-bold">Stok Sisa</span>
                    <span className={`font-bold text-xs ${bm.quantity <= 0 ? 'text-[#6B675E]' : bm.quantity <= 1 ? 'text-[#D97706]' : 'text-[#1F2A1F]'}`}>
                      {bm.quantity} {bm.unit}
                    </span>
                  </div>

                  <div className="space-y-0.5">
                    <span className="text-[#6B675E] text-[8px] block uppercase font-bold">Lokasi</span>
                    <span className="text-[#1F2A1F] font-semibold">{bm.storageType}</span>
                  </div>

                  <div className="space-y-0.5 text-right">
                    <span className="text-[#6B675E] text-[8px] block uppercase font-bold">Deteksi</span>
                    <span className="text-[#2F6B3F] font-bold">{bm.expirySource}</span>
                  </div>
                </div>

                {/* Expiry date action bar */}
                <div className="flex justify-between items-center text-xs pt-1.5">
                  <span className={`flex items-center gap-1 font-semibold text-[11px] ${
                    bm.status === 'Kedaluwarsa' ? 'text-red-650' : bm.status === 'Segera Dipakai' ? 'text-orange-600' : 'text-[#6B675E]'
                  }`}>
                    <Calendar className="w-3.5 h-3.5 text-[#2F6B3F]" />
                    Exp: {bm.expiryDate}
                  </span>

                  <div className="flex items-center gap-1.5">
                    {bm.quantity > 0 && (
                      <button
                        onClick={() => handleQuickDeplete(bm)}
                        className="px-2.5 py-1 text-[10px] font-bold text-[#6B675E] hover:text-[#1F2A1F] bg-white border border-[#E8DEC8] hover:bg-[#FAF7EF] rounded-lg transition"
                        title="Tandai bahan habis dipakai"
                      >
                        Habiskan!
                      </button>
                    )}
                    <button
                      onClick={() => handleEdit(bm)}
                      className="p-1.5 rounded-lg text-[#2F6B3F] border border-[#E8DEC8] hover:bg-[#E7F3E8] transition"
                      title="Koreksi"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(bm.id, bm.name)}
                      className="p-1.5 rounded-lg text-red-550 border border-[#E8DEC8] hover:bg-red-50 transition"
                      title="Hapus"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

            </div>
          ))}
        </div>
      )}

    </div>
  );
}

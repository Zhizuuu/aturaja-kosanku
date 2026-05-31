import React, { useState } from 'react';
import { KosItem } from '../types';
import { Box, Plus, Search, Trash2, Edit2, Package, MapPin, Calendar, X, Sparkles, Inbox } from 'lucide-react';

interface Props {
  kosItems: KosItem[];
  onRefresh: () => Promise<void>;
  showToast: (msg: string) => void;
}

export default function BarangKosView({ kosItems, onRefresh, showToast }: Props) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [selectedCondition, setSelectedCondition] = useState('Semua');

  // Form states
  const [showAddForm, setShowAddForm] = useState(false);
  const [isEditing, setIsEditing] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    category: 'Alat Masak',
    quantity: 1,
    condition: 'Baik',
    location: 'Kamar Kos',
    purchaseDate: new Date().toISOString().split('T')[0],
    notes: '',
  });

  const categories = ['Semua', 'Elektronik', 'Alat Mandi', 'Alat Tidur', 'Alat Makan', 'Alat Masak', 'Kebersihan', 'Dokumen', 'Lainnya'];

  const filteredItems = kosItems.filter((item) => {
    const matchSearch =
      item.name.toLowerCase().includes(search.toLowerCase()) ||
      item.notes.toLowerCase().includes(search.toLowerCase());
    const matchCat = selectedCategory === 'Semua' || item.category === selectedCategory;
    const matchCond = selectedCondition === 'Semua' || item.condition === selectedCondition;
    return matchSearch && matchCat && matchCond;
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name) {
      showToast('Nama barang tidak boleh kosong!');
      return;
    }

    try {
      const url = isEditing
        ? `/api/user/anak-kos-1/items/${isEditing}`
        : '/api/user/anak-kos-1/items';
      const method = isEditing ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (!res.ok) throw new Error('Action failed');
      const data = await res.json();

      if (data.success) {
        showToast(
          isEditing
            ? 'Barang kos berhasil diperbarui!'
            : 'Barang kos baru berhasil disimpan!'
        );
        setShowAddForm(false);
        setIsEditing(null);
        setFormData({
          name: '',
          category: 'Alat Masak',
          quantity: 1,
          condition: 'Baik',
          location: 'Kamar Kos',
          purchaseDate: new Date().toISOString().split('T')[0],
          notes: '',
        });
        await onRefresh();
      }
    } catch (err) {
      console.error(err);
      showToast('Gagal memproses pencatatan barang.');
    }
  };

  const handleEdit = (item: KosItem) => {
    setIsEditing(item.id);
    setFormData({
      name: item.name,
      category: item.category,
      quantity: item.quantity,
      condition: item.condition,
      location: item.location,
      purchaseDate: item.purchaseDate,
      notes: item.notes,
    });
    setShowAddForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Apakah Anda yakin ingin menghapus "${name}" dari inventaris Kosanku?`)) {
      return;
    }

    try {
      const res = await fetch(`/api/user/anak-kos-1/items/${id}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Delete failed');
      const data = await res.json();
      if (data.success) {
        showToast(`"${name}" berhasil dihapus dari inventaris.`);
        await onRefresh();
      }
    } catch (err) {
      console.error(err);
      showToast('Gagal menghapus barang.');
    }
  };

  const getConditionBadgeStyles = (cond: string) => {
    switch (cond) {
      case 'Baik':
        return 'bg-[#E7F3E8] text-[#2F6B3F] border border-[#2F6B3F]/20';
      case 'Perlu Diganti':
        return 'bg-amber-50 text-amber-700 border border-amber-200';
      case 'Rusak':
        return 'bg-red-50 text-red-700 border border-red-200 font-bold';
      case 'Habis':
        return 'bg-stone-50 text-[#6B675E] border border-stone-200';
      default:
        return 'bg-stone-50 text-[#6B675E] border border-stone-200';
    }
  };

  return (
    <div className="space-y-6" id="barang-kos-view-container">
      
      {/* HEADER ACTIONS */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-6 rounded-3xl border border-[#E8DEC8] shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 bg-[#E7F3E8] border border-[#2F6B3F]/25 rounded-xl flex items-center justify-center">
            <Box className="w-6 h-6 text-[#2F6B3F]" />
          </div>
          <div>
            <h3 className="font-serif text-lg font-bold text-[#1F2A1F]">Inventaris Perlengkapan Kamar</h3>
            <p className="text-xs text-[#6B675E] mt-1">Pantau rincian kelayakan perabot, barang pinjaman, barang patungan, dan asisten stok agar kas terkendali.</p>
          </div>
        </div>

        <button
          onClick={() => {
            if (showAddForm) {
              setShowAddForm(false);
              setIsEditing(null);
            } else {
              setShowAddForm(true);
            }
          }}
          className="flex items-center gap-2 bg-[#2F6B3F] hover:bg-[#20492B] text-white px-4 py-2.5 rounded-xl font-bold text-xs cursor-pointer transition shadow-xs self-stretch md:self-auto justify-center"
        >
          {showAddForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {showAddForm ? 'Batalkan Form' : 'Tambah Inventaris'}
        </button>
      </div>

      {/* FORM WRAPPER */}
      {showAddForm && (
        <form onSubmit={handleSubmit} className="bg-white border border-[#E8DEC8] p-6 rounded-3xl space-y-5 animate-slideDown shadow-sm" id="add-barang-form">
          <h4 className="font-serif text-md font-bold text-[#1F2A1F] uppercase tracking-wider pb-1 border-b border-[#FAF7EF]">
            {isEditing ? '✏️ Edit Kelayakan Barang' : '📦 Daftarkan Barang Baru'}
          </h4>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4.5">
            {/* Nama Barang */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-[#2F6B3F] uppercase block tracking-wider">Nama Barang</label>
              <input
                type="text"
                placeholder="Contoh: Lampu Belajar, Gantungan Pakaian, Dispenser"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full bg-[#FFFDF7] border border-[#E8DEC8] rounded-xl px-4 py-2.5 text-xs text-[#1F2A1F] focus:outline-none focus:border-[#2F6B3F]"
              />
            </div>

            {/* Kategori */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-[#2F6B3F] uppercase block tracking-wider">Kategori</label>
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

            {/* Jumlah */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-[#2F6B3F] uppercase block tracking-wider">Jumlah Unit</label>
              <input
                type="number"
                min="1"
                value={formData.quantity}
                onChange={(e) => setFormData({ ...formData, quantity: Number(e.target.value) })}
                className="w-full bg-[#FFFDF7] border border-[#E8DEC8] rounded-xl px-4 py-2.5 text-xs text-[#1F2A1F] focus:outline-none focus:border-[#2F6B3F]"
              />
            </div>

            {/* Kondisi */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-[#2F6B3F] uppercase block tracking-wider">Status Kondisi</label>
              <select
                value={formData.condition}
                onChange={(e) => setFormData({ ...formData, condition: e.target.value })}
                className="w-full bg-[#FFFDF7] border border-[#E8DEC8] rounded-xl px-4 py-2.5 text-xs text-[#1F2A1F] focus:outline-none focus:border-[#2F6B3F]"
              >
                <option value="Baik">👌 Baik (Normal)</option>
                <option value="Perlu Diganti">⚠️ Perlu Diganti</option>
                <option value="Rusak">❌ Rusak (Butuh Servis/Perbaikan)</option>
                <option value="Habis">📉 Habis</option>
              </select>
            </div>

            {/* Lokasi Simpan */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-[#2F6B3F] uppercase block tracking-wider">Lokasi Kamar / Sudut</label>
              <input
                type="text"
                placeholder="Contoh: Atas Meja Kerja, Balkon, Kolong Ranjang"
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                className="w-full bg-[#FFFDF7] border border-[#E8DEC8] rounded-xl px-4 py-2.5 text-xs text-[#1F2A1F] focus:outline-none focus:border-[#2F6B3F]"
              />
            </div>

            {/* Tanggal Beli */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-[#2F6B3F] uppercase block tracking-wider">Tanggal Pembelian</label>
              <input
                type="date"
                value={formData.purchaseDate}
                onChange={(e) => setFormData({ ...formData, purchaseDate: e.target.value })}
                className="w-full bg-[#FFFDF7] border border-[#E8DEC8] rounded-xl px-4 py-2.5 text-xs text-[#1F2A1F] focus:outline-none focus:border-[#2F6B3F] font-mono"
              />
            </div>
          </div>

          {/* Catatan Tambahan */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-[#2F6B3F] uppercase block tracking-wider">Catatan Tambahan & Anggaran</label>
            <textarea
              placeholder="Contoh: Beli di pasar dekat kosan, garansi toko 1 bulan. Simpan struk belanja pembayarannya."
              rows={2}
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              className="w-full bg-[#FFFDF7] border border-[#E8DEC8] rounded-xl px-4 py-3 text-xs text-[#1F2A1F] focus:outline-none focus:border-[#2F6B3F]"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-[#FAF7EF] pt-4 font-sans">
            <button
              type="button"
              onClick={() => {
                setShowAddForm(false);
                setIsEditing(null);
              }}
              className="px-4 py-2 bg-white border border-[#E8DEC8] text-[#6B675E] hover:text-[#1F2A1F] rounded-xl text-xs font-semibold cursor-pointer hover:bg-[#FAF7EF]"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 bg-[#2F6B3F] hover:bg-[#20492B] text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
            >
              {isEditing ? 'Simpan Koreksi' : 'Simpan Inventaris'}
            </button>
          </div>
        </form>
      )}

      {/* FILTER & SEARCH CONTROLS */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white p-4 rounded-2xl border border-[#E8DEC8] shadow-xs">
        {/* Search Input */}
        <div className="relative">
          <Search className="w-4.5 h-4.5 text-[#6B675E] absolute left-3 top-3" />
          <input
            type="text"
            placeholder="Cari sapu, jemuran, bantal..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[#FAF7EF] border border-[#E8DEC8] rounded-xl pl-10 pr-3 py-2 text-xs text-[#1F2A1F] focus:outline-none focus:border-[#2F6B3F] transition-all"
          />
        </div>

        {/* Category Selector */}
        <div>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="w-full bg-[#FAF7EF] border border-[#E8DEC8] rounded-xl px-3 py-2 text-xs text-[#1F2A1F] focus:outline-none focus:border-[#2F6B3F]"
          >
            <option value="Semua">📁 Kategori: Semua</option>
            {categories.slice(1).map((cat) => (
              <option key={cat} value={cat}>📁 {cat}</option>
            ))}
          </select>
        </div>

        {/* Condition Filter */}
        <div>
          <select
            value={selectedCondition}
            onChange={(e) => setSelectedCondition(e.target.value)}
            className="w-full bg-[#FAF7EF] border border-[#E8DEC8] rounded-xl px-3 py-2 text-xs text-[#1F2A1F] focus:outline-none focus:border-[#2F6B3F]"
          >
            <option value="Semua">🔍 Kondisi: Semua</option>
            <option value="Baik">👌 Kondisi Baik</option>
            <option value="Perlu Diganti">⚠️ Perlu Diganti</option>
            <option value="Rusak">❌ Rusak (Butuh Servis)</option>
            <option value="Habis">📉 Habis</option>
          </select>
        </div>
      </div>

      {/* ITEMS LIST */}
      {filteredItems.length === 0 ? (
        <div className="bg-white border border-[#E8DEC8] p-12 text-center rounded-3xl flex flex-col items-center space-y-4 shadow-xs">
          <Inbox className="w-10 h-10 text-[#6B675E]/30" />
          <div>
            <p className="font-serif font-bold text-[#1F2A1F] text-md">Inventaris tidak ditemukan</p>
            <p className="text-xs text-[#6B675E] mt-1.5">Coba bersihkan filter pencarian atau rekam barang kosan baru dengan asisten.</p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" id="barang-kos-items-grid">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className="bg-white border border-[#E8DEC8] hover:border-[#2F6B3F]/40 p-5 rounded-2xl flex flex-col justify-between space-y-4 shadow-xs transition duration-155"
            >
              {/* Header and Pill */}
              <div className="space-y-2.5">
                <div className="flex justify-between items-start gap-4">
                  <span className="text-[9px] font-bold text-[#2F6B3F] bg-[#E7F3E8] border border-[#2F6B3F]/10 px-2 py-0.5 rounded-lg uppercase">
                    {item.category}
                  </span>

                  <div className="flex items-center gap-1">
                    {item.source === 'telegram' && (
                      <span className="text-[8px] font-bold text-sky-700 bg-sky-50 border border-sky-200 px-1.5 py-0.5 rounded uppercase font-sans">
                        Telegram
                      </span>
                    )}
                    <span className={`text-[9px] font-bold px-2 py-0.5 rounded ${getConditionBadgeStyles(item.condition)}`}>
                      {item.condition}
                    </span>
                  </div>
                </div>

                <h4 className="font-serif text-sm font-bold text-[#1F2A1F] tracking-wide truncate">{item.name}</h4>

                {item.notes && (
                  <p className="text-[11.5px] text-[#6B675E] line-clamp-2 italic leading-relaxed">
                    “{item.notes}”
                  </p>
                )}
              </div>

              {/* Specs & Footer */}
              <div className="space-y-3 pt-3 border-t border-[#FAF7EF]">
                {/* Details list */}
                <div className="grid grid-cols-3 gap-2.5 text-[10px] text-[#6B675E]">
                  <div className="space-y-0.5">
                    <span className="text-[#6B675E] text-[8px] block uppercase font-bold">Stok</span>
                    <span className="text-[#1F2A1F] font-bold text-xs">{item.quantity} Unit</span>
                  </div>
                  <div className="space-y-0.5 col-span-2">
                    <span className="text-[#6B675E] text-[8px] block uppercase font-bold">Lokasi</span>
                    <span className="text-[#1F2A1F] font-semibold truncate flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-[#2F6B3F]" />
                      {item.location}
                    </span>
                  </div>
                </div>

                <div className="flex justify-between items-center text-xs pt-1 border-t border-[#FAF7EF]">
                  {/* Purchase Date */}
                  <span className="text-[#6B675E] flex items-center gap-1 text-[11px] font-medium">
                    <Calendar className="w-3.5 h-3.5 text-[#2F6B3F]" />
                    Beli: {item.purchaseDate}
                  </span>

                  {/* Actions buttons */}
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleEdit(item)}
                      className="p-1.5 rounded-lg text-[#2F6B3F] border border-[#E8DEC8] hover:bg-[#E7F3E8] transition"
                      title="Edit item"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(item.id, item.name)}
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

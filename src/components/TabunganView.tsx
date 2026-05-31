import React, { useState } from 'react';
import { 
  PiggyBank, 
  Plus, 
  Goal, 
  Calendar, 
  Sparkles, 
  Edit2, 
  Trash2, 
  History, 
  ArrowUpRight, 
  ArrowDownLeft, 
  Archive, 
  RotateCcw,
  AlertTriangle,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { SavingsGoal } from '../types';

interface TabunganViewProps {
  savingsGoals: SavingsGoal[];
  onContributeSaving: (id: string, amount: number) => Promise<void>;
  onRefresh: () => Promise<void>;
}

export default function TabunganView({ savingsGoals, onContributeSaving, onRefresh }: TabunganViewProps) {
  // Input amounts state
  const [transactAmount, setTransactAmount] = useState<{ [id: string]: string }>({});
  const [transactType, setTransactType] = useState<{ [id: string]: 'deposit' | 'withdrawal' }>({});
  const [formError, setFormError] = useState<{ [id: string]: string }>({});
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Add goal form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [newGoal, setNewGoal] = useState({
    name: '',
    targetAmount: '',
    deadline: '',
    priority: 'Sedang' as 'Tinggi' | 'Sedang' | 'Rendah',
    notes: ''
  });
  const [addFormError, setAddFormError] = useState('');

  // Row inline edit states
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    name: '',
    targetAmount: '',
    deadline: '',
    priority: 'Sedang' as 'Tinggi' | 'Sedang' | 'Rendah',
    notes: ''
  });

  // Collapsed history state
  const [expandedHistId, setExpandedHistId] = useState<string | null>(null);

  const triggerNotification = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 3500);
  };

  // Create new goal
  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddFormError('');

    if (!newGoal.name.trim() || !newGoal.targetAmount || !newGoal.deadline) {
      setAddFormError('Nama target, nominal target, dan tanggal wajib diisi.');
      return;
    }

    try {
      const res = await fetch('/api/savings/goals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newGoal.name,
          targetAmount: Number(newGoal.targetAmount),
          deadline: newGoal.deadline,
          priority: newGoal.priority,
          notes: newGoal.notes
        })
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Gagal membuat target baru.');
      }

      triggerNotification(`Target "${newGoal.name}" telah aktif!`);
      setNewGoal({ name: '', targetAmount: '', deadline: '', priority: 'Sedang', notes: '' });
      setShowAddForm(false);
      onRefresh();
    } catch (err: any) {
      setAddFormError(err.message || 'Gagal menghubungkan ke server.');
    }
  };

  // Toggle Edit Mode inside goal card
  const startEditGoal = (goal: SavingsGoal) => {
    setEditingGoalId(goal.id);
    setEditForm({
      name: goal.name,
      targetAmount: String(goal.targetAmount),
      deadline: goal.deadline,
      priority: goal.priority || 'Sedang',
      notes: goal.notes || ''
    });
  };

  // Submit Edited goal
  const handleSaveEdit = async (id: string) => {
    try {
      const res = await fetch(`/api/savings/goals/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editForm.name,
          targetAmount: Number(editForm.targetAmount),
          deadline: editForm.deadline,
          priority: editForm.priority,
          notes: editForm.notes
        })
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Gagal mengubah target.');
      }

      triggerNotification('Detail target berhasil diperbarui.');
      setEditingGoalId(null);
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Gagal memperbarui target.');
    }
  };

  // Soft archive goal (or toggle active/archive)
  const handleArchiveGoal = async (id: string, currentStatus: string) => {
    try {
      const nextStatus = currentStatus === 'Active' ? 'Archived' : 'Active';
      const res = await fetch(`/api/savings/goals/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus })
      });

      if (res.ok) {
        triggerNotification(nextStatus === 'Archived' ? 'Target dipindahkan ke arsip sementara.' : 'Target berhasil dipulihkan.');
        onRefresh();
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Hard delete goal
  const handleHardDelete = async (id: string) => {
    if (!confirm('Apakah Anda yakin ingin menghapus permanen tabungan impian ini beserta riwayatnya? Tindakan ini tidak bisa dibatalkan.')) return;
    try {
      const res = await fetch(`/api/savings/goals/${id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        triggerNotification('Target tabungan berhasil dihapus permanen.');
        onRefresh();
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Unified Transact (Deposit / Withdraw Amount)
  const handleTransact = async (id: string, goalName: string) => {
    setFormError({ ...formError, [id]: '' });

    const amountStr = transactAmount[id];
    if (!amountStr || isNaN(Number(amountStr)) || Number(amountStr) <= 0) {
      setFormError({ ...formError, [id]: 'Masukkan nominal transaksi yang valid.' });
      return;
    }

    const type = transactType[id] || 'deposit';
    const amount = Number(amountStr);

    const targetGoal = savingsGoals.find(g => g.id === id);
    if (type === 'withdrawal' && targetGoal && amount > targetGoal.currentAmount) {
      setFormError({ ...formError, [id]: `Penarikan melebihi saldo: Sisa saldo saat ini Rp${targetGoal.currentAmount.toLocaleString('id-ID')} tidak mencukupi.` });
      return;
    }

    try {
      const res = await fetch(`/api/savings/goals/${id}/transact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount, type })
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Transaksi gagal.');
      }

      triggerNotification(type === 'deposit' 
        ? `Sukses! Berhasil menyetor Rp${amount.toLocaleString('id-ID')} ke target "${goalName}"` 
        : `Sukses! Berhasil menarik Rp${amount.toLocaleString('id-ID')} dari target "${goalName}"`
      );

      setTransactAmount({ ...transactAmount, [id]: '' });
      setExpandedHistId(id); // Auto-expand history sheet for transparency!
      onRefresh();
    } catch (err: any) {
      setFormError({ ...formError, [id]: err.message || 'Terjadi kesalahan sistem.' });
    }
  };

  // Group goals by active status
  const activeGoals = savingsGoals.filter(g => g.status !== 'Archived');
  const archivedGoals = savingsGoals.filter(g => g.status === 'Archived');

  // Compute Total Metrics
  const totalTerkumpul = activeGoals.reduce((sum, g) => sum + g.currentAmount, 0);
  const totalTargetKebutuhan = activeGoals.reduce((sum, g) => sum + g.targetAmount, 0);
  const sisaKekurangan = Math.max(0, totalTargetKebutuhan - totalTerkumpul);

  return (
    <div className="space-y-6" id="savings-view-root">
      
      {/* Toast Notification Alert */}
      {successMsg && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#2F6B3F] text-white px-5 py-4.5 rounded-2xl shadow-xl flex items-center gap-2.5 animate-slideUp border border-[#23512F] text-xs font-bold font-sans">
          <Sparkles className="w-5 h-5 text-white animate-spin flex-none" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Educational banner tips */}
      <div className="bg-[#E7F3E8] border border-[#2F6B3F]/20 p-4 rounded-2xl flex items-start gap-4 text-xs text-[#2F6B3F] shadow-xs animate-fadeIn text-left" id="savings-tips-box">
        <Sparkles className="w-5 h-5 text-[#2F6B3F] mt-0.5 flex-none" />
        <div className="space-y-1">
          <strong className="text-[#1F2A1F] font-serif font-bold text-sm block">Celeng Sisa Anggaran per Bulan Anda</strong>
          <p className="leading-relaxed text-[#6B675E]">
            Menyetorkan sisa saku uang belanja bulanan ke tabungan virtual membantu mempersiapkan masa depan rill. Pantau progres pencapaian target Anda secara visual kapan pun di sini.
          </p>
        </div>
      </div>

      {/* Total Savings Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4" id="savings-mini-panels">
        <div className="bg-white border border-[#E8DEC8] rounded-3xl p-5 flex items-center justify-between shadow-xs">
          <div className="space-y-1 text-left">
            <span className="text-[10px] text-[#2F6B3F] uppercase tracking-wider font-bold">Celengan Terkumpul</span>
            <div className="text-lg font-serif font-bold text-[#2F6B3F]">Rp{totalTerkumpul.toLocaleString('id-ID')}</div>
          </div>
          <PiggyBank className="w-8 h-8 text-[#2F6B3F]" />
        </div>

        <div className="bg-white border border-[#E8DEC8] rounded-3xl p-5 flex items-center justify-between shadow-xs">
          <div className="space-y-1 text-left">
            <span className="text-[10px] text-[#6B675E] uppercase tracking-wider font-bold">Total Sasaran</span>
            <div className="text-lg font-serif font-bold text-[#1F2A1F]">Rp{totalTargetKebutuhan.toLocaleString('id-ID')}</div>
          </div>
          <Goal className="w-8 h-8 text-[#6B675E]" />
        </div>

        <div className="bg-white border border-[#E8DEC8] rounded-3xl p-5 flex items-center justify-between shadow-xs">
          <div className="space-y-1 text-left">
            <span className="text-[10px] text-orange-600 uppercase tracking-wider font-bold">Kekurangan Dana</span>
            <div className="text-lg font-serif font-bold text-orange-600">Rp{sisaKekurangan.toLocaleString('id-ID')}</div>
          </div>
          <AlertTriangle className="w-8 h-8 text-orange-650" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left column: Goals List - 8 cols */}
        <div className="lg:col-span-8 flex flex-col space-y-5" id="savings-goals-cards">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#E8DEC8] pb-3 gap-3">
            <div className="text-left">
              <h3 className="font-serif text-lg font-bold text-[#1F2A1F]">Rencana Target Celengan Impian</h3>
              <p className="text-xs text-[#6B675E] mt-0.5">Wujudkan impian jangka panjang anak kos secara teratur dan terpantau disiplin.</p>
            </div>
            
            <button
              onClick={() => setShowAddForm(!showAddForm)}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#2F6B3F] hover:bg-[#20492B] border border-[#23512F] flex items-center gap-1.5 cursor-pointer shadow-xs transition"
              id="btn-tambah-sasaran-baru"
            >
              <Plus className="w-4 h-4 text-white" />
              <span>Target Celengan Baru</span>
            </button>
          </div>

          {/* Create New Target inline Form */}
          {showAddForm && (
            <form onSubmit={handleCreateGoal} className="bg-[#FFFDF7] border border-[#E8DEC8] rounded-3xl p-5 space-y-4 animate-fadeIn text-left" id="add-goal-form">
              <div className="flex items-center justify-between border-b border-[#E8DEC8] pb-2">
                <span className="text-xs font-bold text-[#2F6B3F] uppercase tracking-wider flex items-center gap-1.5">
                  <Goal className="w-4 h-4" /> Susun Impian Celengan Baru
                </span>
                <button 
                  type="button" 
                  onClick={() => setShowAddForm(false)} 
                  className="text-[#6B675E] hover:text-[#1F2A1F] text-xs font-semibold"
                >
                  Batal
                </button>
              </div>

              {addFormError && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 p-2.5 rounded-xl font-sans">{addFormError}</p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-[#1F2A1F]">
                <div className="space-y-1">
                  <label className="text-[10px] uppercase font-bold text-[#2F6B3F] block">Nama Impian</label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Pulang Kampung, Laptop Baru, DP Motor"
                    value={newGoal.name}
                    onChange={(e) => setNewGoal({ ...newGoal, name: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#E8DEC8] text-[#1F2A1F] focus:outline-none focus:border-[#2F6B3F]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] uppercase font-bold text-[#2F6B3F] block">Nominal Sasaran (Rp)</label>
                  <input
                    type="number"
                    required
                    placeholder="Contoh: 3000000"
                    value={newGoal.targetAmount}
                    onChange={(e) => setNewGoal({ ...newGoal, targetAmount: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#E8DEC8] text-[#1F2A1F] font-mono focus:outline-none focus:border-[#2F6B3F]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] uppercase font-bold text-[#2F6B3F] block">Tenggat Tanggal Sasaran</label>
                  <input
                    type="date"
                    required
                    value={newGoal.deadline}
                    onChange={(e) => setNewGoal({ ...newGoal, deadline: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#E8DEC8] text-[#1F2A1F] font-mono focus:outline-none focus:border-[#2F6B3F]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] uppercase font-bold text-[#2F6B3F] block">Skala Prioritas</label>
                  <select
                    value={newGoal.priority}
                    onChange={(e) => setNewGoal({ ...newGoal, priority: e.target.value as any })}
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#E8DEC8] text-[#1F2A1F] focus:outline-none focus:border-[#2F6B3F]"
                  >
                    <option value="Tinggi">🔴 Tinggi (Penting Sekali)</option>
                    <option value="Sedang">🟡 Sedang (Standar Kosan)</option>
                    <option value="Rendah">🔵 Rendah (Santai Opsional)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1 text-xs text-[#1F2A1F]">
                <label className="text-[10px] uppercase font-bold text-[#2F6B3F] block">Catatan Tambahan (Opsional)</label>
                <textarea
                  placeholder="Ketik detail merk barang, link toko e-commerce, atau catatan penyemangat menabung..."
                  value={newGoal.notes}
                  onChange={(e) => setNewGoal({ ...newGoal, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#E8DEC8] text-[#1F2A1F] focus:outline-none focus:border-[#2F6B3F] h-16 resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 text-xs">
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#2F6B3F] hover:bg-[#20492B] border border-[#23512F] cursor-pointer shadow-xs transition"
                >
                  Daftarkan Impian Celengan
                </button>
              </div>
            </form>
          )}

          {activeGoals.length === 0 ? (
            <div className="bg-white border border-[#E8DEC8] rounded-3xl p-12 text-center space-y-4 shadow-xs">
              <PiggyBank className="w-12 h-12 text-[#6B675E]/30 mx-auto animate-pulse" />
              <div className="space-y-1">
                <h4 className="font-serif text-[#1F2A1F] font-bold">Impian Aktif Kosong</h4>
                <p className="text-xs text-[#6B675E]">Atur rencana menabung pertama kamu sekarang untuk mengisi progres tabel celengan kosan.</p>
              </div>
              <button
                onClick={() => setShowAddForm(true)}
                className="px-4 py-2.5 rounded-xl bg-[#FAF7EF] border border-[#E8DEC8] text-[#1F2A1F] text-xs hover:bg-white font-bold transition cursor-pointer mx-auto"
              >
                Tulis Target Pertama
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {activeGoals.map((g) => {
                const percentage = Math.round((g.currentAmount / g.targetAmount) * 100);
                const isFinished = percentage >= 100;
                const errorMsg = formError[g.id];
                const activeTxType = transactType[g.id] || 'deposit';
                const isEditing = editingGoalId === g.id;

                const priorityBadge = g.priority === 'Tinggi' 
                  ? <span className="text-[8px] font-bold px-1.5 py-0.5 bg-red-50 text-red-750 rounded border border-red-200">TINGGI</span>
                  : g.priority === 'Rendah'
                  ? <span className="text-[8px] font-bold px-1.5 py-0.5 bg-blue-50 text-blue-700 rounded border border-blue-200">RENDAH</span>
                  : <span className="text-[8px] font-bold px-1.5 py-0.5 bg-amber-50 text-amber-700 rounded border border-amber-200">SEDANG</span>;

                return (
                  <div 
                    key={g.id} 
                    className={`bg-white border rounded-3xl p-5 shadow-xs flex flex-col justify-between space-y-4 transition duration-150 text-left relative overflow-hidden ${
                      isFinished 
                        ? 'border-[#2F6B3F] bg-gradient-to-b from-[#FFFDF7] to-white' 
                        : 'border-[#E8DEC8] hover:border-[#2F6B3F]/30'
                    }`}
                    id={`saving-goal-card-${g.id}`}
                  >
                    
                    {isFinished && (
                      <div className="absolute top-0 right-0 bg-[#2F6B3F] text-white font-mono uppercase tracking-wider text-[8.5px] font-bold px-3 py-1 rounded-bl-xl shadow flex items-center gap-1 z-20">
                        <Sparkles className="w-3.5 h-3.5 text-white animate-pulse" />
                        Target Tercapai!
                      </div>
                    )}

                    <div className="space-y-3 relative z-10">
                      
                      {isEditing ? (
                        <div className="space-y-3 bg-[#FAF7EF] p-3 rounded-2xl border border-[#E8DEC8] animate-fadeIn">
                          <span className="text-[9px] font-bold text-[#2F6B3F] uppercase block">Koreksi Parameter Celengan</span>
                          <div className="space-y-2 text-xs text-[#1F2A1F]">
                            <input
                              type="text"
                              value={editForm.name}
                              onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                              className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E8DEC8] text-[#1F2A1F]"
                              placeholder="Nama target"
                            />
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                type="number"
                                value={editForm.targetAmount}
                                onChange={(e) => setEditForm({ ...editForm, targetAmount: e.target.value })}
                                className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E8DEC8] text-[#1F2A1F] font-mono"
                                placeholder="Nominal Rp"
                              />
                              <input
                                type="date"
                                value={editForm.deadline}
                                onChange={(e) => setEditForm({ ...editForm, deadline: e.target.value })}
                                className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E8DEC8]"
                              />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <select
                                value={editForm.priority}
                                onChange={(e) => setEditForm({ ...editForm, priority: e.target.value as any })}
                                className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E8DEC8]"
                              >
                                <option value="Tinggi">🔴 Tinggi</option>
                                <option value="Sedang">🟡 Sedang</option>
                                <option value="Rendah">🔵 Rendah</option>
                              </select>
                              <div className="flex gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleSaveEdit(g.id)}
                                  className="flex-1 bg-[#2F6B3F] hover:bg-[#20492B] text-white font-bold rounded-lg text-[11px]"
                                >
                                  Simpan
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingGoalId(null)}
                                  className="bg-white border border-[#E8DEC8] text-[#6B675E] rounded-lg text-[10px]"
                                >
                                  Batal
                                </button>
                              </div>
                            </div>
                            <input
                              type="text"
                              value={editForm.notes}
                              onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                              className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E8DEC8] text-[#1F2A1F]"
                              placeholder="Fasilitas catatan tambahan..."
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-1.5 text-left">
                          <div className="flex items-center gap-1.5">
                            {priorityBadge}
                            <span className="text-[10px] font-mono text-[#6B675E] flex items-center gap-1">
                              <Calendar className="w-3 h-3 text-[#2F6B3F]" /> {g.deadline}
                            </span>
                          </div>

                          <div className="flex justify-between items-start gap-2">
                            <div className="space-y-0.5 text-left">
                              <h4 className="font-serif text-[#1F2A1F] text-md font-bold leading-snug">{g.name}</h4>
                              {g.notes && (
                                <p className="text-[11px] text-[#6B675E] italic line-clamp-1">{g.notes}</p>
                              )}
                            </div>

                            <span className={`text-[11px] font-bold px-2 py-0.5 rounded-lg font-mono ${
                              isFinished ? 'bg-[#E7F3E8] text-[#2F6B3F]' : 'bg-[#FAF7EF] text-[#2F6B3F] border border-[#E8DEC8]'
                            }`}>
                              {percentage}%
                            </span>
                          </div>
                        </div>
                      )}

                      {/* Percentage slider progress */}
                      <div className="space-y-1.5 text-left">
                        <div className="w-full bg-[#FAF7EF] rounded-full h-2.5 overflow-hidden border border-[#E8DEC8]">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              isFinished ? 'bg-gradient-to-r from-[#2F6B3F] to-emerald-400' : 'bg-[#2F6B3F]'
                            }`}
                            style={{ width: `${Math.min(percentage, 100)}%` }}
                          ></div>
                        </div>

                        <div className="flex justify-between items-center text-[10.5px] font-mono text-[#6B675E]">
                          <span>Saku: Rp{g.currentAmount?.toLocaleString('id-ID')}</span>
                          <span>Sisa: Rp{(Math.max(0, g.targetAmount - g.currentAmount))?.toLocaleString('id-ID')}</span>
                        </div>
                      </div>

                    </div>

                    {errorMsg && (
                      <p className="text-[11px] text-red-750 font-sans italic">{errorMsg}</p>
                    )}

                    {/* Operational Actions */}
                    <div className="border-t border-[#FAF7EF] pt-3 space-y-3 relative z-10 text-left">
                      
                      <div className="space-y-2">
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => setTransactType({ ...transactType, [g.id]: 'deposit' })}
                            className={`flex-1 py-1 rounded-lg text-[10px] font-bold border transition ${
                              activeTxType === 'deposit' 
                                ? 'bg-[#E7F3E8] text-[#2F6B3F] border-[#2F6B3F]/15' 
                                : 'bg-transparent text-[#6B675E] border-[#E8DEC8]/60 hover:text-[#1F2A1F]'
                            }`}
                          >
                            Setor Tabungan
                          </button>
                          <button
                            type="button"
                            onClick={() => setTransactType({ ...transactType, [g.id]: 'withdrawal' })}
                            className={`flex-1 py-1 rounded-lg text-[10px] font-bold border transition ${
                              activeTxType === 'withdrawal' 
                                ? 'bg-orange-50 text-orange-650 border-orange-250' 
                                : 'bg-transparent text-[#6B675E] border-[#E8DEC8]/60 hover:text-[#1F2A1F]'
                            }`}
                          >
                            Tarik Tabungan
                          </button>
                        </div>

                        {activeTxType === 'withdrawal' && (g.id === 'sg-1' || g.name.toLowerCase().includes('darurat')) && (
                          <div className="bg-amber-50 border border-amber-200 p-2.5 rounded-xl text-amber-700 text-[10px] leading-relaxed flex gap-1.5 items-start text-left">
                            <AlertTriangle className="w-4 h-4 text-amber-550 flex-none mt-0.5" />
                            <span>⚠️ <strong>Sirkulasi Dana Darurat:</strong> Gunakan saldo darurat hanya jika menghadapi keperluan darurat mendesak semesteran yang mendesak.</span>
                          </div>
                        )}

                        <div className="flex items-center gap-2">
                          <div className="relative flex-1">
                            <span className="absolute left-3 top-2.5 text-[11px] text-[#6B675E] font-bold font-mono">Rp</span>
                            <input
                              type="number"
                              placeholder={activeTxType === 'deposit' ? "Nominal deposit..." : "Nominal penarikan..."}
                              value={transactAmount[g.id] || ''}
                              onChange={(e) => setTransactAmount({ ...transactAmount, [g.id]: e.target.value })}
                              className="w-full pl-8 pr-3 py-2 rounded-xl bg-white border border-[#E8DEC8] text-[#1F2A1F] text-xs placeholder-[#6B675E]/40 font-mono focus:outline-none focus:border-[#2F6B3F]"
                            />
                          </div>
                          
                          <button
                            onClick={() => handleTransact(g.id, g.name)}
                            className={`px-4 py-2 rounded-xl text-xs font-bold text-white flex items-center gap-1 transition cursor-pointer border ${
                              activeTxType === 'deposit' 
                                ? 'bg-[#2F6B3F] hover:bg-[#20492B] border-[#23512F]' 
                                : 'bg-orange-600 hover:bg-orange-500 border-orange-500'
                            }`}
                          >
                            <span>Proses</span>
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11.5px] text-[#6B675E] border-b border-[#FAF7EF] pb-2">
                        <span>Sasaran Total Target:</span>
                        <strong className="text-[#1F2A1F] font-mono font-bold text-xs">Rp{g.targetAmount?.toLocaleString('id-ID')}</strong>
                      </div>

                      <div className="flex items-center justify-between text-[#6B675E] mt-1">
                        <button
                          onClick={() => setExpandedHistId(expandedHistId === g.id ? null : g.id)}
                          className="text-[10px] font-bold uppercase tracking-wider text-[#2F6B3F] hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <History className="w-3.5 h-3.5 text-[#2F6B3F]" />
                          <span>Riwayat ({g.history ? g.history.length : 0})</span>
                          {expandedHistId === g.id ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                        </button>

                        <div className="flex items-center gap-2.5">
                          <button
                            onClick={() => startEditGoal(g)}
                            className="p-1 hover:text-[#2F6B3F] transition cursor-pointer text-[#6B675E]"
                            title="Ubah Rincian"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleArchiveGoal(g.id, 'Active')}
                            className="p-1 hover:text-orange-600 transition cursor-pointer text-[#6B675E]"
                            title="Arsipkan sementara"
                          >
                            <Archive className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Nested History Sheet */}
                      {expandedHistId === g.id && (
                        <div className="bg-[#FAF7EF] border border-[#E8DEC8] p-3 rounded-2xl space-y-2 mt-2 animate-fadeIn max-h-32 overflow-y-auto">
                          <span className="text-[9px] font-bold text-[#2F6B3F] uppercase block tracking-wider border-b border-[#E8DEC8] pb-1">Buku Buku Transaksi</span>
                          {!g.history || g.history.length === 0 ? (
                            <p className="text-[10.5px] text-[#6B675E] font-mono italic">Belum ada mutasi tersimpan.</p>
                          ) : (
                            <div className="space-y-1.5 font-mono text-[10.5px] text-[#6B675E]">
                              {g.history.map((h, idx) => (
                                <div key={h.id || idx} className="flex justify-between items-center border-b border-[#E8DEC8] pb-1">
                                  <span>{h.date}</span>
                                  <div className="flex items-center gap-1.5 font-bold">
                                    <span className={h.type === 'deposit' ? 'text-[#2F6B3F]' : 'text-orange-600'}>
                                      {h.type === 'deposit' ? 'SETOR' : 'TARIK'}
                                    </span>
                                    <span>Rp{h.amount.toLocaleString('id-ID')}</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                    </div>

                  </div>
                );
              })}
            </div>
          )}

          {/* Archived / Completed Section header */}
          {archivedGoals.length > 0 && (
            <div className="bg-[#FFFDF7] border border-[#E8DEC8] rounded-3xl p-4.5 mt-6 space-y-3 shadow-xs text-left" id="archived-section">
              <span className="text-xs font-bold text-[#6B675E] uppercase tracking-wider block">🗄️ Celengan Terarsipkan ({archivedGoals.length})</span>
              <div className="space-y-2">
                {archivedGoals.map(g => (
                  <div key={g.id} className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-3 bg-white border border-[#E8DEC8] rounded-2xl gap-2 text-xs">
                    <div className="text-left">
                      <h5 className="font-bold text-[#6B675E] font-serif leading-none">{g.name}</h5>
                      <span className="text-[10px] font-mono text-[#6B675E] mt-1.5 block">Target Rp{g.targetAmount.toLocaleString('id-ID')} — Terkumpul Rp{g.currentAmount.toLocaleString('id-ID')}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleArchiveGoal(g.id, 'Archived')}
                        className="px-3 py-1 bg-[#FAF7EF] border border-[#E8DEC8] text-[#2F6B3F] rounded-lg text-[11px] font-bold hover:bg-white transition flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Pulihkan</span>
                      </button>
                      <button
                        onClick={() => handleHardDelete(g.id)}
                        className="p-1.5 hover:text-red-750 transition cursor-pointer text-[#6B675E]"
                        title="Hapus permanen"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>

        {/* Right side tips - 4 columns */}
        <div className="lg:col-span-4" id="savings-strategy-side">
          <div className="bg-[#FFFDF7] border border-[#E8DEC8] rounded-3xl p-5 shadow-sm space-y-4">
            <div>
              <h3 className="font-serif text-md font-bold text-[#1F2A1F] tracking-tight">Kiat Cepat Menabung</h3>
              <p className="text-[10px] text-[#2F6B3F] font-bold mt-0.5 tracking-wider">STRATEGI ANAK KOS</p>
            </div>

            <div className="space-y-3.5 text-xs text-[#6B675E] leading-relaxed text-left">
              <p>
                Bagaimana mengamankan target tabungan impian agar tidak ditarik atau terpakai untuk checkout belanja yang tidak mendesak?
              </p>

              <div className="space-y-3 text-left">
                <div className="flex items-start gap-2 text-[11.5px]">
                  <Goal className="w-4 h-4 text-[#2F6B3F] mt-0.5 flex-none" />
                  <p><strong>Paksa Sisihkan di Awal</strong>: Selalu setor minimal 10-20% uang jajan bulanan tepat setelah dikirim oleh orang tua atau setelah gajian magang.</p>
                </div>

                <div className="flex items-start gap-2 text-[11.5px]">
                  <PiggyBank className="w-4 h-4 text-[#2F6B3F] mt-0.5 flex-none" />
                  <p><strong>Pisahkan Tempat Rekening</strong>: Simpan dana tabungan dalam dompet atau nomor rekening khusus yang tidak memiliki akses kartu debit instan.</p>
                </div>
              </div>

              <div className="p-3.5 bg-white border border-[#E8DEC8] rounded-2xl text-left">
                <strong className="text-[#2F6B3F] block font-serif font-bold text-xs">Pendidikan Psikologi Finansial:</strong>
                <p className="text-[11px] text-[#6B675E] mt-1 leading-relaxed">
                  "Menghilangkan akses visual langsung kepada uang dingin mengurangi keinginan berbelanja impulsif sebanyak 80%."
                </p>
              </div>
            </div>
          </div>
        </div>

      </div>

    </div>
  );
}

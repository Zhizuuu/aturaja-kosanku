import React, { useState } from 'react';
import { 
  Settings, 
  User, 
  RotateCcw, 
  ShieldAlert, 
  Lock, 
  Terminal, 
  Layers, 
  CheckCircle, 
  HeartHandshake,
  BookOpen
} from 'lucide-react';

interface PengaturanViewProps {
  profileType: 'Personal' | 'Freelancer' | 'Keluarga' | 'Bisnis Kecil';
  onChangeProfile: (type: 'Personal' | 'Freelancer' | 'Keluarga' | 'Bisnis Kecil') => void;
  onResetSimulation: () => Promise<void>;
}

export default function PengaturanView({ profileType, onChangeProfile, onResetSimulation }: PengaturanViewProps) {
  const [showDeveloperSpecs, setShowDeveloperSpecs] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const handleResetClick = async () => {
    const doubleConfirm = confirm(
      'Apakah Anda benar-benar yakin ingin mengatur ulang data sesi ke kondisi standar awal?\n\nSemua perubahan riwayat transaksi manual, setoran tabungan, dan log chat asisten Telegram Anda akan dihapus.'
    );
    if (!doubleConfirm) return;
    
    setResetting(true);
    try {
      await onResetSimulation();
      alert('Sesi data pembukuan AturAja berhasil dikembalikan ke sediaan pabrik.');
    } catch (err) {
      console.error(err);
    } finally {
      setResetting(false);
    }
  };

  const handleProfileSelect = (type: 'Personal' | 'Freelancer' | 'Keluarga' | 'Bisnis Kecil') => {
    onChangeProfile(type);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  return (
    <div className="space-y-6" id="settings-view-root">
      
      {saveSuccess && (
        <div className="bg-green-50 border border-green-100 p-4 rounded-xl text-green-800 text-xs shadow-sm animate-fadeIn flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-green-600" />
          <span>Profil berhasil dikonfigurasi menjadi <strong className="font-semibold">"{profileType}"</strong>. Pengalaman dasbor AturAja Kolanku telah disesuaikan!</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left column: User customization & reset - 6 columns */}
        <div className="lg:col-span-6 space-y-6" id="personalize-panel">
          
          {/* Metadata profiles */}
          <div className="bg-white border border-gray-200 rounded-3xl p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <User className="w-5 h-5 text-gray-700" />
              <h3 className="font-sans text-lg font-bold text-gray-900 tracking-tight">Kustomisasi Profil Pengguna</h3>
            </div>
            
            <p className="text-xs text-gray-500 leading-relaxed">
              Pilih tipe profil penggunaan finansial Anda untuk menyesuaikan tata kelola dan rekomendasi dari AturAja Kosanku:
            </p>

            <div className="grid grid-cols-2 gap-3">
              {(['Personal', 'Freelancer', 'Keluarga', 'Bisnis Kecil'] as const).map((type) => (
                <button
                  key={type}
                  onClick={() => handleProfileSelect(type)}
                  className={`p-3.5 rounded-2xl border text-left cursor-pointer transition-all duration-200 ${
                    profileType === type
                      ? 'bg-green-50 border-green-500 text-green-800 shadow-sm'
                      : 'bg-white border-gray-200 text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                  }`}
                  id={`profile-btn-${type.toLowerCase().replace(' ', '-')}`}
                >
                  <strong className="block text-sm font-bold">{type}</strong>
                  <span className={`text-[10px] block mt-1 font-sans ${profileType === type ? 'text-green-700' : 'text-gray-400'}`}>
                    {type === 'Personal' && 'Alokasi uang saku harian'}
                    {type === 'Freelancer' && 'Pemasukan tidak tetap'}
                    {type === 'Keluarga' && 'Pengeluaran bersama'}
                    {type === 'Bisnis Kecil' && 'Stok jualan kecil di kos'}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Reset database state / action pane */}
          <div className="bg-white border border-gray-200 rounded-3xl p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <RotateCcw className="w-5 h-5 text-red-500" />
              <h3 className="font-sans text-lg font-bold text-gray-900 tracking-tight">Mulai Sesi Data Baru</h3>
            </div>

            <p className="text-xs text-gray-500 leading-relaxed">
              Jika Anda sedang menguji coba fitur atau ingin menghapus seluruh pembukuan transaksi, stok barang, bahan makanan, dan histori Anda, silakan lakukan reset data di bawah ini:
            </p>

            <button
              onClick={handleResetClick}
              disabled={resetting}
              className="px-4 py-3 rounded-xl bg-white border border-red-200 text-red-600 hover:bg-red-50 text-xs font-semibold cursor-pointer transition flex items-center justify-center gap-2 w-full sm:w-auto"
              id="btn-fresh-reset"
            >
              <RotateCcw className={`w-4 h-4 ${resetting ? 'animate-spin' : ''}`} />
              <span>{resetting ? 'Menghapus Data Sesi...' : 'Kosongkan & Mulai Sesi Baru'}</span>
            </button>
          </div>

        </div>

        {/* Right column: Trust, security policies, disclaimer - 6 columns */}
        <div className="lg:col-span-6 space-y-6" id="security-disclaimer-panel">
          
          <div className="bg-white border border-gray-200 rounded-3xl p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <Lock className="w-5 h-5 text-gray-700" />
              <h3 className="font-sans text-lg font-bold text-gray-900 tracking-tight">Jaminan Privasi & Keamanan</h3>
            </div>

            <div className="space-y-4 text-xs text-gray-600 leading-relaxed">
              <div className="flex items-start gap-3">
                <HeartHandshake className="w-5 h-5 text-green-600 mt-0.5 flex-none" />
                <div>
                  <strong className="text-gray-900 block text-sm">Penyimpanan Aman Lokal & Privat</strong>
                  <p className="text-[11px] mt-1">Seluruh riwayat transaksi, barang kos, dan chat Telegram berjalan secara privat dan aman. Tidak ada pihak ketiga yang melacak aliran dana atau data personal Anda.</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Lock className="w-5 h-5 text-green-600 mt-0.5 flex-none" />
                <div>
                  <strong className="text-gray-900 block text-sm">Tidak Meminta Akses Bank</strong>
                  <p className="text-[11px] mt-1">AturAja Kosanku tidak pernah meminta kredensial akun m-Banking atau kartu debit Anda. Semua pencatatan murni bersumber dari input mandiri yang rahasia.</p>
                </div>
              </div>

              <div className="p-4 bg-amber-50 border border-amber-100 rounded-2xl text-[11px] text-amber-800">
                <strong className="block text-amber-900 mb-1 flex items-center gap-1.5"><ShieldAlert className="w-3.5 h-3.5"/> Disclaimer Rekomendasi AI</strong>
                <p className="leading-normal">
                  Rekomendasi dari Asisten AI dihitung murni berdasarkan stok dan alokasi budget Anda yang tercatat. Gunakan sebagai alat bantu pengingat dan resep harian, bukan sebagai penasihat keuangan profesional.
                </p>
              </div>
            </div>
          </div>

        </div>

      </div>

    </div>
  );
}

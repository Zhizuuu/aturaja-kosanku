import { 
  Smartphone, 
  ArrowRight, 
  ShieldCheck, 
  Lock, 
  Coins, 
  MessageSquare, 
  Sparkles, 
  CheckCircle, 
  CheckCircle2, 
  TrendingUp, 
  Wallet, 
  PiggyBank, 
  BarChart3, 
  Plus, 
  ArrowUpRight, 
  ArrowDownRight,
  HelpCircle
} from 'lucide-react';

interface WelcomeSplashProps {
  onStartDemo: () => void;
  onNavigateToResources: () => void;
}

export default function WelcomeSplash({ onStartDemo, onNavigateToResources }: WelcomeSplashProps) {
  return (
    <div className="bg-[#FAF9F5] text-[#1C1E21] min-h-screen text-sans flex flex-col items-center relative overflow-hidden" id="welcome-splash-root">
      
      {/* Editorial Watermark / Brand Header Accent */}
      <div className="w-full max-w-7xl px-6 md:px-12 py-8 flex items-center justify-between border-b border-[#E5E2D9] relative z-10 bg-white">
        <div className="flex items-center gap-3">
          <div className="text-2xl font-serif font-bold text-green-700 tracking-tight">AK</div>
          <div>
            <h1 className="font-serif font-bold text-xl text-gray-900 tracking-tight">AturAja Kosanku</h1>
            <span className="text-[10px] font-mono text-gray-500 font-bold tracking-widest block uppercase">Satu dashboard untuk hidup anak kos yang lebih teratur.</span>
          </div>
        </div>
        
        <div className="hidden sm:flex items-center gap-6 text-xs font-mono text-gray-500">
          <span>Telegram Integrated Assistant</span>
          <span className="w-1.5 h-1.5 rounded-full bg-green-600"></span>
          <span>AturAja Kosanku AI</span>
        </div>
      </div>

      {/* Main Container */}
      <div className="w-full max-w-7xl px-6 md:px-12 py-12 md:py-20 space-y-24 relative z-10">
        
        {/* SECTION 1: CONCISE HERO SECTION EXPLAINING THE APP VALUE */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start" id="welcome-hero-section">
          {/* Hero text - 7 columns */}
          <div className="lg:col-span-7 space-y-6 lg:pt-4">
            <div className="inline-flex items-center gap-2 bg-green-50 border border-green-100 px-3.5 py-1 rounded-full text-[11px] font-mono text-green-800 font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-green-600" />
              <span>Dashboard Terpadu Anak Kos</span>
            </div>
            
            <h1 className="font-sans text-4xl sm:text-5xl lg:text-[56px] leading-[1.1] text-gray-900 font-bold tracking-tight">
              Atur uang, stok, dan <br className="hidden sm:inline" />
              masakan kosmu <br />
              <span className="text-green-700 italic font-normal">dalam satu dashboard.</span>
            </h1>
            
            <p className="text-md sm:text-lg text-gray-600 font-sans max-w-2xl leading-relaxed">
              AturAja Kosanku membantu anak kos mengelola keuangan, stok bahan makanan, barang kos, dan ide masak harian dengan dukungan Telegram Bot.
            </p>
            
            {/* CTA row */}
            <div className="flex flex-col sm:flex-row gap-4 pt-4">
              <button 
                onClick={onStartDemo}
                id="cta-start-simulation"
                className="inline-flex items-center justify-center gap-2 px-7 py-4 bg-green-700 hover:bg-green-800 text-white rounded-xl font-medium shadow-sm transition duration-200 active:scale-98 cursor-pointer text-sm font-sans"
              >
                <span>Buka Dashboard</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              
              <button 
                onClick={onStartDemo}
                id="cta-view-demo"
                className="inline-flex items-center justify-center gap-2 px-7 py-4 bg-white border border-gray-200 hover:bg-gray-50 text-gray-900 rounded-xl font-medium transition duration-200 active:scale-98 cursor-pointer text-sm font-sans"
              >
                <span>Coba Telegram Bot</span>
              </button>
            </div>

            {/* Quick Metrics of Trust */}
            <div className="grid grid-cols-3 gap-6 pt-8 border-t border-[#E5E2D9] max-w-lg">
              <div>
                <span className="font-serif text-2xl font-bold text-[#1E3E2E]">1 Detik</span>
                <p className="text-[11px] font-mono text-[#5C5C50] mt-1">Pencatatan Instan via Obrolan</p>
              </div>
              <div>
                <span className="font-serif text-2xl font-bold text-[#1E3E2E]">Data Aman</span>
                <p className="text-[11px] font-mono text-[#5C5C50] mt-1">Ekspor & Hapus Kapan Saja</p>
              </div>
              <div>
                <span className="font-serif text-2xl font-bold text-[#1E3E2E]">12 Hari</span>
                <p className="text-[11px] font-mono text-[#5C5C50] mt-1">Proyeksi Anggaran Harian</p>
              </div>
            </div>
          </div>

          {/* Elegant Visual Side Card Showcase - 5 columns */}
          <div className="lg:col-span-5 bg-white p-6 rounded-3xl border border-[#E5E2D9] shadow-sm space-y-6 relative" id="hero-badge-showcase">
            <span className="text-[11px] font-mono text-[#1E3E2E] font-bold block tracking-wider uppercase">TIPS HARI INI</span>
            
            <blockquote className="font-serif text-xl italic text-stone-800 leading-relaxed">
              "Uang belanja bukanlah angka abstrak untuk dipandangi pada akhir bulan. Ia adalah jatah harian hidup yang harus kita jaga sebelum gajian menjelang."
            </blockquote>
            
            <div className="h-px bg-[#E5E2D9]"></div>
            
            <div className="space-y-3.5">
              <span className="text-[10px] font-mono text-stone-500 uppercase font-semibold tracking-wider">FITUR KHAS KAMI:</span>
              <ul className="space-y-2.5 text-xs text-[#2A2B28]">
                <li className="flex items-center gap-2.5">
                  <CheckCircle className="w-4 h-4 text-[#1E3E2E] flex-none" />
                  <span>Kalkulasi <strong>TimbangDulu</strong>: Formula budget harian praktis.</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle className="w-4 h-4 text-[#1E3E2E] flex-none" />
                  <span>Integrasi Telegram murni, tanpa input berbelit-belit.</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle className="w-4 h-4 text-[#1E3E2E] flex-none" />
                  <span>Analisis kelayakan pembelian barang secara real-time.</span>
                </li>
              </ul>
            </div>

            <div className="bg-[#FAF9F5] p-3.5 rounded-xl border border-[#E5E2D9] flex items-center justify-between">
              <span className="text-xs font-serif font-bold text-[#1E3E2E]">Pengawasan Pos Tagihan</span>
              <span className="text-[10px] font-mono bg-[#1E3E2E] text-[#FFF] px-2 py-0.5 rounded-full">Aktif otomatis</span>
            </div>
          </div>
        </section>


        {/* SECTION 2: TELEGRAM BOT TRANSACTION INPUT PREVIEW */}
        <section className="space-y-6" id="welcome-telegram-section">
          <div className="max-w-2xl">
            <span className="text-[10px] font-mono text-[#1E3E2E] font-bold tracking-widest block uppercase">CONTOH PENGGUNAAN</span>
            <h2 className="font-serif text-3xl font-bold tracking-tight mt-1">Telegram Bot untuk Input Cepat</h2>
            <p className="text-sm text-[#5A5C55] mt-1.5 leading-relaxed">
              Ketik perintah sederhana lewat Telegram. AturAja Kosanku membantu mencatat transaksi, menambah stok bahan, mengecek bahan kedaluwarsa, dan membuat resep dari stok yang tersedia.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-stretch">
            {/* The Phone Container Frame - 7 columns */}
            <div className="md:col-span-7 bg-[#EFEBE4] p-5 rounded-3xl border border-[#DCD8CD] flex flex-col justify-between shadow-inner space-y-4">
              
              {/* Telegram Header bar */}
              <div className="bg-[#1E3E2E] text-white p-3.5 rounded-2xl flex items-center justify-between shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-[#345C45] flex items-center justify-center font-serif text-sm font-bold text-white">
                    A
                  </div>
                  <div>
                    <h4 className="text-xs font-bold font-sans tracking-wide">AturAja Kosanku Bot</h4>
                    <span className="text-[9.5px] text-emerald-300 font-mono flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block animate-ping"></span>
                      Official Account
                    </span>
                  </div>
                </div>
                <Smartphone className="w-4 h-4 text-white/55" />
              </div>

              {/* Chat Thread Area */}
              <div className="space-y-3.5 max-h-[300px] overflow-y-auto p-2 scrollbar-none font-sans">
                
                {/* User Message 1 */}
                <div className="flex justify-end">
                  <div className="bg-[#D9EEDF] p-3 rounded-2xl rounded-tr-none text-xs text-[#1C1E20] max-w-[85%] border border-[#C5DACB]/60 shadow-sm leading-relaxed">
                    <p className="font-mono text-[10px] text-emerald-800 font-medium mb-1">Anda</p>
                    <strong>catat makan 15000</strong>
                    <span className="text-[9px] text-[#5A5C55] block text-right font-mono mt-1">11:46</span>
                  </div>
                </div>

                {/* AI Response 1 */}
                <div className="flex justify-start">
                  <div className="bg-white p-3.5 rounded-2xl rounded-tl-none text-xs text-[#1C1E20] max-w-[85%] border border-[#E5E2D9] shadow-sm space-y-1.5">
                    <p className="font-serif text-[10.5px] text-[#1E3E2E] font-bold">AturAja Bot</p>
                    <p className="leading-relaxed">Catatan berhasil! Pengeluaran Makanan sebesar <strong>Rp15.000</strong> telah dicatat langsung di dashboard Anda.</p>
                    <span className="text-[9px] text-stone-400 block font-mono">11:46</span>
                  </div>
                </div>

                {/* User Message 2 */}
                <div className="flex justify-end">
                  <div className="bg-[#D9EEDF] p-3 rounded-2xl rounded-tr-none text-xs text-[#1C1E20] max-w-[85%] border border-[#C5DACB]/60 shadow-sm leading-relaxed">
                    <p className="font-mono text-[10px] text-emerald-800 font-medium mb-1">Anda</p>
                    <strong>tambah bahan sawi 2 ikat</strong>
                    <span className="text-[9px] text-[#5A5C55] block text-right font-mono mt-1">11:47</span>
                  </div>
                </div>

                {/* AI Response 2 */}
                <div className="flex justify-start">
                  <div className="bg-white p-3.5 rounded-2xl rounded-tl-none text-xs text-[#1C1E20] max-w-[85%] border border-[#E5E2D9] shadow-sm space-y-1.5">
                    <p className="font-serif text-[10.5px] text-[#1E3E2E] font-bold">AturAja Bot</p>
                    <p className="leading-relaxed">Bahan Makanan <strong>Sawi (2 ikat)</strong> berhasil ditambahkan ke dashboard sistem dengan perkiraan umur simpan terhitung otomatis.</p>
                    <span className="text-[9px] text-stone-400 block font-mono">11:47</span>
                  </div>
                </div>

              </div>

              {/* Bottom input simulation bar */}
              <div className="bg-white px-3.5 py-2.5 rounded-xl border border-[#E3DFC9]/70 flex items-center justify-between text-xs text-stone-400">
                <span>Contoh: 'cek bahan hampir expired' atau 'buat resep dari stok'</span>
                <button 
                  onClick={onStartDemo}
                  className="bg-[#1E3E2E] p-1.5 rounded-lg text-white font-bold hover:bg-[#142C20]"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

            </div>

            {/* Quick explanation column - 5 columns */}
            <div className="md:col-span-5 flex flex-col justify-center space-y-6">
              <div className="space-y-2">
                <span className="text-[10px] font-mono text-emerald-800 uppercase tracking-widest font-bold">CARA CHAT LANGSUNG</span>
                <h3 className="font-serif text-2xl font-bold tracking-tight text-stone-900">Input Cepat dari Telegram</h3>
                <p className="text-xs text-[#5A5C55] leading-relaxed">
                  Tidak dibutuhkan pendaftaran kategori atau setting akun perbankan yang berbelit data. Sistem mengerti konteks pembicaraan dan insting anggaran:
                </p>
              </div>

              <div className="space-y-4 font-sans text-xs">
                <div className="p-3 bg-white border border-[#E5E2D9] rounded-xl flex gap-3">
                  <div className="w-5 h-5 bg-[#F0ECE1] rounded text-[#1E3E2E] flex items-center justify-center font-bold font-mono">1</div>
                  <div>
                    <strong className="text-stone-900">Klasifikasi Kategori Otomatis:</strong>
                    <p className="text-stone-500 mt-0.5">Sistem mengenali apakah pesan termasuk transaksi, bahan makanan, barang kos, atau permintaan resep.</p>
                  </div>
                </div>

                <div className="p-3 bg-white border border-[#E5E2D9] rounded-xl flex gap-3">
                  <div className="w-5 h-5 bg-[#F0ECE1] rounded text-[#1E3E2E] flex items-center justify-center font-bold font-mono">2</div>
                  <div>
                    <strong className="text-stone-900">Konfirmasi Sebelum Menyimpan:</strong>
                    <p className="text-stone-500 mt-0.5">Untuk pembelian barang atau bahan, bot akan meminta konfirmasi sebelum mencatat pengeluaran atau menambah stok.</p>
                  </div>
                </div>

                <div className="p-3 bg-white border border-[#E5E2D9] rounded-xl flex gap-3">
                  <div className="w-5 h-5 bg-[#F0ECE1] rounded text-[#1E3E2E] flex items-center justify-center font-bold font-mono">3</div>
                  <div>
                    <strong className="text-stone-900">Sinkron ke Dashboard:</strong>
                    <p className="text-stone-500 mt-0.5">Setiap data yang dikonfirmasi langsung muncul di dashboard AturAja Kosanku.</p>
                  </div>
                </div>
              </div>
            </div>

          </div>
        </section>


        {/* SECTION 3: DASHBOARD PREVIEW */}
        <section className="space-y-6" id="welcome-dashboard-section">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <span className="text-[10px] font-mono text-[#1E3E2E] font-bold tracking-widest block uppercase">RINGKASAN CASHFLOW</span>
              <h2 className="font-serif text-3xl font-bold tracking-tight mt-1">Pratinjau Dashboard Integratif</h2>
              <p className="text-sm text-[#5A5C55] mt-1 leading-relaxed">
                Visualisasi data total alur anggaran, tabungan sisa aman, dana darurat, hingga kepatuhan tagihan bulanan berkarakter minimalis tanpa grafik bising yang tidak berguna.
              </p>
            </div>
            <div>
              <button 
                onClick={onStartDemo}
                className="text-xs font-mono text-[#1E3E2E] hover:underline flex items-center gap-1 font-bold"
              >
                <span>Buka Dashboard Interaktif</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Realistic Dashboard Frame Panel with beautiful asymmetric structure */}
          <div className="bg-white border border-[#E5E2D9] rounded-3xl p-6 shadow-sm space-y-6">
            
            {/* Interactive Parameter Stats Header */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              
              {/* Balance Card */}
              <div className="p-4 bg-[#FCFAF6] border border-[#EBE8DC] rounded-2xl relative">
                <span className="text-[10px] font-mono text-[#5C5C50] uppercase block">Sisa Saldo Kas Cair</span>
                <span className="font-serif text-xl font-bold text-stone-900 mt-1 block">Rp3.245.000</span>
                <span className="text-[9.5px] font-mono text-emerald-800 mt-0.5 block">100% Likuiditas Aman</span>
                <div className="absolute right-4 top-4 bg-emerald-100 text-[#1E3E2E] p-1.5 rounded-lg text-xs leading-none">
                  <Wallet className="w-3.5 h-3.5" />
                </div>
              </div>

              {/* Income Summary */}
              <div className="p-4 bg-[#FCFAF6] border border-[#EBE8DC] rounded-2xl relative">
                <span className="text-[10px] font-mono text-[#5C5C50] uppercase block">Total Pemasukan Bulan Ini</span>
                <span className="font-serif text-xl font-bold text-stone-900 mt-1 block">Rp7.800.000</span>
                <span className="text-[9.5px] font-mono text-[#5A5C55] mt-0.5 block">Sampingan & Gaji Pokok</span>
                <div className="absolute right-4 top-4 bg-blue-50 text-blue-850 p-1.5 rounded-lg text-xs leading-none">
                  <ArrowUpRight className="w-3.5 h-3.5 text-blue-700" />
                </div>
              </div>

              {/* Expense Summary */}
              <div className="p-4 bg-[#FCFAF6] border border-[#EBE8DC] rounded-2xl relative">
                <span className="text-[10px] font-mono text-[#5C5C50] uppercase block">Pengeluaran Dibukukan</span>
                <span className="font-serif text-xl font-bold text-stone-900 mt-1 block">Rp2.350.000</span>
                <span className="text-[9.5px] font-mono text-rose-700 mt-0.5 block font-medium">Batas Sisa Harian Aman</span>
                <div className="absolute right-4 top-4 bg-rose-50 text-rose-850 p-1.5 rounded-lg text-xs leading-none">
                  <ArrowDownRight className="w-3.5 h-3.5 text-rose-700" />
                </div>
              </div>

              {/* Investments Summary */}
              <div className="p-4 bg-[#FCFAF6] border border-[#EBE8DC] rounded-2xl relative">
                <span className="text-[10px] font-mono text-[#5C5C50] uppercase block">Alokasi Investasi</span>
                <span className="font-serif text-xl font-bold text-stone-900 mt-1 block">Rp1.500.000</span>
                <span className="text-[9.5px] font-mono text-[#5C5C50] mt-0.5 block">Logam Mulia & Reksadana</span>
                <div className="absolute right-4 top-4 bg-purple-50 text-purple-800 p-1.5 rounded-lg text-xs leading-none">
                  <PiggyBank className="w-3.5 h-3.5 text-purple-700" />
                </div>
              </div>

            </div>

            {/* Asymmetric layout showing Transactions & Savings Goals side-by-side */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              
              {/* Left Column: Recent mock transactions - 7 cols */}
              <div className="lg:col-span-7 space-y-4">
                <div className="flex items-center justify-between border-b border-[#E5E2D9] pb-2">
                  <span className="text-[11px] font-mono text-[#1E3E2E] font-bold uppercase tracking-wider">LOG TRANSAKSI TERAKHIR</span>
                  <span className="text-[10px] font-mono text-[#5C5C50]">Terintegrasi Real-time</span>
                </div>

                <div className="space-y-2.5 font-sans">
                  
                  {/* Tx 1 */}
                  <div className="p-3 bg-[#FAF9F5] border border-[#E5E2D9] rounded-xl flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center font-bold text-blue-700 text-xs">
                        In
                      </div>
                      <div>
                        <strong className="text-stone-900 text-xs block">Freelance Jasa Desain UI</strong>
                        <span className="text-[9.5px] font-mono text-stone-500">Kategori: Sampingan | Hari ini</span>
                      </div>
                    </div>
                    <span className="font-serif text-xs font-bold text-emerald-800">+Rp500.000</span>
                  </div>

                  {/* Tx 2 */}
                  <div className="p-3 bg-[#FAF9F5] border border-[#E5E2D9] rounded-xl flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-rose-100 flex items-center justify-center font-bold text-rose-700 text-xs">
                        Ex
                      </div>
                      <div>
                        <strong className="text-stone-900 text-xs block">Kopi Susu & Croissant</strong>
                        <span className="text-[9.5px] font-mono text-stone-500">Kategori: Makanan | Kemarin</span>
                      </div>
                    </div>
                    <span className="font-serif text-xs font-bold text-stone-900">-Rp45.000</span>
                  </div>

                  {/* Tx 3 */}
                  <div className="p-3 bg-[#FAF9F5] border border-[#E5E2D9] rounded-xl flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center font-bold text-amber-700 text-xs">
                        Ex
                      </div>
                      <div>
                        <strong className="text-stone-900 text-xs block">Bensin Pertamax Gojek</strong>
                        <span className="text-[9.5px] font-mono text-stone-500">Kategori: Transportasi | 2 hari lalu</span>
                      </div>
                    </div>
                    <span className="font-serif text-xs font-bold text-stone-900">-Rp25.000</span>
                  </div>

                </div>
              </div>

              {/* Right Column: Savings Target & Passive Bills tracker - 5 cols */}
              <div className="lg:col-span-5 bg-[#FAF9F5] p-5 rounded-2xl border border-[#E5E2D9] flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <span className="text-[10px] font-mono text-stone-500 uppercase font-semibold block tracking-wider">KONTROL TAGIHAN & TARGET</span>
                  
                  {/* Goal item */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs text-stone-800">
                      <span>🎯 Target Tabungan Liburan</span>
                      <strong className="font-mono">Rp4.500.000 sisa Rp2.000.000</strong>
                    </div>
                    <div className="w-full bg-[#E5E2D9] h-2 rounded-full overflow-hidden">
                      <div className="bg-[#1E3E2E] h-full" style={{ width: '55%' }}></div>
                    </div>
                  </div>

                  {/* Bill item */}
                  <div className="border-t border-[#E5E2D9] pt-3 flex justify-between items-center text-xs">
                    <div>
                      <span className="text-stone-500 text-[10px] uppercase block">TAGIHAN WAJIB MENDATANG</span>
                      <strong className="text-[#1E3E2E]">Internet Wifi IndiHome</strong>
                    </div>
                    <div className="text-right">
                      <span className="text-[10.5px] font-bold text-rose-700 block">Rp385.000</span>
                      <span className="text-[9px] font-mono text-stone-400 block">Jatuh Tempo: 12 hari lagi</span>
                    </div>
                  </div>
                </div>

                <div className="bg-[#1E3E2E]/5 border border-[#1E3E2E]/10 p-3 rounded-xl text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#1E3E2E] flex-none" />
                  <span className="text-[#1C1E20]">Evaluasi Tagihan: <strong>Saldo mencukupi</strong> untuk seluruh tagihan bulan ini.</span>
                </div>
              </div>

            </div>

          </div>
        </section>


        {/* SECTION 4: EXPLAINING AI DECISION SUPPORT */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center" id="welcome-ai-decision-section">
          {/* AI Decision Panel Illustration - 5 cols */}
          <div className="lg:col-span-5 bg-[#FCFAF6] border border-[#E0DBCF] p-6 rounded-3xl space-y-4 relative">
            <div className="absolute top-4 right-4 bg-[#1E3E2E] text-white text-[9px] font-mono px-2 py-0.5 rounded uppercase">HASIL PERTIMBANGAN</div>
            <span className="text-[10px] font-mono text-[#1E3E2E] font-bold tracking-wider block">CONTOH PERTIMBANGAN TIMBANGDULU</span>
            
            <div className="space-y-1.5">
              <h4 className="font-serif text-lg font-bold text-stone-900">Rencana Pembelian: Headset ANC</h4>
              <p className="text-[11px] font-mono text-stone-500">Estimasi Pengeluaran Tersier seharga Rp350.000</p>
            </div>

            <div className="space-y-2 text-xs border-y border-[#E5E2D9] py-3 text-stone-700 leading-relaxed font-sans">
              <p>📍 <strong>Saldo tersisa Anda saat ini:</strong> Rp3.245.000</p>
              <p>📈 <strong>Pagu Budget Belanja saat ini:</strong> Rp228.750/hari</p>
              <p>🧮 <strong>Setelah checkout barang ini, budget harian Anda sisa Rp157.900/hari</strong> selama 12 hari sisa bulan berjalan.</p>
            </div>

            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs space-y-1 text-amber-900">
              <strong className="flex items-center gap-1.5 font-serif font-bold text-amber-950">
                <Sparkles className="w-3.5 h-3.5 text-amber-800" />
                STATUS: Sebaiknya Ditunda / Waspada
              </strong>
              <p className="text-[11px] leading-relaxed">"Sisa budget harian Anda akan merosot tajam ke angka Rp157.900/hari. Walau saldo masih cukup, membeli barang ini sekarang berisiko menelantarkan tagihan Wi-Fi wajib Rp385.000 dalam 12 hari ke depan."</p>
            </div>

            <span className="text-[9px] font-mono text-stone-400 block text-center">Tekan 'ya catat' untuk mengkonfirmasi pembelian</span>
          </div>

          {/* AI Explanation text - 7 cols */}
          <div className="lg:col-span-7 space-y-5">
            <span className="text-[10px] font-mono text-[#1E3E2E] font-bold tracking-widest block uppercase">FITUR TIMBANGDULU</span>
            <h2 className="font-serif text-3xl font-bold tracking-tight text-stone-900 leading-tight">
              Bagaimana Asisten Mencegah Pengeluaran Impulsif Anda?
            </h2>
            <p className="text-sm text-[#5A5C55] leading-relaxed">
              Kami tidak semata-mata mencatat angka. Keunggulan utama kami adalah kemampuan evaluasi prediktif sebelum Anda bertransaksi—teknologi pengamanan <strong>TimbangDulu</strong> berbasis analisis asisten cerdas.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="space-y-1.5">
                <span className="font-serif text-sm font-bold text-[#1E3E2E] block">Akurasi Perhitungan Numerik</span>
                <p className="text-xs text-stone-500 leading-relaxed">Mengevaluasi sisa anggaran harian setelah dikurangi total tagihan aktif, sisa wishlist prioritasi, dan tabungan darurat.</p>
              </div>

              <div className="space-y-1.5">
                <span className="font-serif text-sm font-bold text-[#1E3E2E] block">Kontrol Konfirmasi Ganda</span>
                <p className="text-xs text-stone-500 leading-relaxed">Transaksi tidak otomatis terpotong saat dicek. Cerdas mengapungkan status 'Pending Decision' menunggu konfirmasi chat instan.</p>
              </div>

              <div className="space-y-1.5">
                <span className="font-serif text-sm font-bold text-[#1E3E2E] block">Rasionalitas & Humor Sentil</span>
                <p className="text-xs text-stone-500 leading-relaxed">Memberikan timbal balik ramah namun jujur dan humoris tentang prioritas realistik keuangan agar Anda terhindar dari defisit.</p>
              </div>

              <div className="space-y-1.5">
                <span className="font-serif text-sm font-bold text-[#1E3E2E] block">Analitis Masa depan</span>
                <p className="text-xs text-stone-500 leading-relaxed">Berdasarkan durasi hari sisa gajian bulanan sehingga penyerapan anggaran dapat ditekan sedini mungkin.</p>
              </div>
            </div>
          </div>
        </section>


        {/* SECTION 5: ONBOARDING FLOW */}
        <section className="space-y-10" id="welcome-onboarding-section">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <span className="text-[10px] font-mono text-[#1E3E2E] font-bold tracking-widest block uppercase">LIMA DETIK SETUP</span>
            <h2 className="font-serif text-3xl font-bold tracking-tight text-stone-900">Mulai dari Telegram, lanjut pantau di dashboard.</h2>
            <p className="text-sm text-[#5A5C55]">Hubungkan Telegram Bot, catat transaksi atau stok bahan lewat chat, lalu pantau semuanya di dashboard AturAja Kosanku.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 font-sans">
            
            {/* Step 1 */}
            <div className="bg-white p-5 border border-[#E5E2D9] rounded-2xl space-y-3 flex flex-col justify-between">
              <span className="text-sm font-serif font-bold text-[#1E3E2E] bg-[#F0ECE1] w-8 h-8 rounded-full flex items-center justify-center">1</span>
              <div>
                <strong className="text-stone-900 text-xs block font-semibold">Hubungkan Telegram Bot</strong>
                <p className="text-[#5A5C55] text-xs mt-1 leading-relaxed">Tautkan akun Telegram kamu ke AturAja Kosanku melalui kode pairing sederhana.</p>
              </div>
            </div>

            {/* Step 2 */}
            <div className="bg-white p-5 border border-[#E5E2D9] rounded-2xl space-y-3 flex flex-col justify-between">
              <span className="text-sm font-serif font-bold text-[#1E3E2E] bg-[#F0ECE1] w-8 h-8 rounded-full flex items-center justify-center">2</span>
              <div>
                <strong className="text-stone-900 text-xs block font-semibold">Kirim Perintah Lewat Chat</strong>
                <p className="text-[#5A5C55] text-xs mt-1 leading-relaxed">Ketik transaksi, bahan makanan, atau barang kos langsung dari Telegram.</p>
              </div>
            </div>

            {/* Step 3 */}
            <div className="bg-white p-5 border border-[#E5E2D9] rounded-2xl space-y-3 flex flex-col justify-between">
              <span className="text-sm font-serif font-bold text-[#1E3E2E] bg-[#F0ECE1] w-8 h-8 rounded-full flex items-center justify-center">3</span>
              <div>
                <strong className="text-stone-900 text-xs block font-semibold">Dashboard Terupdate Otomatis</strong>
                <p className="text-[#5A5C55] text-xs mt-1 leading-relaxed">Data pengeluaran, stok bahan, dan barang kos langsung tersinkron ke dashboard.</p>
              </div>
            </div>

            {/* Step 4 */}
            <div className="bg-white p-5 border border-[#E5E2D9] rounded-2xl space-y-3 flex flex-col justify-between">
              <span className="text-sm font-serif font-bold text-[#1E3E2E] bg-[#F0ECE1] w-8 h-8 rounded-full flex items-center justify-center">4</span>
              <div>
                <strong className="text-stone-900 text-xs block font-semibold">Dapatkan Rekomendasi Harian</strong>
                <p className="text-[#5A5C55] text-xs mt-1 leading-relaxed">Cek sisa budget, bahan hampir kedaluwarsa, dan resep dari stok yang tersedia.</p>
              </div>
            </div>

          </div>
        </section>


        {/* SECTION 6: TRUST ELEMENTS EXPLAINING PRIVACY */}
        <section className="bg-[#FAF9F5] border border-[#E5E2D9] rounded-3xl p-8 relative overflow-hidden" id="welcome-trust-section">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            
            <div className="md:col-span-8 space-y-4">
              <span className="text-[10px] font-mono text-[#1E3E2E] font-bold tracking-widest block uppercase">KEAMANAN DAN DATA</span>
              <h3 className="font-serif text-2xl font-bold tracking-tight text-stone-900">Komitmen Keamanan & Privasi AturAja</h3>
              <p className="text-xs text-stone-500 leading-relaxed max-w-2xl">
                Keuangan adalah topik yang sangat sensitif. Kami meyakini bahwa perlindungan data pengguna adalah komitmen moral mendasar, bukan sekadar pelengkap dokumen syarat ketentuan.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="flex gap-2.5 items-start text-xs">
                  <ShieldCheck className="w-4 h-4 text-[#1E3E2E] mt-0.5" />
                  <div>
                    <strong className="text-stone-900 font-serif block text-sm">Prinsip Keamanan Transaksi</strong>
                    <p className="text-[#5A5C55] mt-0.5 leading-relaxed text-[11px]">AturAja tidak meminta PIN, password m-banking, OTP, atau nomor kartu.</p>
                  </div>
                </div>

                <div className="flex gap-2.5 items-start text-xs">
                  <Lock className="w-4 h-4 text-[#1E3E2E] mt-0.5" />
                  <div>
                    <strong className="text-stone-900 font-serif block text-sm">Kontrol Penuh Pengguna</strong>
                    <p className="text-[#5A5C55] mt-0.5 leading-relaxed text-[11px]">Data transaksi dapat diekspor dan dihapus oleh pengguna kapan saja.</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="md:col-span-4 bg-[#FCFAF6] p-5 rounded-2xl border border-[#E9E5D9] space-y-4 text-center">
              <span className="text-[10px] font-mono text-[#5C5C50] uppercase block">PANDUAN BIJAK</span>
              <div className="font-serif text-lg font-bold text-[#1E3E2E]">"Keputusan Tetap di Tangan Anda."</div>
              <p className="text-[11.5px] text-[#5A5C55] leading-relaxed">
                AI membantu memberi pertimbangan finansial yang rasional, namun kendali mutlak atas setiap rupiah tetap berada sepenuhnya di bawah keputusan bijak Anda sendiri.
              </p>
              <div className="inline-flex items-center gap-1.5 font-mono text-[10px] text-emerald-800">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                <span>Sistem Pembukuan Mandiri</span>
              </div>
            </div>

          </div>
        </section>


        {/* FINAL CLOSING CTA FOOTER */}
        <div className="border-t border-[#E5E2D9] pt-12 flex flex-col sm:flex-row items-center justify-between gap-6" id="welcome-footer-panel">
          <div>
            <h4 className="font-serif text-lg font-bold text-stone-900">Mulai langkah finansial bijaksana Anda hari ini.</h4>
            <span className="text-xs text-stone-400 font-mono mt-0.5">AturAja Personal Assistant is licensed under Apache-2.0.</span>
          </div>

          <div className="flex gap-3">
            <button 
              onClick={onStartDemo}
              id="footer-start-demo"
              className="px-6 py-3 bg-[#1E3E2E] hover:bg-[#152D21] text-white rounded-xl text-xs font-semibold transition cursor-pointer"
            >
              Mulai Pakai Sekarang
            </button>
            <button 
              onClick={onNavigateToResources}
              id="footer-resources"
              className="px-6 py-3 bg-white border border-[#D1CDC0] hover:bg-[#F3EFF0] text-stone-800 rounded-xl text-xs font-semibold transition cursor-pointer"
            >
              Kelola Database
            </button>
          </div>
        </div>

      </div>

    </div>
  );
}
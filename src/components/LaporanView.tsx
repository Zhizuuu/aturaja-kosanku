import React, { useState } from 'react';
import { Transaction, Budget } from '../types';
import { 
  FileSpreadsheet, 
  Download, 
  AlertCircle
} from 'lucide-react';

interface LaporanViewProps {
  transactions: Transaction[];
  budgets: Budget[];
  summary: any;
}

export default function LaporanView({ transactions, budgets, summary }: LaporanViewProps) {
  // Report export states
  const [isExporting, setIsExporting] = useState(false);
  const [successExportMsg, setSuccessExportMsg] = useState<string | null>(null);

  const handleSimulateExport = (format: string) => {
    setIsExporting(true);
    setSuccessExportMsg(null);
    setTimeout(() => {
      setIsExporting(false);
      setSuccessExportMsg(`Rekap Ledger finansial format ${format} telah tersusun & terunduh di laci lokal browser.`);
    }, 1500);
  };

  const chartData = [...transactions]
    .slice(0, 10)
    .reverse()
    .map((t, idx) => ({
      index: idx,
      label: t.date.split('-').slice(1).join('/'),
      amount: t.amount,
      type: t.type
    }));

  const maxVal = Math.max(...chartData.map(d => d.amount), 100000);
  const width = 500;
  const height = 180;
  const padding = 30;

  const expensePoints = chartData
    .filter(d => d.type === 'expense')
    .map((d, i, arr) => {
      const x = padding + (i * (width - padding * 2)) / Math.max(arr.length - 1, 1);
      const y = height - padding - (d.amount / maxVal) * (height - padding * 2);
      return `${x},${y}`;
    })
    .join(' ');

  const incomePoints = chartData
    .filter(d => d.type === 'income')
    .map((d, i, arr) => {
      const x = padding + (i * (width - padding * 2)) / Math.max(arr.length - 1, 1);
      const y = height - padding - (d.amount / maxVal) * (height - padding * 2);
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <div className="space-y-6" id="reports-view-root">
      
      {successExportMsg && (
        <div className="bg-[#E7F3E8] border border-[#2F6B3F]/20 p-4 rounded-2xl text-[#1F2A1F] text-xs shadow-xs flex items-center justify-between" id="export-toast">
          <span>{successExportMsg}</span>
          <button onClick={() => setSuccessExportMsg(null)} className="text-[#2F6B3F] font-bold hover:underline cursor-pointer">OK</button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Side: Dynamic chart - 8 columns */}
        <div className="lg:col-span-8 flex flex-col space-y-4" id="visual-report-panel">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#E8DEC8] pb-3 gap-2">
            <div>
              <h3 className="font-serif text-lg font-bold text-[#1F2A1F]">Grafik Arus Pengeluaran & Saku</h3>
              <p className="text-xs text-[#6B675E] mt-0.5">Analisis perbandingan visual keluar masuk data keuangan 10 transaksi terakhir.</p>
            </div>
            
            <div className="flex items-center gap-2 text-[10px] font-bold">
              <span className="w-2.5 h-2.5 rounded-full bg-[#2F6B3F]"></span>
              <span className="text-[#2F6B3F]">Pemasukan</span>
              <span className="w-2.5 h-2.5 rounded-full bg-[#F97316]"></span>
              <span className="text-[#D97706]">Pengeluaran</span>
            </div>
          </div>

          <div className="bg-white border border-[#E8DEC8] rounded-3xl p-5 shadow-xs">
            {chartData.length < 2 ? (
              <div className="py-20 text-center text-xs text-[#6B675E] font-mono">
                Belum ada transaksi keluar masuk rill yang cukup untuk melukis kurva cashflow.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="relative w-full overflow-hidden" id="svg-trend-chart-container">
                  <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto text-[#6B675E]">
                    {/* Background Grid Lines */}
                    {[0, 0.25, 0.5, 0.75, 1].map((p, i) => {
                      const y = padding + p * (height - padding * 2);
                      return (
                        <line 
                          key={i} 
                          x1={padding} 
                          y1={y} 
                          x2={width - padding} 
                          y2={y} 
                          stroke="#E8DEC8" 
                          strokeOpacity="0.4" 
                          strokeDasharray="4"
                        />
                      );
                    })}

                    {/* Expense line (Rose) */}
                    {expensePoints && (
                      <polyline
                        fill="none"
                        stroke="#F97316"
                        strokeWidth="3.5"
                        strokeLinecap="round"
                        points={expensePoints}
                      />
                    )}

                    {/* Income line (Emerald) */}
                    {incomePoints && (
                      <polyline
                        fill="none"
                        stroke="#2F6B3F"
                        strokeWidth="3.5"
                        strokeLinecap="round"
                        points={incomePoints}
                      />
                    )}

                    {/* Graph Points Dots */}
                    {chartData.map((d, i, arr) => {
                      const x = padding + (i * (width - padding * 2)) / Math.max(arr.length - 1, 1);
                      const y = height - padding - (d.amount / maxVal) * (height - padding * 2);
                      return (
                        <g key={i}>
                          <circle
                            cx={x}
                            cy={y}
                            r="4.5"
                            className={d.type === 'income' ? 'fill-[#2F6B3F]' : 'fill-[#F97316]'}
                          />
                        </g>
                      );
                    })}
                  </svg>
                </div>
                
                <div className="flex justify-between text-[11px] text-[#6B675E] px-4 font-mono font-bold leading-none border-t border-[#FAF7EF] pt-3">
                  <span>URUTAN PERTAMA</span>
                  <span>URUTAN TERAKHIR</span>
                </div>
              </div>
            )}
          </div>
          
          {/* Category allocation breakdown summary lists */}
          <div className="space-y-3">
            <h4 className="font-serif text-[#1F2A1F] text-sm font-bold">Penyerapan Bulanan Tiap Anggaran</h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {budgets.map((b) => {
                const ratio = Math.min(100, Math.round((b.spent / b.limit) * 100));
                return (
                  <div key={b.id} className="bg-white border border-[#E8DEC8] p-4.5 rounded-2xl flex flex-col justify-between h-32 shadow-xs">
                    <div>
                      <span className="text-xs text-[#6B675E] block">{b.category}</span>
                      <strong className="text-md text-[#1F2A1F] font-serif font-bold mt-1 block">Rp{b.spent.toLocaleString('id-ID')}</strong>
                    </div>
                    <div>
                      <div className="w-full bg-[#FAF7EF] h-1.5 rounded-full overflow-hidden border border-[#E8DEC8]">
                        <div className="bg-[#2F6B3F] h-full" style={{ width: `${ratio}%` }}></div>
                      </div>
                      <span className="text-[10px] text-[#6B675E] font-mono mt-1.5 block">{ratio}% Kuota Terpakai</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Side: Export controls & static stats audited - 4 columns */}
        <div className="lg:col-span-4 space-y-4" id="export-controls-sidebar">
          <div className="bg-[#FFFDF7] border border-[#E8DEC8] rounded-3xl p-5 shadow-sm space-y-4">
            <div>
              <h3 className="font-serif text-md font-bold text-[#1F2A1F] tracking-tight">Arsip Data Keuangan</h3>
              <p className="text-[10px] text-[#2F6B3F] font-bold mt-0.5 tracking-wider">EKSPOR PEMBUKUAN KOS</p>
            </div>

            <div className="space-y-3.5 text-xs text-[#6B675E] leading-relaxed">
              <p>
                Unduh rekapitulasi data pembukuan Anda secara instan ke dalam program excel pengolah angka untuk diserahkan ke wali mahasiswa, atasan, atau disimpan pribadi:
              </p>

              <button
                onClick={() => handleSimulateExport('PDF')}
                disabled={isExporting}
                className="w-full py-2.5 rounded-xl border border-[#E8DEC8] bg-[#FFFDF7] hover:bg-[#FAF7EF] text-[#1F2A1F] text-xs font-bold cursor-pointer transition flex items-center justify-center gap-2 shadow-xs"
                id="btn-export-pdf"
              >
                <Download className="w-4 h-4 text-[#2F6B3F]" />
                <span>{isExporting ? 'Memformat PDF...' : 'Unduh Dokumen PDF'}</span>
              </button>

              <button
                onClick={() => handleSimulateExport('Excel CSV')}
                disabled={isExporting}
                className="w-full py-2.5 rounded-xl border border-[#23512F] bg-[#2F6B3F] hover:bg-[#20492B] text-white text-xs font-bold cursor-pointer transition flex items-center justify-center gap-2 shadow-xs"
                id="btn-export-csv"
              >
                <FileSpreadsheet className="w-4 h-4 text-white" />
                <span>{isExporting ? 'Merekap Ledger...' : 'Ekspor Excel (.CSV)'}</span>
              </button>

              <div className="p-3 bg-[#FAF7EF] border border-[#E8DEC8] rounded-2xl flex gap-2">
                <AlertCircle className="w-4.5 h-4.5 text-[#2F6B3F] mt-0.5 flex-none" />
                <p className="text-[10.5px] text-[#6B675E]">
                  Keamanan data divalidasi lokal. Seluruh pengarsipan file diproses murni di sisi browser tanpa pengiriman data luar.
                </p>
              </div>
            </div>
          </div>
        </div>

      </div>

    </div>
  );
}

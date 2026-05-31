import React, { useState, useRef, useEffect } from 'react';
import { 
  Send, 
  ShieldCheck, 
  HelpCircle, 
  CheckCheck
} from 'lucide-react';
import { ChatMessage } from '../types';

interface AsistenViewProps {
  messages: ChatMessage[];
  onSendMessage: (text: string) => Promise<void>;
  isTyping: boolean;
}

export default function AsistenView({ messages, onSendMessage, isTyping }: AsistenViewProps) {
  const [inputText, setInputText] = useState('');
  const [isDictionaryOpen, setIsDictionaryOpen] = useState(false);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  // Status Badge helper
  const getStatusBadge = (status?: string, isUser?: boolean) => {
    const effectiveStatus = status || (isUser ? 'terkirim' : 'dipahami');

    switch (effectiveStatus) {
      case 'waiting':
      case 'menunggu_konfirmasi':
        return (
          <span className="text-[9.5px] font-bold text-orange-600 bg-orange-50 px-2 py-0.5 rounded-full flex items-center gap-1 border border-orange-200 animate-pulse">
            <span className="w-1.5 h-1.5 rounded-full bg-orange-600 inline-block"></span>
            Menunggu konfirmasi
          </span>
        );
      case 'saved':
      case 'berhasil_dicatat':
        return (
          <span className="text-[9.5px] font-bold text-[#2F6B3F] bg-[#E7F3E8] px-2 py-0.5 rounded-full flex items-center gap-1 border border-[#2F6B3F]/15">
            <span>●</span> Berhasil dicatat
          </span>
        );
      case 'berhasil_dibatalkan':
        return (
          <span className="text-[9.5px] font-bold text-red-700 bg-red-50 px-2 py-0.5 rounded-full flex items-center gap-1 border border-red-200">
            <span>●</span> Berhasil dibatalkan
          </span>
        );
      case 'cancelled':
      case 'dibatalkan':
        return (
          <span className="text-[9.5px] font-bold text-[#6B675E] bg-[#FAF7EF] px-2 py-0.5 rounded-full flex items-center gap-1 border border-[#E8DEC8]">
            <span>●</span> Dibatalkan
          </span>
        );
      case 'gagal_proses':
        return (
          <span className="text-[9.5px] font-bold text-red-650 bg-red-50 px-2 py-0.5 rounded-full flex items-center gap-1 border border-red-200">
            <span>●</span> Gagal diproses
          </span>
        );
      case 'perlu_koreksi':
      case 'corrected':
        return (
          <span className="text-[9.5px] font-bold text-blue-650 bg-blue-50 px-2 py-0.5 rounded-full flex items-center gap-1 border border-blue-200">
            <span>●</span> Perlu koreksi
          </span>
        );
      case 'terkirim':
        return (
          <span className="text-[9px] font-bold text-[#2F6B3F]/70 bg-[#E7F3E8]/80 px-2 py-0.5 rounded-full">
            Terkirim
          </span>
        );
      case 'dipahami':
      case 'processed':
      default:
        return (
          <span className="text-[9px] font-bold text-[#2F6B3F] bg-[#E7F3E8] px-2 py-0.5 rounded-full">
            Dipahami
          </span>
        );
    }
  };

  // Safe WhatsApp-inspired renderer
  const formatWhatsAppText = (text: string) => {
    if (!text) return null;

    let processed = text.replace(/\*\*(.*?)\*\*/g, '*$1*');
    processed = processed.replace(/^[-\*]\s+/gm, '• ');
    processed = processed.replace(/^(?:#{1,6}\s+)(.*?)$/gm, '*$1*');

    const lines = processed.split('\n');

    return lines.map((line, lineIdx) => {
      if (!line.trim()) {
        return <div key={lineIdx} className="h-2" />;
      }

      const parts = line.split('*');
      return (
        <div key={lineIdx} className="text-xs leading-relaxed break-words text-left">
          {parts.map((part, partIdx) => {
            if (partIdx % 2 === 1) {
              return (
                <strong key={partIdx} className="font-bold text-[#2F6B3F]">
                  {part}
                </strong>
              );
            }

            const subParts = part.split('_');
            if (subParts.length > 1) {
              return subParts.map((subPart, subPartIdx) => {
                if (subPartIdx % 2 === 1) {
                  return (
                    <span key={subPartIdx} className="italic text-[#6B675E]">
                      {subPart}
                    </span>
                  );
                }
                return subPart;
              });
            }

            return part;
          })}
        </div>
      );
    });
  };

  // Preset commands
  const presetPrompts = [
    { label: 'Timbang Beli Sepatu', text: 'Saya ingin membeli sepatu seharga Rp500.000, apakah aman?' },
    { label: 'Beli Kopi Susu ☕', text: 'catat pengeluaran kopi susu 22000' },
    { label: 'Uang Saku Bulanan 🎒', text: 'catat pemasukan gaji bulanan 2500000' },
    { label: 'Kondisi Saku 💳', text: 'apakah kondisi keuangan saya saat ini aman sampai gajian?' },
    { label: 'Stok Bahan Makanan 🍳', text: 'apakah stok bumbu dapur saya masih aman?' },
    { label: 'Saran Hemat Belanja', text: 'berikan tips hemat belanja makanan minggu ini' }
  ];

  // Auto-scroll to end on new messages
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || isTyping) return;
    onSendMessage(inputText);
    setInputText('');
  };

  return (
    <div className={`grid grid-cols-1 ${isDictionaryOpen ? 'lg:grid-cols-12' : 'lg:grid-cols-1'} gap-6 text-left`} id="asisten-view-root">
      
      {/* Left Column: Chat UI panel */}
      <div className={`${isDictionaryOpen ? 'lg:col-span-8' : 'lg:col-span-12'} bg-white border border-[#E8DEC8] rounded-3xl overflow-hidden flex flex-col h-[650px] shadow-xs transition-all duration-300`} id="wa-chat-container">
        
        {/* Header */}
        <div className="bg-[#FFFDF7] px-5 py-4 border-b border-[#E8DEC8] flex items-center justify-between" id="wa-header">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="w-10 h-10 rounded-full bg-[#E7F3E8] border border-[#2F6B3F]/15 flex items-center justify-center text-[#2F6B3F] font-serif font-bold text-sm">
                TG
              </div>
              <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-[#2F6B3F] border-2 border-white"></span>
            </div>
            <div className="text-left">
              <div className="flex items-center gap-1.5">
                <h4 className="font-serif font-bold text-sm text-[#1F2A1F]">Asisten Telegram Kosanku</h4>
                <ShieldCheck className="w-4 h-4 text-[#2F6B3F]" />
              </div>
              <p className="text-[10px] text-[#2F6B3F] font-bold uppercase tracking-wider">AKTIF • didukung asisten ai</p>
            </div>
          </div>

          <div className="text-right flex-none">
            <span className="text-[10px] font-bold text-[#2F6B3F] bg-[#E7F3E8] px-2.5 py-1 rounded-xl">
              Mode Rekomendasi Belanja
            </span>
          </div>
        </div>

        {/* Chat Thread Messages Area */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#FAF7EF] relative overflow-x-hidden min-h-[300px]">
          {messages.map((m) => {
            const isUser = m.sender === 'user';
            
            if (!isUser) {
              const paragraphs = m.text.split('\n\n').map(p => p.trim()).filter(p => p.length > 0);
              
              return (
                <div key={m.id} className="flex flex-col space-y-1.5 items-start max-w-[70%] relative z-10 w-full" id={`chat-msg-${m.id}`}>
                  {paragraphs.map((para, paraIdx) => {
                    const isLastPara = paraIdx === paragraphs.length - 1;
                    return (
                      <div
                        key={paraIdx}
                        className="bg-white text-[#1F2A1F] rounded-2xl rounded-tl-none p-3.5 shadow-xs border border-[#E8DEC8] flex flex-col space-y-1.5 animate-fadeIn w-full"
                      >
                        {paraIdx === 0 && (
                          <div className="flex items-center justify-between gap-4 mb-1 border-b border-[#FAF7EF] pb-1 w-full">
                            <span className="text-[9.5px] text-[#2F6B3F] font-bold uppercase tracking-wider">
                              Asisten Finansial AI
                            </span>
                            {getStatusBadge(m.metadata?.status, false)}
                          </div>
                        )}
                        
                        <div className="space-y-1">{formatWhatsAppText(para)}</div>

                        {isLastPara && (
                          <div className="flex items-center justify-end gap-1 text-[9.5px] text-[#6B675E] font-mono mt-1 self-end">
                            <span>{m.timestamp || '11:45'}</span>
                            <CheckCheck className="w-3.5 h-3.5 text-[#2F6B3F]" />
                          </div>
                        )}
                      </div>
                    );
                  })}
                  
                  {/* Action buttons following AI recommendation */}
                  {m.metadata?.status === 'waiting' && (
                    <div className="flex flex-wrap gap-2 mt-1 px-3 py-2 bg-white border border-[#E8DEC8] rounded-2xl animate-fadeIn max-w-full">
                      {(m.metadata?.pendingActionType === 'emergency_fund_withdrawal' || m.metadata?.pendingActionType === 'savings_withdrawal') && (
                        <>
                          <button
                            type="button"
                            onClick={() => onSendMessage('ya')}
                            className="px-3.5 py-1.5 bg-[#2F6B3F] hover:bg-[#20492B] text-white rounded-lg text-xs font-bold shadow-xs transition cursor-pointer"
                          >
                            Ya, tarik saldo
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setInputText('tarik sebagian ');
                              const el = document.getElementById('wa-text-input-field');
                              if (el) el.focus();
                            }}
                            className="px-3.5 py-1.5 bg-white border border-[#E8DEC8] text-[#1F2A1F] rounded-lg text-xs font-bold shadow-xs transition cursor-pointer"
                          >
                            Tarik Sebagian
                          </button>
                          <button
                            type="button"
                            onClick={() => onSendMessage('batal')}
                            className="px-3.5 py-1.5 bg-red-50 text-red-700 border border-red-200 rounded-lg text-xs font-bold shadow-xs transition cursor-pointer"
                          >
                            Batal
                          </button>
                        </>
                      )}

                      {m.metadata?.pendingActionType === 'delete_transaction' && (
                        <>
                          <button
                            type="button"
                            onClick={() => onSendMessage('ya')}
                            className="px-3.5 py-1.5 bg-red-650 hover:bg-red-700 text-white rounded-lg text-xs font-bold shadow-xs transition cursor-pointer"
                          >
                            Ya, Hapuskan
                          </button>
                          <button
                            type="button"
                            onClick={() => onSendMessage('batal')}
                            className="px-3.5 py-1.5 bg-white border border-[#E8DEC8] text-[#6B675E] rounded-lg text-xs font-bold shadow-xs transition cursor-pointer"
                          >
                            Batal
                          </button>
                        </>
                      )}

                      {(m.metadata?.pendingActionType === 'purchase_evaluation' || !m.metadata?.pendingActionType) && (
                        <>
                          <button
                            type="button"
                            onClick={() => onSendMessage('catat')}
                            className="px-3.5 py-1.5 bg-[#2F6B3F] hover:bg-[#20492B] text-white rounded-lg text-xs font-bold shadow-xs transition cursor-pointer"
                          >
                            Catat Pengeluaran
                          </button>
                          <button
                            type="button"
                            onClick={() => onSendMessage('batal')}
                            className="px-3.5 py-1.5 bg-red-50 text-red-750 border border-red-200 rounded-lg text-xs font-bold shadow-xs transition cursor-pointer"
                          >
                            Tunda / Batal
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setInputText('ubah kategori jadi ');
                              const el = document.getElementById('wa-text-input-field');
                              if (el) el.focus();
                            }}
                            className="px-3.5 py-1.5 bg-white border border-[#E8DEC8] text-[#6B675E] rounded-lg text-xs font-bold shadow-xs transition cursor-pointer"
                          >
                            Ubah Kategori
                          </button>
                        </>
                      )}

                      {m.metadata?.pendingActionType === 'transaction_confirmation' && (
                        <>
                          <button
                            type="button"
                            onClick={() => onSendMessage('ya')}
                            className="px-3.5 py-1.5 bg-[#2F6B3F] hover:bg-[#20492B] text-white rounded-lg text-xs font-bold shadow-xs transition cursor-pointer"
                          >
                            Ya, Simpan Catatan
                          </button>
                          <button
                            type="button"
                            onClick={() => onSendMessage('batal')}
                            className="px-3.5 py-1.5 bg-white border border-[#E8DEC8] text-[#6B675E] rounded-lg text-xs font-bold shadow-xs transition cursor-pointer"
                          >
                            Batal
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <div
                key={m.id}
                className="flex justify-end animate-fadeIn relative z-10 w-full"
                id={`chat-msg-${m.id}`}
              >
                <div className="max-w-[60%] rounded-2xl p-3.5 space-y-1.5 shadow-xs flex flex-col bg-[#2F6B3F] text-white rounded-tr-none border border-[#23512F]">
                  <div className="flex items-center justify-between gap-4 mb-0.5">
                    <span className="text-[9.5px] text-[#E7F3E8] font-bold uppercase tracking-wider">
                      Anda (Anak Kos)
                    </span>
                    {getStatusBadge(m.metadata?.status, true)}
                  </div>

                  <div className="space-y-1.5 text-left text-white">{formatWhatsAppText(m.text)}</div>

                  <div className="flex items-center justify-end gap-1 text-[9.5px] text-[#E7F3E8]/80 font-mono mt-1 self-end">
                    <span>{m.timestamp || '11:45'}</span>
                  </div>
                </div>
              </div>
            );
          })}

          {isTyping && (
            <div className="flex justify-start animate-pulse" id="typing-loader">
              <div className="bg-white text-[#1F2A1F] rounded-2xl rounded-tl-none px-4 py-3.5 border border-[#E8DEC8] flex items-center gap-2">
                <div className="flex space-x-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-[#2F6B3F] animate-bounce"></div>
                  <div className="w-1.5 h-1.5 rounded-full bg-[#2F6B3F] animate-bounce"></div>
                  <div className="w-1.5 h-1.5 rounded-full bg-[#2F6B3F] animate-bounce"></div>
                </div>
                <span className="text-xs font-bold text-[#6B675E] text-[10.5px]">Asisten AI sedang menghitung saku...</span>
              </div>
            </div>
          )}

          <div ref={chatBottomRef}></div>
        </div>

        {/* Pill preset choices for fast execution */}
        <div className="bg-[#FFFDF7] py-3.5 px-4 border-t border-[#E8DEC8] space-y-1.5 text-left">
          <span className="text-[9px] text-[#2F6B3F] uppercase tracking-wider block font-bold">
            💡 Pertanyaan Rekomendasi (Klik untuk Mengirim):
          </span>
          <div className="flex flex-wrap gap-1.5">
            {presetPrompts.map((p, i) => (
              <button
                key={i}
                disabled={isTyping}
                onClick={() => onSendMessage(p.text)}
                className="px-2.5 py-1.5 rounded-full text-[11px] bg-white border border-[#E8DEC8] text-[#6B675E] hover:text-[#2F6B3F] hover:border-[#2F6B3F] cursor-pointer disabled:opacity-40 transition max-w-full truncate font-medium"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Message Input submit bar */}
        <form onSubmit={handleSubmit} className="p-3.5 bg-[#FFFDF7] border-t border-[#E8DEC8] flex items-center gap-2.5" id="wa-input-bottom">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            disabled={isTyping}
            placeholder={isTyping ? "Sedang meninjau belanjaan..." : "Ketik instruksi belanja (cth: 'catat pecel ayam 15000')..."}
            className="flex-1 px-4 py-3 rounded-xl bg-white border border-[#E8DEC8] text-[#1F2A1F] placeholder-[#6B675E]/40 text-xs focus:outline-none focus:border-[#2F6B3F]"
            id="wa-text-input-field"
          />
          
          <button
            type="submit"
            disabled={!inputText.trim() || isTyping}
            className="bg-[#2F6B3F] hover:bg-[#20492B] disabled:opacity-50 text-white rounded-xl p-3 flex items-center justify-center transition cursor-pointer flex-none shadow-xs"
            id="btn-wa-submit-msg"
          >
            <Send className="w-4 h-4 text-white" />
          </button>
        </form>

      </div>

      {/* Right Column: Information & help handbook */}
      <div className={`${isDictionaryOpen ? 'lg:col-span-4' : 'lg:col-span-12'} space-y-4`} id="asisten-handbook-container">
        <div className="bg-[#FFFDF7] border border-[#E8DEC8] rounded-3xl p-5 shadow-sm space-y-4 text-left">
          <button
            onClick={() => setIsDictionaryOpen(!isDictionaryOpen)}
            className="w-full flex items-center justify-between text-left focus:outline-none cursor-pointer group"
          >
            <div>
              <h3 className="font-serif text-lg font-bold text-[#1F2A1F] tracking-tight">Pedoman Perintah Chat</h3>
              <p className="text-[10px] text-[#2F6B3F] font-bold mt-0.5 uppercase tracking-wider">
                {isDictionaryOpen ? 'Klik untuk Menutup Kamus' : 'Klik untuk Membuka Kamus'}
              </p>
            </div>
            <span className="text-[#2F6B3F] group-hover:text-[#20492B] font-bold transition-transform duration-200">
              {isDictionaryOpen ? '▲' : '▼'}
            </span>
          </button>

          {isDictionaryOpen && (
            <div className="space-y-3 text-xs text-[#6B675E] leading-relaxed animate-fadeIn mt-2">
              <p>
                Asisten AI membaca instruksi teks murni untuk langsung mencatat transaksi finansial Anda menggunakan Gemini AI secara instan:
              </p>

              <div className="p-3 bg-white border border-[#E8DEC8] rounded-2xl space-y-2">
                <span className="text-[10px] text-[#2F6B3F] font-bold uppercase tracking-wider block">1. Mencatat Transaksi Keluar</span>
                <p className="text-[11px] leading-relaxed text-[#6B675E]">
                  Ketikkan nama pengeluaran diikuti besaran harganya.
                  <code className="block bg-[#FAF7EF] p-2 mt-1.5 text-[#2F6B3F] font-mono text-[10px] rounded-lg border border-[#E8DEC8]">
                    "catat makan siang warteg 18000"
                  </code>
                </p>
              </div>

              <div className="p-3 bg-white border border-[#E8DEC8] rounded-2xl space-y-2">
                <span className="text-[10px] text-[#2F6B3F] font-bold uppercase tracking-wider block">2. Mencatat Dana Masuk</span>
                <p className="text-[11px] leading-relaxed text-[#6B675E]">
                  Sebutkan keyword seperti 'terima' atau 'pemasukan'.
                  <code className="block bg-[#FAF7EF] p-2 mt-1.5 text-[#2F6B3F] font-mono text-[10px] rounded-lg border border-[#E8DEC8]">
                    "tadi dapet kiriman bulanan 1500000"
                  </code>
                </p>
              </div>

              <div className="p-3 bg-white border border-[#E8DEC8] rounded-2xl space-y-2">
                <span className="text-[10px] text-[#2F6B3F] font-bold uppercase tracking-wider block">3. Pertimbangan TimbangDulu</span>
                <p className="text-[11px] leading-relaxed text-[#6B675E]">
                  Konsultasikan kelayakan rencana checkout belanja Anda.
                  <code className="block bg-[#FAF7EF] p-2 mt-1.5 text-[#2F6B3F] font-mono text-[10px] rounded-lg border border-[#E8DEC8]">
                    "mau jajan kopi starbucks 60rb aman gak?"
                  </code>
                </p>
              </div>

              <div className="p-3 bg-white border border-[#E8DEC8] rounded-2xl space-y-2">
                <span className="text-[10px] text-orange-600 font-bold uppercase tracking-wider block">4. Konfirmasi Gantung</span>
                <p className="text-[11px] leading-relaxed text-[#6B675E]">
                  Ketik "ya", "catat", atau "simpan" untuk mengizinkan asisten menyimpan data yang belum terkonfirmasi.
                </p>
              </div>

              <div className="p-3.5 bg-[#FAF7EF] border border-[#E8DEC8] rounded-2xl text-[11px] text-[#6B675E] flex gap-2">
                <HelpCircle className="w-5 h-5 text-[#2F6B3F] mt-0.5 flex-none" />
                <p className="leading-relaxed">
                  Asisten akan menelaah limit saku bulanan, tanggungan kos, dan celengan aktif sebelum memberikan verdict/saran yang objektif.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

    </div>
  );
}

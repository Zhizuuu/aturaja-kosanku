import React, { useState, useEffect, useRef } from 'react';
import { TelegramConnection } from '../types';
import { Send, Smartphone, ShieldCheck, RefreshCw, KeyRound, Radio, Bot, User, CheckCircle } from 'lucide-react';

interface Props {
  connections: TelegramConnection[];
  pairingCode: string;
  onRefresh: () => Promise<void>;
  showToast: (msg: string) => void;
}

interface SimulatedMessage {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  timestamp: string;
}

function parseBotMessageButtons(text: string) {
  const buttonRegex = /\[(.*?)\]/g;
  const buttons: string[] = [];
  let match;
  while ((match = buttonRegex.exec(text)) !== null) {
    buttons.push(match[1]);
  }
  
  const cleanLines = text.split('\n').filter(line => {
    const trimmed = line.trim();
    return !(trimmed.startsWith('[') && trimmed.endsWith(']'));
  });
  const cleanText = cleanLines.join('\n').trim();
  
  return { cleanText, buttons };
}

export default function TelegramBotView({ connections, pairingCode, onRefresh, showToast }: Props) {
  const [botToken, setBotToken] = useState('');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [isConfiguringWeb, setIsConfiguringWeb] = useState(false);

  // Simulator states
  const [inputText, setInputText] = useState('');
  const [simulatedMessages, setSimulatedMessages] = useState<SimulatedMessage[]>([
    {
      id: 'ts-init',
      sender: 'bot',
      text: '🤖 Halo! Saya Asisten Telegram Bot AturAja!\n\nSaya di sini untuk membantu Anda mencatat pengeluaran, pemasukan, mengonfirmasi belanja, menambah stok dapur serta inventaris kos langsung via Telegram.\n\n⚠️ STATUS: Akun Anda saat ini belum dikaitkan. Silakan kaitkan dengan mengirimkan perintah pairing berikut ke obrolan ini:\n\nFormat:\n`/connect KOS-48291`',
      timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [isBotResponding, setIsBotResponding] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Sync with server simulator logs if they exist
    const fetchSimMessages = async () => {
      try {
        const res = await fetch('/api/telegram/messages');
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.messages.length > 0) {
            setSimulatedMessages(data.messages);
          }
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchSimMessages();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [simulatedMessages, isBotResponding]);

  const activeConnection = connections.find(c => c.status === 'connected');

  const handleConfigureWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!botToken) {
      showToast('Masukan token bot terlebih dahulu!');
      return;
    }

    try {
      setIsConfiguringWeb(true);
      const res = await fetch('/api/telegram/set-webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ botToken, webhookUrl })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        showToast('Webhook berhasil dipasang! Bot Telegram Anda siap merespon secara real-time.');
      } else {
        showToast(data.error || 'Setup webhook gagal. Periksa token.');
      }
    } catch (err) {
      console.error(err);
      showToast('Gagal terhubung dengan server Telegram.');
    } finally {
      setIsConfiguringWeb(false);
    }
  };

  const handleSimulateMessageSubmit = async (e?: React.FormEvent, customText?: string) => {
    if (e) e.preventDefault();
    const txt = customText || inputText;
    if (!txt.trim()) return;

    setInputText('');
    setIsBotResponding(true);

    try {
      const res = await fetch('/api/telegram/send-message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: txt,
          username: activeConnection ? activeConnection.username : 'anak_kos_premium',
          chatId: activeConnection ? activeConnection.chatId : 'ts-chat-819213'
        })
      });

      if (!res.ok) throw new Error('Simulation dispatch failed');
      const data = await res.json();
      
      if (data.success) {
        setSimulatedMessages(data.simulatedMessages);
        await onRefresh(); // Refresh global data state since transactions/ingredients may have been added!
      }
    } catch (err) {
      console.error(err);
      showToast('Simulator gagal tersambung ke port local API.');
    } finally {
      setIsBotResponding(false);
    }
  };

  const simulatedChips = [
    { label: 'Pairing Bot 🚀', text: '/connect KOS-48291' },
    { label: 'Beli Mie Goreng 🍜', text: 'beli mie goreng 12000' },
    { label: 'Pemasukan Bulanan 💸', text: 'pemasukan bulanan 1500000' },
    { label: 'Tambah Telur 🍳', text: 'tambah bahan Telur Ayam 6 butir' },
    { label: 'Tambah Barang 📦', text: 'tambah barang Teko Air Cosmos 1' },
    { label: 'Cek Expired ⏳', text: 'cek bahan' },
    { label: 'Buat Resep AI 🥘', text: 'buat resep' },
    { label: 'Sisa Saldo 💳', text: 'saldo' },
    { label: 'Batal Terakhir ❌', text: 'batal' }
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-left" id="telegram-bot-view-layout">
      
      {/* LEFT COLUMN: CONNECTION STATE & PROMPTS SETUP */}
      <div className="lg:col-span-5 space-y-6">
        
        {/* PARING CODE CARD */}
        <div className="bg-white border border-gray-100 p-6 rounded-3xl space-y-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-green-50 rounded-xl flex items-center justify-center text-green-700 border border-green-100">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-sans text-sm font-bold text-gray-900 uppercase tracking-wider">Integrasi Telegram Bot</h4>
              <p className="text-[11px] text-gray-500">Atur pengeluaran, bahan makanan, dan stok kos langsung dari HP Anda.</p>
            </div>
          </div>

          <div className="space-y-4 pt-2">
            {activeConnection ? (
              <div className="bg-green-50 border border-green-100 p-4 rounded-2xl flex items-start gap-3 text-left">
                <CheckCircle className="w-5 h-5 text-green-700 mt-0.5 flex-none" />
                <div className="text-xs">
                  <h5 className="font-bold text-gray-900">Bot Telegram Terhubung!</h5>
                  <p className="text-gray-600 mt-1">
                    Username: <b className="text-green-700">@{activeConnection.username}</b>
                  </p>
                  <p className="text-gray-600 mt-1.5 leading-relaxed">
                    Kamar kosan Anda kini sinkron secara instan. Silakan kirimkan instruksi pencatatan atau request resep langsung dari chat handler.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-3.5">
                <div className="bg-gray-50 border border-gray-100 p-4 rounded-2xl text-xs space-y-2.5 text-gray-600">
                  <h5 className="font-bold text-gray-900">Instruksi Pengkaitan:</h5>
                  <ol className="list-decimal list-inside space-y-1.5 leading-relaxed">
                    <li>Buka aplikasi Telegram di HP Anda.</li>
                    <li>Cari akun bot resmi AturAja Kosanku atau klik simulator di samping kanan.</li>
                    <li>Kirimkan baris instruksi pairing di bawah ini:</li>
                  </ol>
                </div>

                <div className="bg-white border border-gray-200 p-4 rounded-2xl flex flex-col items-center justify-center space-y-2 text-center">
                  <span className="text-[10px] text-gray-500 uppercase font-bold tracking-widest">KODE KONEKSI ANDA</span>
                  <span className="text-2xl font-mono font-bold text-green-700 tracking-wider">
                    {pairingCode}
                  </span>
                  <p className="text-[9.5px] text-gray-500 max-w-xs leading-normal">
                    Kode verifikasi unik satu kali pakai untuk menautkan HP Anda dengan profil kosan ini.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* WEBHOOK CUSTOM CONFIG CARD */}
        <div className="bg-white border border-gray-100 p-6 rounded-3xl space-y-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gray-50 rounded-xl flex items-center justify-center text-gray-700 border border-gray-100">
              <KeyRound className="w-5 h-5 text-gray-700" />
            </div>
            <div>
              <h4 className="font-sans text-sm font-bold text-gray-900 uppercase tracking-wider">Kredensial Telegram Bot</h4>
              <p className="text-[11px] text-gray-500">Gunakan Token Bot Telegram pribadi milik Anda sendiri.</p>
            </div>
          </div>

          <form onSubmit={handleConfigureWebhook} className="space-y-4 pt-1.5 text-left">
            <div className="space-y-1.5 text-xs text-gray-900">
              <label className="text-[10px] text-indigo-600 font-bold block uppercase">Token Bot Telegram</label>
              <input
                type="text"
                placeholder="cth: 123456:ABC-DEF1234..."
                value={botToken}
                onChange={(e) => setBotToken(e.target.value)}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-xs text-gray-900 focus:outline-none focus:border-indigo-500 font-mono placeholder-gray-400"
              />
            </div>

            <div className="space-y-1.5 text-xs text-gray-900">
              <label className="text-[10px] text-indigo-600 font-bold block uppercase font-sans">Custom Webhook Url (Opsional)</label>
              <input
                type="text"
                placeholder="Kosongkan jika ingin memakai proxy default"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-xs text-gray-900 focus:outline-none focus:border-indigo-500 font-mono placeholder-gray-400"
              />
            </div>

            <button
              type="submit"
              disabled={isConfiguringWeb}
              className="w-full bg-indigo-600 text-white py-2.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer shadow-sm hover:bg-indigo-700"
            >
              <Radio className="w-4 h-4 text-white" />
              {isConfiguringWeb ? 'Menghubungkan Token...' : 'Tautkan Token Bot Custom'}
            </button>
          </form>
        </div>

      </div>

      {/* RIGHT COLUMN: INTERACTIVE TELEGRAM BOT SIMULATOR */}
      <div className="lg:col-span-7 flex flex-col bg-[#FFFDF7] border border-[#E8DEC8] rounded-3xl h-[620px] overflow-hidden shadow-xs" id="telegram-simulator-widget">
        
        {/* SIMULATOR BOT HEADER */}
        <div className="bg-white border-b border-[#E8DEC8] p-4 flex items-center justify-between flex-none">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#E7F3E8] border border-[#2F6B3F]/10 rounded-full flex items-center justify-center text-[#2F6B3F] font-bold">
              <Bot className="w-5 h-5 text-[#2F6B3F]" />
            </div>
            <div className="text-left">
              <div className="flex items-center gap-1.5">
                <h4 className="text-xs font-bold font-sans text-[#1F2A1F]">Sandbox Simulator Telegram AturAja</h4>
                <span className="w-1.5 h-1.5 bg-[#2F6B3F] rounded-full animate-pulse"></span>
              </div>
              <span className="text-[10px] text-[#6B675E] font-mono">Coba perintah Telegram sebelum terhubung ke bot asli.</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-[9px] font-bold text-[#2F6B3F] bg-[#E7F3E8] px-2.5 py-1 rounded-lg border border-[#2F6B3F]/15">
            <ShieldCheck className="w-4 h-4 text-[#2F6B3F]" />
            <span>Mode Simulasi Aktif</span>
          </div>
        </div>

        {/* MIDDLE CHAT LOG WINDOW */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#FAF7EF]" id="simulated-chat-window">
          {simulatedMessages.map((msg) => {
            const isUser = msg.sender === 'user';
            const { cleanText, buttons } = isUser ? { cleanText: msg.text, buttons: [] as string[] } : parseBotMessageButtons(msg.text);

            return (
              <div 
                key={msg.id} 
                className={`flex flex-col gap-1 max-w-[85%] ${msg.sender === 'user' ? 'ml-auto items-end' : 'items-start'}`}
              >
                <div className={`flex items-start gap-2.5 ${msg.sender === 'user' ? 'flex-row-reverse' : ''}`}>
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-none shadow-xs ${
                    msg.sender === 'user' ? 'bg-[#2F6B3F] text-white' : 'bg-white text-[#6B675E] border border-[#E8DEC8]'
                  }`}>
                    {msg.sender === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                  </div>

                  <div className={`p-3.5 rounded-2xl text-xs leading-relaxed shadow-xs font-sans whitespace-pre-wrap text-left ${
                    msg.sender === 'user' 
                      ? 'bg-[#2F6B3F] text-white rounded-tr-none font-medium' 
                      : 'bg-white text-[#1F2A1F] rounded-tl-none border border-[#E8DEC8]'
                  }`}>
                    {cleanText}
                    
                    <span className={`text-[8px] font-mono block text-right mt-1.5 ${
                      msg.sender === 'user' ? 'text-white/60' : 'text-[#6B675E]'
                    }`}>
                      {msg.timestamp}
                    </span>
                  </div>
                </div>

                {!isUser && buttons.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-1 ml-10">
                    {buttons.map((btn, bIdx) => (
                      <button
                        key={bIdx}
                        type="button"
                        onClick={() => handleSimulateMessageSubmit(undefined, btn)}
                        className="text-[10px] font-sans font-medium px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 hover:border-emerald-300 transition duration-150 shadow-xs cursor-pointer"
                      >
                        {btn}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {isBotResponding && (
            <div className="flex items-center gap-2 text-[#6B675E] text-[10px] font-mono animate-pulse">
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#2F6B3F]" />
              <span>Memproses data & resep dari server Kosanku...</span>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* CONNECTOR CHIPS FOR QUICK-TEST */}
        <div className="bg-white border-t border-[#E8DEC8] p-3 flex-none space-y-2 text-left">
          <span className="text-[8.5px] font-bold uppercase text-[#6B675E] block tracking-wide">
            ⚡ Klik Tombol Pintas untuk Simulasi Cepat:
          </span>
          <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
            {simulatedChips.map((chip, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleSimulateMessageSubmit(undefined, chip.text)}
                className="text-[9.5px] font-mono font-bold bg-[#FAF7EF] border border-[#E8DEC8] hover:border-[#2F6B3F] text-[#6B675E] hover:text-[#1F2A1F] px-2.5 py-1.5 rounded-lg transition duration-150 cursor-pointer"
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>

        {/* INPUT FORM FIELD */}
        <form onSubmit={handleSimulateMessageSubmit} className="bg-white border-t border-[#E8DEC8] p-3 flex items-center gap-2 flex-none">
          <input
            type="text"
            placeholder="Ketik perintah simulator Telegram di sini..."
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            disabled={isBotResponding}
            className="flex-1 bg-[#FAF7EF] border border-[#E8DEC8] rounded-xl px-4 py-3 text-xs text-[#1F2A1F] focus:outline-none focus:border-[#2F6B3F] transition"
          />
          <button
            type="submit"
            disabled={isBotResponding || !inputText.trim()}
            className="w-10 h-10 bg-[#2F6B3F] hover:bg-[#20492B] disabled:bg-stone-100 disabled:text-stone-300 flex items-center justify-center text-white rounded-xl transition duration-150 flex-none cursor-pointer"
          >
            <Send className="w-4 h-4 text-white" />
          </button>
        </form>

      </div>

    </div>
  );
}

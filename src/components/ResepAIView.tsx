import React, { useState } from 'react';
import { Recipe, BahanMakanan } from '../types';
import {
  ChefHat,
  CookingPot,
  Loader2,
  Sparkles,
  BookOpen,
  Heart,
  ChevronDown,
  ChevronUp,
  CheckCircle,
  Clock,
  Users,
  Copy,
  AlertTriangle,
  Eye,
  EyeOff,
  X,
  Flame,
  Wrench
} from 'lucide-react';

interface Props {
  recipes: Recipe[];
  bahanMakanan: BahanMakanan[];
  onRefresh: () => Promise<void>;
  showToast: (msg: string) => void;
}

export default function ResepAIView({ recipes, bahanMakanan, onRefresh, showToast }: Props) {
  const [activeTab, setActiveTab] = useState<'generate' | 'saved'>('generate');
  const [cookingMode, setCookingMode] = useState('Semua Alat Kos');
  const [extraInput, setExtraInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedRecipes, setGeneratedRecipes] = useState<Recipe[]>([]);

  // Expanded card tracking
  const [expandedRecipes, setExpandedRecipes] = useState<Record<string, boolean>>({});
  // Prep items checklist state
  const [checkedPrepItems, setCheckedPrepItems] = useState<Record<string, Record<number, boolean>>>({});

  const togglePrepItem = (recipeTitle: string, index: number) => {
    setCheckedPrepItems(prev => {
      const current = prev[recipeTitle] || {};
      return {
        ...prev,
        [recipeTitle]: {
          ...current,
          [index]: !current[index]
        }
      };
    });
  };

  const getIngredientStockDetails = (name: string) => {
    if (!name) return undefined;
    const match = bahanMakanan.find(
      (bm) => {
        if (!bm || !bm.name) return false;
        const bmName = bm.name.toLowerCase();
        const searchName = name.toLowerCase();
        return (
          bmName === searchName ||
          bmName.includes(searchName) ||
          searchName.includes(bmName)
        );
      }
    );
    return match;
  };

  const formatNutritionValObj = (type: 'calories' | 'protein' | 'carbs' | 'fat' | 'fiber' | 'sodium', val: string | number | undefined) => {
    const fallbacks = {
      calories: '240 kkal',
      protein: '6 g',
      carbs: '38 g',
      fat: '7 g',
      fiber: '2 g',
      sodium: '450 mg'
    };
    const defaultUnit = {
      calories: 'kkal',
      protein: 'g',
      carbs: 'g',
      fat: 'g',
      fiber: 'g',
      sodium: 'mg'
    }[type];

    if (val === undefined || val === null || val === '' || String(val).toLowerCase().trim() === '-') {
      return '±' + fallbacks[type];
    }

    let cleaned = String(val).trim();
    if (cleaned.startsWith('±')) {
      cleaned = cleaned.substring(1).trim();
    }
    // Remove trailing units
    cleaned = cleaned.replace(/(kkal|kcal|g|mg|Kcal|Kkkal|calories|cal|gram|sodium|carbs|fat|protein|fiber)$/i, '').trim();

    if (!cleaned || isNaN(Number(cleaned.replace(/[^\d.-]/g, '')))) {
      return '±' + fallbacks[type];
    }
    return `±${cleaned} ${defaultUnit}`;
  };

  const getFormattedTips = (kosTips: string) => {
    const parsed = kosTips ? kosTips.split(/[.\n;]/).map(t => t.trim()).filter(t => t.length > 6) : [];
    const defaultTips = [
      'Simpan sisa bumbu kering di wadah tertutup agar tidak lembap.',
      'Jika sayur sudah berlendir atau berbau asam, jangan digunakan.',
      'Tambahkan telur jika ingin versi lebih kenyang dan tinggi protein.'
    ];
    
    const merged = [...parsed];
    for (const dt of defaultTips) {
      if (merged.length >= 3) break;
      // Avoid duplicates
      if (!merged.some(v => (v || '').toLowerCase().includes(dt.substring(0, 10).toLowerCase()))) {
        merged.push(dt);
      }
    }
    return merged.slice(0, 3);
  };

  const getRecipeSuitabilityBadges = (recipe: Recipe) => {
    const badges: string[] = [];
    if (!recipe) return ['Hemat anak kos'];

    const diff = (recipe.difficulty || 'mudah').toLowerCase();
    const cMode = (recipe.cookingMode || 'kompor').toLowerCase();
    const cTime = (recipe.cookingTime || '').toLowerCase();
    const lowTitle = (recipe.title || '').toLowerCase();
    const lowDesc = (recipe.description || '').toLowerCase();

    // 1. Hemat anak kos
    if (
      diff.includes('mudah') ||
      JSON.stringify(recipe).toLowerCase().includes('hemat') ||
      JSON.stringify(recipe).toLowerCase().includes('murah')
    ) {
      badges.push('Hemat anak kos');
    }

    // 2. Tanpa kompor
    if (cMode.includes('rice cooker') || cMode.includes('tanpa') || cMode.includes('dingin')) {
      badges.push('Tanpa kompor');
    }

    // 3. Masak cepat
    const timeNum = parseInt(cTime.replace(/[^\d]/g, '')) || 0;
    if (timeNum > 0 && timeNum <= 15) {
      badges.push('Masak cepat');
    }

    // 4. Minim alat
    if (
      (recipe.toolsNeeded && recipe.toolsNeeded.length <= 1) ||
      cMode.includes('tanpa') ||
      cMode.includes('rice cooker')
    ) {
      badges.push('Minim alat');
    }

    // 5. Pakai bahan segera
    const expiringIngredients = getExpiringSoonIngredients(recipe.ingredientsUsed || []);
    if (expiringIngredients.length > 0) {
      badges.push('Pakai bahan segera');
    }

    // 6. Cocok untuk sarapan
    if (
      lowTitle.includes('sarapan') ||
      lowTitle.includes('roti') ||
      lowTitle.includes('telur') ||
      lowTitle.includes('pagi') ||
      lowDesc.includes('sarapan') ||
      lowDesc.includes('roti') ||
      lowDesc.includes('pagi')
    ) {
      badges.push('Cocok untuk sarapan');
    }

    // 7. Cocok untuk akhir bulan
    if (
      lowTitle.includes('indomie') ||
      lowTitle.includes('mie') ||
      lowTitle.includes('sederhana') ||
      lowDesc.includes('indomie') ||
      lowDesc.includes('akhir bulan') ||
      lowDesc.includes('darurat')
    ) {
      badges.push('Cocok untuk akhir bulan');
    }

    // Fallback
    if (badges.length === 0) {
      badges.push('Hemat anak kos');
    }

    return badges;
  };

  const toggleExpandRecipe = (recipeId: string) => {
    setExpandedRecipes((prev) => ({
      ...prev,
      [recipeId]: !prev[recipeId],
    }));
  };

  // Helper to check expiring-soon ingredients used in recipe
  const getExpiringSoonIngredients = (recipeIngredientsUsed: string[]) => {
    if (!recipeIngredientsUsed) return [];
    return recipeIngredientsUsed.filter((name) => {
      if (!name) return false;
      const match = bahanMakanan.find(
        (bm) => {
          if (!bm || !bm.name) return false;
          const bmName = bm.name.toLowerCase();
          const targetName = name.toLowerCase();
          return bmName.includes(targetName) || targetName.includes(bmName);
        }
      );
      return match && match.status === 'Segera Dipakai';
    });
  };

  // Helper to copy complete structured instructions to clipboard
  const handleCopyRecipe = (recipe: Recipe) => {
    try {
      let text = `🍳 *RESEP KOSANKU: ${recipe.title.toUpperCase()}*\n`;
      text += `_${recipe.description}_\n\n`;

      if (recipe.whySuitable) text += `💡 *Kenapa Cocok:* ${recipe.whySuitable}\n`;
      if (recipe.cookingMode) text += `⚙️ *Mode Masak:* ${recipe.cookingMode}\n`;
      if (recipe.cookingTime) text += `⏱️ *Waktu:* ${recipe.cookingTime}\n`;
      if (recipe.portion) text += `🍽️ *Porsi:* ${recipe.portion}\n`;

      if (recipe.toolsNeeded && recipe.toolsNeeded.length > 0) {
        text += `\n🛠️ *Alat yang Dibutuhkan:* ${recipe.toolsNeeded.join(', ')}\n`;
      }

      text += `\n🛒 *Bahan Utama:* \n${recipe.ingredientsUsed.map((i) => `- ${i}`).join('\n')}\n`;

      if (recipe.spicesUsed && recipe.spicesUsed.length > 0) {
        text += `\nSalt & Seasonings / Bumbu:\n${recipe.spicesUsed.map((s) => `- ${s}`).join('\n')}\n`;
      }

      if (recipe.optionalIngredients && recipe.optionalIngredients.length > 0) {
        text += `\n🌿 *Bahan Opsional:* \n${recipe.optionalIngredients.map((o) => `- ${o}`).join('\n')}\n`;
      }

      if (recipe.preparationSteps && recipe.preparationSteps.length > 0) {
        text += `\n📋 *Persiapan Sebelum Masak (Preparations):* \n${recipe.preparationSteps.map((p, idx) => `${idx + 1}. ${p}`).join('\n')}\n`;
      }

      text += `\n👨‍🍳 *Langkah Memasak Lengkap:* \n${recipe.cookingSteps.map((step, idx) => `${idx + 1}. ${step}`).join('\n')}\n`;

      if (recipe.kosTips) {
        text += `\n💡 *Tips Anak Kos:* ${recipe.kosTips}\n`;
      }

      if (recipe.nutritionEstimate) {
        text += `\n📊 *Estimasi Gizi:* ${recipe.nutritionEstimate.calories} (Protein: ${recipe.nutritionEstimate.protein}, Karbohidrat: ${recipe.nutritionEstimate.carbs}, Lemak: ${recipe.nutritionEstimate.fat})`;
      }

      navigator.clipboard.writeText(text);
      showToast('Resep disalin ke clipboard! Siap dibagikan ke anak kos lainnya.');
    } catch (err) {
      showToast('Gagal menyalin resep.');
    }
  };

  const isIngredientAvailable = (item: BahanMakanan): boolean => {
    if (!item) return false;
    if (item.quantity <= 0) return false;
    if (item.status === 'Habis' || item.status === 'Kedaluwarsa') return false;

    const today = new Date().toISOString().split('T')[0];
    if (item.expiryDate && item.expiryDate < today) {
      return false;
    }
    return true;
  };

  // Confirmation modal states
  const [showCookModal, setShowCookModal] = useState<Recipe | null>(null);
  const [selectedIngredientsToDeplete, setSelectedIngredientsToDeplete] = useState<{ name: string; qty: number }[]>([]);
  const [missingIngredientsWarning, setMissingIngredientsWarning] = useState<{ name: string; required: number; available: number; unit: string }[]>([]);

  const cookingModes = ['Semua Alat Kos', 'Rice Cooker Saja', 'Kompor Portable', 'Tanpa Alat/Dingin'];

  // Filter out ingredients that are in stock
  const stockAvailable = bahanMakanan.filter(isIngredientAvailable);

  const handleGenerate = async () => {
    try {
      setIsGenerating(true);
      setGeneratedRecipes([]);

      const res = await fetch('/api/user/anak-kos-1/recipes/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cookingMode, extraInput }),
      });

      if (!res.ok) throw new Error('Generation failed');
      const data = await res.json();

      if (data.success) {
        if (data.recipes.length === 0 && data.note) {
          showToast(data.note);
        } else {
          setGeneratedRecipes(data.recipes);
          showToast(`Selesai! Chef AI berhasil meramu 3 resep hemat dari sediaan kos Anda.`);
        }
      }
    } catch (err) {
      console.error(err);
      showToast('Gagal memanggil asisten Chef AI.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveRecipe = async (recipe: Recipe) => {
    try {
      const res = await fetch('/api/user/anak-kos-1/recipes/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipe }),
      });

      if (!res.ok) throw new Error('Save recipe failed');
      const data = await res.json();
      if (data.success) {
        showToast(data.message || 'Resep tersimpan!');
        setGeneratedRecipes((prev) =>
          prev.map((r) => (r.title === recipe.title ? { ...r, saved: !r.saved } : r))
        );
        await onRefresh();
      }
    } catch (err) {
      console.error(err);
      showToast('Gagal menyimpan resep.');
    }
  };

  const handleAddMissingToWishlist = async () => {
    try {
      for (const item of missingIngredientsWarning) {
        await fetch('/api/wishlist', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: item.name,
            cost: 3000,
            priority: 'Tinggi',
            category: 'Makanan',
            notes: `Auto-wishlist untuk resep: ${showCookModal?.title || 'kebutuhan kos'}`
          })
        });
      }
      showToast('Berhasil menambahkan bahan ke saku belanja!');
      setShowCookModal(null);
      await onRefresh();
    } catch (err) {
      console.error(err);
      showToast('Gagal mendaftarkan bahan belanja.');
    }
  };

  const handleOpenCookModal = (recipe: Recipe) => {
    let list: { name: string; qty: number }[] = [];
    const missing: { name: string; required: number; available: number; unit: string }[] = [];

    const estimates = recipe.stockDeductionEstimate || [];

    if (estimates.length > 0) {
      list = estimates.map((item) => {
        const match = bahanMakanan.find((bm) => {
          if (!bm || !bm.name || !item || !item.name) return false;
          const bmName = bm.name.toLowerCase();
          const itemName = item.name.toLowerCase();
          return bmName === itemName || bmName.includes(itemName) || itemName.includes(bmName);
        });

        const isAvail = match ? isIngredientAvailable(match) : false;
        const currentQty = isAvail ? match!.quantity : 0;
        const unit = match ? match.unit : (item.unit || 'pcs');

        if (currentQty < item.quantity) {
          missing.push({
            name: item.name,
            required: item.quantity,
            available: currentQty,
            unit: unit
          });
        }

        return {
          name: match ? match.name : item.name,
          qty: item.quantity,
        };
      });
    } else if (recipe.ingredientsUsed) {
      list = recipe.ingredientsUsed.map((name) => {
        const match = bahanMakanan.find((bm) => {
          if (!bm || !bm.name || !name) return false;
          const bmName = bm.name.toLowerCase();
          const searchName = name.toLowerCase();
          return bmName.includes(searchName) || searchName.includes(bmName);
        });

        const isAvail = match ? isIngredientAvailable(match) : false;
        const currentQty = isAvail ? match!.quantity : 0;
        const unit = match ? match.unit : 'pcs';

        if (currentQty < 1) {
          missing.push({
            name: name,
            required: 1,
            available: currentQty,
            unit: unit
          });
        }

        return {
          name: match ? match.name : name,
          qty: match ? Math.min(1, match.quantity) : 1,
        };
      });
    }

    setMissingIngredientsWarning(missing);
    setSelectedIngredientsToDeplete(list);
    setShowCookModal(recipe);
  };

  const handleExecuteCook = async () => {
    if (!showCookModal) return;

    try {
      const ingredientNames = selectedIngredientsToDeplete.map((i) => i.name);
      const quantitiesReductions = selectedIngredientsToDeplete.map((i) => i.qty);

      const res = await fetch('/api/user/anak-kos-1/recipes/cook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ingredientNames,
          quantitiesReductions,
          recipeTitle: showCookModal.title,
        }),
      });

      if (!res.ok) throw new Error('Cook API error');
      const data = await res.json();

      if (data.success) {
        showToast(`Selamat menikmati makananmu! Sediaan bahan kos dapur Anda sudah dipotong.`);
        setShowCookModal(null);
        await onRefresh();
      }
    } catch (err) {
      console.error(err);
      showToast('Gagal memproses pengurasan bahan dapur.');
    }
  };

  const savedRecipes = recipes.filter((r) => r.saved);

  return (
    <div className="space-y-6" id="cooking-advisor-container">
      
      {/* TABS SELECTOR - Cozier Light styling */}
      <div className="flex border-b border-[#E8DEC8] gap-1 bg-[#FFFDF7] p-1 rounded-2xl">
        <button
          onClick={() => setActiveTab('generate')}
          className={`flex-1 px-4 py-3 text-xs font-semibold rounded-xl tracking-wide transition-all duration-150 inline-flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === 'generate'
              ? 'bg-[#E7F3E8] text-[#2F6B3F] font-bold shadow-sm'
              : 'text-[#6B675E] hover:text-[#1F2A1F]'
          }`}
        >
          <ChefHat className="w-4 h-4" />
          Koki AI & Rekomendasi
        </button>
        <button
          onClick={() => setActiveTab('saved')}
          className={`flex-1 px-4 py-3 text-xs font-semibold rounded-xl tracking-wide transition-all duration-150 inline-flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === 'saved'
              ? 'bg-[#E7F3E8] text-[#2F6B3F] font-bold shadow-sm'
              : 'text-[#6B675E] hover:text-[#1F2A1F]'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          Mading Resep & Favorit {savedRecipes.length > 0 && `(${savedRecipes.length})`}
        </button>
      </div>

      {activeTab === 'generate' ? (
        <div className="space-y-6">
          {/* CONTROL BOX SECTION */}
          <div className="bg-white border border-[#E8DEC8] p-6 rounded-3xl space-y-6 shadow-sm">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 bg-[#E7F3E8] text-[#2F6B3F] rounded-xl flex items-center justify-center flex-none">
                <ChefHat className="w-5 h-5 text-[#2F6B3F]" />
              </div>
              <div>
                <h4 className="font-serif text-md font-bold text-[#1F2A1F] tracking-wide">
                  Chef AI Kosanku
                </h4>
                <p className="text-xs text-[#6B675E] mt-1 leading-relaxed">
                  Asisten pintar penyusun aneka hidangan instan, sehat, dan praktis. Memakai stok bahan aktif Anda saat ini dan diutamakan yang bernilai mepet (segera layu) agar terhindar dari pembuangan mubazir.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-1">
              {/* Cooking Mode chooser */}
              <div className="space-y-2">
                <span className="text-[10px] font-bold text-[#2F6B3F] uppercase tracking-wider block">
                  Peralatan Kamar Tersedia
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {cookingModes.map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setCookingMode(mode)}
                      className={`px-3 py-2.5 rounded-xl border text-xs text-left transition-all font-sans cursor-pointer ${
                        cookingMode === mode
                          ? 'border-[#2F6B3F] bg-[#E7F3E8] text-[#2F6B3F] font-semibold'
                          : 'border-[#E8DEC8] bg-[#FFFDF7] text-[#6B675E] hover:text-[#1F2A1F] hover:bg-[#FAF7EF]'
                      }`}
                    >
                      {cookingMode === mode ? '🟢 ' : '⚪ '} {mode}
                    </button>
                  ))}
                </div>
              </div>

              {/* Extra constraints in text */}
              <div className="space-y-2 flex flex-col justify-between">
                <div className="space-y-2">
                  <span className="text-[10px] font-bold text-[#2F6B3F] uppercase tracking-wider block">
                    Saran Diet / Pola Rasa (Opsional)
                  </span>
                  <input
                    type="text"
                    placeholder="Contoh: rendah garam, pedas banget, kuah hangat..."
                    value={extraInput}
                    onChange={(e) => setExtraInput(e.target.value)}
                    className="w-full bg-[#FFFDF7] border border-[#E8DEC8] rounded-xl px-4 py-2.5 text-xs text-[#1F2A1F] focus:outline-none focus:border-[#2F6B3F] transition-all"
                  />
                </div>

                <div className="text-[11px] text-[#6B675E] leading-relaxed italic pt-2">
                  💡 <b>Inspirasi:</b> Masukkan sosis, telur ayam, atau daun bawang di bagian Bahan Makanan agar pilihan visual resep makin melimpah.
                </div>
              </div>
            </div>

            {/* DEBUG: Active Ingredients read by AI */}
            <div className="bg-[#FFFDF7] border border-[#E8DEC8] p-4 rounded-2xl md:p-5 space-y-2 mt-4 text-[11px] text-[#6B675E] font-sans">
              <div className="flex items-center gap-1.5 text-[#2F6B3F] font-bold uppercase tracking-wider text-[10px]">
                <span>⚙️ Mode Pengembangan - Bahan Aktif yang Dibaca AI:</span>
              </div>
              <p className="leading-relaxed">
                {stockAvailable.length > 0 
                  ? stockAvailable.map(item => `${item.name} (${item.quantity} ${item.unit})`).join(', ') 
                  : 'Tidak ada bahan aktif (kosong atau habis)'}
              </p>
            </div>

            {/* ACTION TRIGGERS */}
            <div className="border-t border-[#FAF7EF] pt-4 flex flex-col sm:flex-row justify-between items-center gap-4">
              <span className="text-xs text-[#6B675E]">
                Terdata <strong className="text-[#1F2A1F]">{stockAvailable.length} jenis</strong> bahan matang/mentah siap diolah di rak dapur Anda.
              </span>

              <button
                onClick={handleGenerate}
                disabled={isGenerating}
                className="w-full sm:w-auto flex items-center justify-center gap-2 bg-[#2F6B3F] hover:bg-[#20492B] disabled:bg-[#E8DEC8] disabled:text-[#6B675E] text-white px-6 py-3.5 rounded-2xl font-bold text-xs transition cursor-pointer shadow-sm"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                    Menyusun Resep Mantap...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-white" />
                    Rancang 3 Alternatif Menu!
                  </>
                )}
              </button>
            </div>
          </div>

          {/* AI RECIPES OUTPUT */}
          {generatedRecipes.length > 0 && (
            <div className="space-y-6 animate-slideDown" id="generated-recipes-grid">
              <div className="flex items-center gap-2 border-b border-[#E8DEC8] pb-2">
                <ChefHat className="w-5 h-5 text-[#2F6B3F]" />
                <h3 className="font-serif text-lg font-bold text-[#1F2A1F]">
                  Hasil Rekomendasi Menu Koki AI
                </h3>
              </div>

              <div className="grid grid-cols-1 gap-6">
                {generatedRecipes.map((recipe, index) => {
                  const isExpanded = expandedRecipes[recipe.id || recipe.title || ''] || false;
                  const expiringIngredients = getExpiringSoonIngredients(recipe.ingredientsUsed);

                  return (
                    <div
                      key={recipe.id || index}
                      className={`bg-white border rounded-3xl overflow-hidden shadow-sm transition-all duration-300 ${
                        isExpanded ? 'border-[#2F6B3F]' : 'border-[#E8DEC8] hover:border-[#2F6B3F]'
                      }`}
                    >
                      {/* Top Core Block */}
                      <div className="p-6 space-y-4">
                        <div className="flex justify-between items-start gap-4">
                          <div>
                            <span className="px-2.5 py-0.5 rounded bg-[#E7F3E8] text-[#2F6B3F] text-[9.5px] font-bold uppercase tracking-wider border border-[#2F6B3F]/10">
                              {recipe.difficulty}
                            </span>
                            <h4 className="font-serif text-xl font-bold text-[#1F2A1F] mt-2">
                              {recipe.title}
                            </h4>
                            {/* Recipe Suitability Badges */}
                            <div className="flex flex-wrap gap-1.5 mt-2 shadow-sm">
                              {getRecipeSuitabilityBadges(recipe).map((bgText, idx) => (
                                <span
                                  key={idx}
                                  className="px-2.5 py-0.5 rounded-full bg-[#E7F3E8] text-[#2F6B3F] text-[9.5px] font-semibold border border-[#2F6B3F]/10"
                                >
                                  {bgText}
                                </span>
                              ))}
                            </div>
                          </div>

                          <button
                            onClick={() => handleSaveRecipe(recipe)}
                            className={`p-2.5 rounded-xl border transition-all cursor-pointer ${
                              recipe.saved
                                ? 'bg-red-50 border-red-200 text-red-500 shadow-sm'
                                : 'bg-[#FFFDF7] border-[#E8DEC8] text-[#6B675E] hover:text-[#1F2A1F]'
                            }`}
                            title={recipe.saved ? 'Telah Disimpan' : 'Masukan ke Buku Resep'}
                          >
                            <Heart className={`w-4 h-4 ${recipe.saved ? 'fill-current' : ''}`} />
                          </button>
                        </div>

                        <p className="text-sm text-[#6B675E] leading-relaxed">
                          {recipe.description}
                        </p>

                        {/* Expiring Ingredients warning banner */}
                        {expiringIngredients.length > 0 && (
                          <div className="bg-amber-50 border border-amber-200 p-3.5 rounded-2xl flex items-start gap-2 text-amber-900 text-xs shadow-sm">
                            <AlertTriangle className="w-4.5 h-4.5 text-amber-600 flex-none mt-0.5" />
                            <div>
                              <strong className="text-amber-800 font-bold block uppercase tracking-wide text-[10px]">
                                ⚠️ Bahan Harus Dipakai Dulu
                              </strong>
                              Bahan <strong className="text-[#1F2A1F] font-bold">{expiringIngredients.join(', ')}</strong> sudah layu atau menjelang h-1 masa habis. Periksa aroma dan kelayakan sebelum menyalakan kompor!
                            </div>
                          </div>
                        )}

                        {/* Three Spec Badges */}
                        <div className="grid grid-cols-3 gap-3 py-3 border-t border-b border-[#FAF7EF] text-center text-xs text-[#1F2A1F]">
                          <div className="p-2 bg-[#FFFDF7] rounded-xl border border-[#FAF7EF]">
                            <span className="text-[9px] text-[#6B675E] uppercase block mb-0.5">Waktu</span>
                            <span className="font-bold inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 text-[#F97316]" />
                              {recipe.cookingTime}
                            </span>
                          </div>
                          <div className="p-2 bg-[#FFFDF7] rounded-xl border border-[#FAF7EF]">
                            <span className="text-[9px] text-[#6B675E] uppercase block mb-0.5">Porsi</span>
                            <span className="font-bold inline-flex items-center gap-1 text-[#2F6B3F]">
                              <Users className="w-3.5 h-3.5" />
                              {recipe.portion}
                            </span>
                          </div>
                          <div className="p-2 bg-[#FFFDF7] rounded-xl border border-[#FAF7EF] truncate">
                            <span className="text-[9px] text-[#6B675E] uppercase block mb-0.5">Alat</span>
                            <span className="font-bold text-[#F97316]" title={recipe.cookingMode}>
                              {recipe.cookingMode}
                            </span>
                          </div>
                        </div>

                        {/* Used Ingredients List */}
                        <div className="space-y-1.5">
                          <span className="text-[10px] font-bold text-[#2F6B3F] uppercase tracking-wider block">
                            Bahan Stok Kamar yang Terpakai:
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {recipe.ingredientsUsed.map((ing, i) => (
                              <span
                                key={i}
                                className="text-xs bg-[#E7F3E8] border border-[#2F6B3F]/20 text-[#2F6B3F] px-2.5 py-1 rounded-xl font-medium"
                              >
                                ✓ {ing}
                              </span>
                            ))}
                          </div>
                        </div>

                        {/* Collapsed Brief Steps Preview */}
                        {!isExpanded && (
                          <div className="space-y-1.5 pt-3 border-t border-[#FAF7EF]">
                            <span className="text-[10px] font-bold text-[#6B675E] uppercase block">Langkah singkat memasak:</span>
                            <ul className="list-decimal list-inside text-xs text-[#6B675E] space-y-1 font-sans">
                              {recipe.cookingSteps.slice(0, 2).map((st, i) => (
                                <li key={i} className="truncate select-none">{st}</li>
                              ))}
                              {recipe.cookingSteps.length > 2 && (
                                <li className="text-[11px] text-[#2F6B3F] font-semibold list-none mt-1">
                                  Klik "Lihat semua langkah" di bawah untuk panduan lengkap.
                                </li>
                              )}
                            </ul>
                          </div>
                        )}

                        {/* EXPANDED FULL CHIPS FOR COMPLETE 12 STRUCTURES */}
                        {isExpanded && (
                          <div className="pt-4 border-t border-[#FAF7EF] space-y-6 text-sm text-[#1F2A1F] animate-fadeIn">
                            {/* 3. Alasan resep cocok */}
                            {recipe.whySuitable && (
                              <div className="bg-[#FFFDF7] border-l-4 border-[#2F6B3F] p-4 rounded-r-2xl space-y-1 bg-opacity-70">
                                <span className="text-[10.5px] font-bold text-[#2F6B3F] uppercase tracking-wider block">
                                  Alasan Resep Ini Paling Cocok:
                                </span>
                                <p className="text-xs text-[#1F2A1F] italic leading-relaxed">
                                  "{recipe.whySuitable}"
                                </p>
                              </div>
                            )}

                            {/* 4. Alat & Bahan Tambahan Grid */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              {/* Alat yang dibutuhkan */}
                              {recipe.toolsNeeded && recipe.toolsNeeded.length > 0 && (
                                <div className="space-y-1.5">
                                  <span className="text-[10.5px] font-bold text-[#6B675E] uppercase block">Alat yang dibutuhkan:</span>
                                  <div className="flex flex-wrap gap-2 text-xs">
                                    {recipe.toolsNeeded.map((t, idx) => (
                                      <span key={idx} className="bg-[#FFFDF7] border border-[#E8DEC8] px-3 py-1 rounded-xl">
                                        🔧 {t}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {/* Bumbu yang dipakai */}
                              {recipe.spicesUsed && recipe.spicesUsed.length > 0 && (
                                <div className="space-y-1.5">
                                  <span className="text-[10.5px] font-bold text-[#6B675E] uppercase block">Bahan & Bumbu used:</span>
                                  <div className="flex flex-wrap gap-2">
                                    {recipe.spicesUsed.map((s, idx) => (
                                      <span key={idx} className="bg-[#FFFDF7] border border-[#E8DEC8] px-3 py-1 rounded-xl">
                                        🧂 {s}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>

                            {/* 7. Bahan tambahan opsional */}
                            {recipe.optionalIngredients && recipe.optionalIngredients.length > 0 && (
                              <div className="space-y-1.5">
                                <span className="text-[10.5px] font-bold text-[#6B675E] uppercase block">Bahan Tambahan Opsional:</span>
                                <div className="flex flex-wrap gap-2">
                                  {recipe.optionalIngredients.map((o, idx) => (
                                    <span key={idx} className="bg-[#FFFDF7] border border-[#E8DEC8] px-3 py-1 rounded-xl italic">
                                      ➕ {o}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Persiapan Sebelum Masak Checklist */}
                            <div className="space-y-3">
                              <span className="font-serif text-sm font-bold text-[#1F2A1F] block">
                                Persiapan Sebelum Masak
                              </span>
                              <div className="bg-[#FAF7EF] border border-[#E8DEC8] p-5 rounded-2xl space-y-3">
                                {[
                                  'Cuci bahan yang perlu dicuci',
                                  'Siapkan alat masak',
                                  'Potong bahan jika diperlukan',
                                  'Cek kondisi bahan yang hampir kedaluwarsa',
                                  'Siapkan bumbu'
                                ].map((item, idx) => {
                                  const key = recipe.title + '-prep';
                                  const isChecked = checkedPrepItems[key]?.[idx] || false;
                                  return (
                                    <label
                                      key={idx}
                                      className="flex items-start gap-3 text-xs leading-relaxed text-[#1F2A1F] cursor-pointer select-none"
                                    >
                                      <input
                                        type="checkbox"
                                        checked={isChecked}
                                        onChange={() => togglePrepItem(key, idx)}
                                        className="mt-0.5 w-4.5 h-4.5 rounded border-[#E8DEC8] text-[#2F6B3F] focus:ring-[#2F6B3F]/40 cursor-pointer accent-[#2F6B3F]"
                                      />
                                      <span className={`${isChecked ? 'line-through text-[#6B675E]' : 'font-medium text-[#1F2A1F]'}`}>
                                        {item}
                                      </span>
                                    </label>
                                  );
                                })}
                              </div>
                              {recipe.preparationSteps && recipe.preparationSteps.length > 0 && (
                                <div className="space-y-2 mt-3 pl-2 border-l-2 border-[#2F6B3F]/25">
                                  <span className="text-[10px] font-bold text-[#2F6B3F] uppercase tracking-wider block">
                                    Langkah Persiapan Khusus:
                                  </span>
                                  <ul className="space-y-1.5 list-disc list-inside text-xs text-[#6B675E]">
                                    {recipe.preparationSteps.map((p, idx) => (
                                      <li key={idx} className="leading-relaxed">{p}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </div>

                            {/* 9. Langkah memasak lengkap */}
                            <div className="space-y-4">
                              <span className="font-serif text-sm font-bold text-[#1F2A1F] block">
                                Langkah Memasak Lengkap
                              </span>
                              
                              <div className="space-y-4 relative">
                                {recipe.cookingSteps.map((stepText, idx) => {
                                  let cleaned = stepText.trim().replace(/^\d+[\.\)\s:-]+/, '').trim();
                                  let stepTitle = '';
                                  let stepDescription = '';
                                  let stepTime = '';

                                  if (cleaned.includes('\n')) {
                                    const parts = cleaned.split('\n');
                                    stepTitle = parts[0].trim();
                                    stepDescription = parts.slice(1).join('\n').trim();
                                  } else if (cleaned.includes('—')) {
                                    const parts = cleaned.split('—');
                                    stepTitle = parts[0].trim();
                                    stepDescription = parts.slice(1).join('—').trim();
                                  } else if (cleaned.includes('-')) {
                                    const parts = cleaned.split('-');
                                    stepTitle = parts[0].trim();
                                    stepDescription = parts.slice(1).join('-').trim();
                                  } else {
                                    stepTitle = `Proses Utama`;
                                    stepDescription = cleaned;
                                  }

                                  // Clean duration info out of title
                                  if ((stepTitle || '').toLowerCase().includes('menit') || (stepTitle || '').toLowerCase().includes('mnt')) {
                                    const timeMatch = stepTitle.match(/(?:±?\s*\d+\s*(?:menit|mnt|menit|detik|dtk))/i);
                                    if (timeMatch) {
                                      stepTime = timeMatch[0].trim();
                                      stepTitle = stepTitle.replace(timeMatch[0], '').trim();
                                    }
                                  }

                                  // Clean trailing symbols
                                  stepTitle = stepTitle.replace(/^[\s—–-]+|[\s—–-]+$/g, '').trim();
                                  if (stepTitle.length === 0) {
                                    stepTitle = `Langkah ${idx + 1}`;
                                  }

                                  return (
                                    <div key={idx} className="flex gap-4 relative pb-2 text-left">
                                      {/* Timeline line */}
                                      {idx < recipe.cookingSteps.length - 1 && (
                                        <div className="absolute left-[17px] top-8 bottom-0 w-0.5 bg-[#FAF7EF]" />
                                      )}

                                      {/* Bubble circle */}
                                      <div className="w-9 h-9 rounded-full bg-[#E7F3E8] border-2 border-[#2F6B3F] text-[#2F6B3F] font-mono font-bold text-sm flex items-center justify-center shrink-0 shadow-sm z-10">
                                        {idx + 1}
                                      </div>

                                      {/* Card block */}
                                      <div className="flex-1 bg-white border border-[#E8DEC8]/65 hover:border-[#2F6B3F]/40 p-4 rounded-2xl shadow-xs space-y-1.5 transition-all">
                                        <div className="flex flex-wrap justify-between items-center gap-2">
                                          <h5 className="font-sans font-bold text-[#1F2A1F] text-sm tracking-tight capitalize">
                                            {stepTitle}
                                          </h5>
                                          {stepTime && (
                                            <span className="text-[10px] font-bold text-[#F97316] bg-orange-50 border border-orange-100 px-2 py-0.5 rounded-full">
                                              ⏱️ {stepTime}
                                            </span>
                                          )}
                                        </div>
                                        <p className="text-sm text-[#1F2A1F] leading-relaxed">
                                          {stepDescription}
                                        </p>
                                        
                                        {/* Beginner friendly tip */}
                                        <div className="text-[11px] text-[#6B675E] bg-[#FAF7EF]/40 px-2.5 py-1.5 rounded-lg border border-[#FAF7EF] mt-1.5 italic flex items-center gap-1.5">
                                          <span className="text-[#2F6B3F] font-bold shrink-0">Saran:</span>
                                          <span>Jalankan proses bertahap dengan api sedang agar matang merata.</span>
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>

                            {/* 10. Tips anak kos */}
                            <div className="space-y-3">
                              <span className="font-serif text-sm font-bold text-[#1F2A1F] block">
                                Tips Anak Kos
                              </span>
                              <div className="p-5 rounded-2xl bg-[#FFFDF7] border border-[#E8DEC8] space-y-2.5">
                                {getFormattedTips(recipe.kosTips).map((tip, index) => (
                                  <div key={index} className="flex gap-2.5 text-xs text-[#1F2A1F] leading-relaxed items-start">
                                    <span className="text-[#2F6B3F] font-bold text-sm leading-none">•</span>
                                    <span>{tip}</span>
                                  </div>
                                ))}
                              </div>
                            </div>

                            {/* Details on automatic deductions */}
                            {recipe.stockDeductionEstimate && recipe.stockDeductionEstimate.length > 0 && (
                              <div className="space-y-3">
                                <span className="font-serif text-sm font-bold text-[#1F2A1F] block">
                                  Stok yang Akan Dikurangi
                                </span>
                                <div className="bg-[#FFFDF7] border border-[#E8DEC8] rounded-2xl overflow-hidden shadow-xs">
                                  <div className="overflow-x-auto">
                                    <table className="w-full text-xs text-left border-collapse">
                                      <thead>
                                        <tr className="bg-[#FAF7EF] border-b border-[#E8DEC8] text-[#1F2A1F] font-bold">
                                          <th className="px-4 py-3">Nama Bahan</th>
                                          <th className="px-4 py-3 text-center">Dipakai</th>
                                          <th className="px-4 py-3 text-right">Sisa Stok</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-[#FAF7EF]">
                                        {recipe.stockDeductionEstimate.map((item, idx) => {
                                          const stockItem = getIngredientStockDetails(item.name);
                                          const currentQty = stockItem ? stockItem.quantity : 0;
                                          const unit = stockItem ? stockItem.unit : item.unit;
                                          const remainingQty = Math.max(0, currentQty - item.quantity);
                                          return (
                                            <tr key={idx} className="text-[#6B675E] hover:bg-[#FAF7EF]/20">
                                              <td className="px-4 py-3 font-medium text-[#1F2A1F]">{stockItem?.name || item.name}</td>
                                              <td className="px-4 py-3 text-center text-[#2F6B3F] font-bold bg-[#E7F3E8]/20">
                                                {item.quantity} {unit}
                                              </td>
                                              <td className="px-4 py-3 text-right font-semibold">
                                                {remainingQty} {unit}
                                              </td>
                                            </tr>
                                          );
                                        })}
                                      </tbody>
                                    </table>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* 11. Estimasi gizi - Footer Panel */}
                      <div className="bg-[#FFFDF7] border-t border-[#E8DEC8] p-5 space-y-4">
                        <div className="flex justify-between items-center text-xs">
                          <span className="font-bold text-[#2F6B3F] uppercase tracking-wider font-sans">
                            Estimasi Gizi per Porsi:
                          </span>
                          <span className="font-serif text-sm font-bold text-[#2F6B3F] bg-[#E7F3E8] px-2.5 py-1 rounded-lg">
                            🔥 {formatNutritionValObj('calories', recipe.nutritionEstimate?.calories)}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 text-xs text-center font-semibold">
                          <div className="p-3 bg-white rounded-xl border border-[#E8DEC8] flex flex-col justify-between">
                            <span className="text-[10px] text-[#6B675E] block uppercase">Protein</span>
                            <span className="font-bold text-[#1F2A1F] text-sm mt-1">{formatNutritionValObj('protein', recipe.nutritionEstimate?.protein)}</span>
                          </div>
                          <div className="p-3 bg-white rounded-xl border border-[#E8DEC8] flex flex-col justify-between">
                            <span className="text-[10px] text-[#6B675E] block uppercase">Karbohidrat</span>
                            <span className="font-bold text-[#1F2A1F] text-sm mt-1">{formatNutritionValObj('carbs', recipe.nutritionEstimate?.carbs)}</span>
                          </div>
                          <div className="p-3 bg-white rounded-xl border border-[#E8DEC8] flex flex-col justify-between">
                            <span className="text-[10px] text-[#6B675E] block uppercase">Lemak</span>
                            <span className="font-bold text-[#1F2A1F] text-sm mt-1">{formatNutritionValObj('fat', recipe.nutritionEstimate?.fat)}</span>
                          </div>
                          <div className="p-3 bg-white rounded-xl border border-[#E8DEC8] flex flex-col justify-between">
                            <span className="text-[10px] text-[#6B675E] block uppercase">Natrium</span>
                            <span className="font-bold text-[#1F2A1F] text-sm mt-1">{formatNutritionValObj('sodium', recipe.nutritionEstimate?.sodium)}</span>
                          </div>
                          <div className="p-3 bg-white rounded-xl border border-[#E8DEC8] flex flex-col justify-between">
                            <span className="text-[10px] text-[#6B675E] block uppercase">Kalori</span>
                            <span className="font-bold text-[#1F2A1F] text-sm mt-1">{formatNutritionValObj('calories', recipe.nutritionEstimate?.calories)}</span>
                          </div>
                          <div className="p-3 bg-white rounded-xl border border-[#E8DEC8] flex flex-col justify-between">
                            <span className="text-[10px] text-[#6B675E] block uppercase">Serat</span>
                            <span className="font-bold text-[#1F2A1F] text-sm mt-1">
                              {formatNutritionValObj('fiber', recipe.nutritionEstimate?.fiber)}
                            </span>
                          </div>
                        </div>

                        <p className="text-[11px] font-sans text-[#6B675E] leading-normal pb-1 border-t border-[#FAF7EF] pt-2 italic">
                          ℹ️ Estimasi gizi bersifat perkiraan berdasarkan bahan yang dimasukkan, bukan pengganti saran ahli gizi.
                        </p>

                        {/* 12. Tombol Aksi */}
                        <div className="flex flex-col sm:flex-row gap-2 pt-3 border-t border-[#E8DEC8]/40">
                          {/* Primary button: Masak & Kurangi Stok */}
                          <button
                            onClick={() => handleOpenCookModal(recipe)}
                            className="flex-1 order-1 sm:order-3 bg-[#2F6B3F] hover:bg-[#20492B] text-white py-3 px-4 rounded-xl text-xs font-bold font-sans transition flex items-center justify-center gap-2 cursor-pointer shadow-sm border border-[#23512F]"
                          >
                            <CookingPot className="w-4 h-4" />
                            <span>Masak & Kurangi Stok</span>
                          </button>

                          {/* Secondary button: Copy Resep */}
                          <button
                            onClick={() => handleCopyRecipe(recipe)}
                            className="order-2 sm:order-2 flex items-center justify-center gap-1.5 px-4.5 py-3 bg-[#FFFDF7] border border-[#E8DEC8] hover:bg-[#FAF7EF] text-[#6B675E] hover:text-[#1F2A1F] rounded-xl text-xs font-semibold cursor-pointer transition-all"
                            title="Salin resep ke clipboard"
                          >
                            <Copy className="w-4 h-4" />
                            <span>Copy Resep</span>
                          </button>

                          {/* Secondary button: Tutup Detail / Lihat semua langkah */}
                          <button
                            onClick={() => toggleExpandRecipe(recipe.id || recipe.title || '')}
                            className="order-3 sm:order-1 flex items-center justify-center gap-1.5 px-4.5 py-3 bg-white border border-[#E8DEC8] hover:bg-[#FAF7EF] text-[#1F2A1F] rounded-xl text-xs font-semibold cursor-pointer transition-all"
                          >
                            {isExpanded ? (
                              <>
                                <EyeOff className="w-4 h-4" />
                                <span>Tutup Detail</span>
                              </>
                            ) : (
                              <>
                                <Eye className="w-4 h-4" />
                                <span>Lihat semua langkah</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* SAVED TAB - Light themed */
        <div className="space-y-6">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#2F6B3F]" />
            <h3 className="font-serif text-md font-bold text-[#1F2A1F] tracking-wide">
              Buku Resep & Riwayat Masak Favorit
            </h3>
          </div>

          {savedRecipes.length === 0 ? (
            <div className="bg-white border border-[#E8DEC8] p-12 text-center rounded-3xl flex flex-col items-center space-y-4 shadow-sm">
              <BookOpen className="w-10 h-10 text-[#6B675E]/45" />
              <div>
                <p className="font-serif font-bold text-[#1F2A1F] text-md">Buku resep Anda masih kosong</p>
                <p className="text-xs text-[#6B675E] mt-1.5 max-w-md">
                  Belum ada resep yang disimpan. Tandai resep favorit Anda dengan menekan ikon hati ❤️ pada hasil kreasi asisten AI d atas.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6">
              {savedRecipes.map((hist) => {
                const isExpanded = expandedRecipes[hist.id || hist.title || ''] || false;
                const expiringIngredients = getExpiringSoonIngredients(hist.ingredientsUsed);

                return (
                  <div
                    key={hist.id}
                    className={`bg-white border rounded-3xl overflow-hidden shadow-sm transition-all duration-300 ${
                      isExpanded ? 'border-[#2F6B3F]' : 'border-[#E8DEC8] hover:border-[#2F6B3F]'
                    }`}
                  >
                    <div className="p-6 space-y-4">
                      <div className="flex justify-between items-start gap-4">
                        <div>
                          <span className="px-2.5 py-0.5 rounded bg-[#E7F3E8] text-[#2F6B3F] text-[9.5px] font-bold uppercase tracking-wide">
                            {hist.cookingMode}
                          </span>
                          <h4 className="font-serif text-lg font-bold text-[#1F2A1F] mt-2">
                            {hist.title}
                          </h4>
                        </div>
                        <button
                          onClick={() => handleSaveRecipe(hist)}
                          className="p-2 bg-red-50 hover:bg-red-100 text-red-500 rounded-xl border border-red-200 transition-all cursor-pointer"
                          title="Hapus dari tersimpan"
                        >
                          <Heart className="w-4 h-4 fill-current text-red-500" />
                        </button>
                      </div>

                      <p className="text-xs text-[#6B675E] leading-relaxed">
                        {hist.description}
                      </p>

                      {isExpanded && (
                        <div className="pt-4 border-t border-[#FAF7EF] space-y-5 text-xs text-[#1F2A1F] animate-fadeIn">
                          {hist.whySuitable && (
                            <div className="bg-[#FFFDF7] border-l-4 border-[#2F6B3F] p-3 text-[11px] rounded-r-xl italic text-[#1F2A1F]">
                              "<b>Cocok karena:</b> {hist.whySuitable}"
                            </div>
                          )}

                          {/* ingreds used */}
                          <div className="space-y-1.5">
                            <span className="text-[10px] font-bold text-[#2F6B3F] uppercase block">Bahan & Bumbu Dapur:</span>
                            <div className="flex flex-wrap gap-1">
                              {hist.ingredientsUsed.map((ing, i) => (
                                <span key={i} className="bg-[#E7F3E8] text-[#2F6B3F] px-2.5 py-1 rounded-xl text-[11px]">
                                  ✓ {ing}
                                </span>
                              ))}
                              {hist.spicesUsed &&
                                hist.spicesUsed.map((sp, i) => (
                                  <span key={i} className="bg-[#FFFDF7] border border-[#E8DEC8] text-[#1F2A1F] px-2.5 py-1 rounded-xl text-[11px]">
                                    🧂 {sp}
                                  </span>
                                ))}
                            </div>
                          </div>

                          {/* preparation */}
                          {hist.preparationSteps && hist.preparationSteps.length > 0 && (
                            <div className="space-y-1.5">
                              <span className="text-[10.5px] font-bold text-[#2F6B3F] uppercase block">Preparasi Awal:</span>
                              <div className="bg-[#FFFDF7] border border-[#E8DEC8] p-3 rounded-xl space-y-1">
                                {hist.preparationSteps.map((p, idx) => (
                                  <div key={idx} className="flex gap-1.5">
                                    <span className="text-[#2F6B3F] font-bold">•</span>
                                    <span>{p}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* instructions */}
                          <div className="space-y-1.5">
                            <span className="text-[10.5px] font-bold text-[#2F6B3F] uppercase block">Tahap Proses Memasak:</span>
                            <div className="space-y-2">
                              {hist.cookingSteps.map((step, idx) => (
                                <div key={idx} className="bg-[#FFFDF7] border border-[#E8DEC8] p-3 rounded-xl flex gap-2 items-start">
                                  <span className="w-5 h-5 bg-[#E7F3E8] text-[#2F6B3F] font-bold text-[10px] rounded-full flex items-center justify-center flex-none mt-0.5">
                                    {idx + 1}
                                  </span>
                                  <span className="leading-relaxed text-xs">{step}</span>
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* tips */}
                          {hist.kosTips && (
                            <div className="p-3 bg-[#FFFDF7] border border-dashed border-[#E8DEC8] rounded-xl italic">
                              Hacks: “{hist.kosTips}”
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Book card actions footer panel */}
                    <div className="bg-[#FFFDF7] border-t border-[#E8DEC8] p-4 flex gap-2">
                      <button
                        onClick={() => toggleExpandRecipe(hist.id || hist.title || '')}
                        className="flex items-center justify-center gap-1.5 px-3 py-2 border border-[#E8DEC8] bg-white text-[#1F2A1F] rounded-xl text-xs font-semibold cursor-pointer transition-all"
                      >
                        {isExpanded ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        <span>{isExpanded ? 'Tutup Detail' : 'Lihat Detail'}</span>
                      </button>

                      <button
                        onClick={() => handleCopyRecipe(hist)}
                        className="flex items-center justify-center gap-1.5 px-3 py-2 border border-[#E8DEC8] bg-[#FFFDF7] text-[#6B675E] hover:text-[#1F2A1F] rounded-xl text-xs font-semibold cursor-pointer transition-all"
                        title="Salin resep"
                      >
                        <Copy className="w-4 h-4" />
                        <span>Salin</span>
                      </button>

                      <button
                        onClick={() => handleOpenCookModal(hist)}
                        className="flex-1 bg-[#2F6B3F] border border-[#23512F] text-white hover:bg-[#20492B] py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                      >
                        <CookingPot className="w-4 h-4" />
                        <span>Masak Lagi / Potong Stok</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* DEPLETION CONFIRMATION COOK MODAL - Beautiful light theme */}
      {showCookModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white border border-[#E8DEC8] max-w-md w-full p-6 rounded-3xl space-y-5 shadow-xl animate-scaleIn">
            <div className="flex justify-between items-start border-b border-[#FAF7EF] pb-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 bg-[#E7F3E8] text-[#2F6B3F] rounded-xl flex items-center justify-center">
                  <CookingPot className="w-5 h-5 text-[#2F6B3F]" />
                </div>
                <h4 className="font-serif text-md font-bold text-[#1F2A1F]">Gunakan Bahan Kamar</h4>
              </div>
              <button
                onClick={() => setShowCookModal(null)}
                className="text-[#6B675E] hover:text-[#1F2A1F] p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              {missingIngredientsWarning.length > 0 && (
                <div className="bg-[#FFF8F0] border border-[#FDBA74] p-4 rounded-2xl flex flex-col gap-3 text-xs leading-relaxed font-sans">
                  <div className="flex gap-2 items-start font-bold text-[#C2410C]">
                    <AlertTriangle className="w-4 h-4 text-[#EA580C] flex-none mt-0.5" />
                    <span>PENTING: Bahan Makanan Kurang!</span>
                  </div>
                  <p className="text-[#7C2D12]">
                    Bahan berikut tidak mencukupi di sediaan dapur kos Anda saat ini:
                  </p>
                  <ul className="list-disc pl-4 space-y-1 text-[#7C2D12]">
                    {missingIngredientsWarning.map((item, idx) => (
                      <li key={idx}>
                        <strong>{item.name}</strong>: Butuh {item.required} {item.unit} (Hanya ada {item.available} {item.unit})
                      </li>
                    ))}
                  </ul>
                  
                  <div className="flex flex-col gap-2 pt-1.5 border-t border-[#FDBA74]/50">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('generate');
                        setShowCookModal(null);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                        showToast('Silahkan racik resep baru berdasarkan bahan aktif saat ini.');
                      }}
                      className="w-full py-2 bg-[#FDBA74] hover:bg-[#F97316] text-[#7C2D12] hover:text-white rounded-xl text-[11px] font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Buat Resep Baru Bersama Chef AI
                    </button>
                    <button
                      type="button"
                      onClick={handleAddMissingToWishlist}
                      className="w-full py-2 bg-white border border-[#FDBA74] hover:bg-[#FFF8F0] text-[#EA580C] rounded-xl text-[11px] font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      Tambahkan ke Rencana Belanja
                    </button>
                  </div>
                </div>
              )}

              <p className="text-[#6B675E] leading-relaxed">
                {missingIngredientsWarning.length > 0
                  ? 'Bahan dapur aktif di bawah ini tetap dapat dipotong stoknya, sisa bahan ditiadakan agar tidak bernilai negatif:'
                  : 'Asisten akan memangkas jumlah persediaan berikut dari tab persediaan kos Anda setelah proses memasak Anda selesai:'}
              </p>

              {/* Items depletion checklist to customize */}
              <div className="bg-[#FFFDF7] border border-[#E8DEC8] p-3.5 rounded-2xl space-y-2 max-h-48 overflow-y-auto">
                {selectedIngredientsToDeplete.map((item, idx) => {
                  const availableItemStock = bahanMakanan.find((b) => b.name === item.name);

                  return (
                    <div
                      key={idx}
                      className="flex justify-between items-center py-2 border-b border-[#FAF7EF] last:border-0"
                    >
                      <span className="font-semibold text-[#1F2A1F] truncate max-w-[150px]">{item.name}</span>

                      <div className="flex items-center gap-2 text-xs">
                        <span className="text-[#6B675E] text-[10px]">Pakai:</span>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={item.qty}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setSelectedIngredientsToDeplete((prev) =>
                              prev.map((it, i) => (i === idx ? { ...it, qty: val } : it))
                            );
                          }}
                          className="w-12 bg-white border border-[#E8DEC8] px-2 py-1 text-center text-[#1F2A1F] rounded-lg focus:outline-none focus:border-[#2F6B3F]"
                        />
                        <span className="text-[#6B675E] text-[11px]">{availableItemStock?.unit || 'pcs'}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-start gap-2 bg-[#FFFDF7] border-l-4 border-[#F97316] p-3.5 rounded-r-xl text-[#1F2A1F] text-xs leading-relaxed">
                <Flame className="w-4 h-4 text-[#F97316] flex-none mt-0.5" />
                <span>
                  <b>Catatan Masak:</b> Matikan kompor portable segera setelah mie melunak demi menghemat konsumsi gas kaleng Anda.
                </span>
              </div>
            </div>

            {/* BUTTON FOOTERS */}
            <div className="flex justify-end gap-2 border-t border-[#FAF7EF] pt-4">
              <button
                type="button"
                onClick={() => setShowCookModal(null)}
                className="px-4 py-2.5 bg-white border border-[#E8DEC8] text-[#6B675E] hover:text-[#1F2A1F] rounded-xl text-xs font-semibold cursor-pointer hover:bg-[#FAF7EF]"
              >
                Batal
              </button>
              {missingIngredientsWarning.length === 0 && (
                <button
                  type="button"
                  onClick={handleExecuteCook}
                  className="px-4 py-2.5 bg-[#2F6B3F] border border-[#23512F] text-white hover:bg-[#20492B] rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  🍳 Masak & Potong Sediaan!
                </button>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

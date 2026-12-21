import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ImagePlus,
  Loader2,
  Minus,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  calculateFoodNutrition,
  FOOD_CATEGORIES,
  INDONESIAN_FOODS,
} from '../data/indonesianFoods';
import { getCurrentTimeKey, suggestMealTypeByTime } from '../lib/dateUtils';
import { compressMealPhoto, type CompressedPhoto } from '../lib/imageUtils';
import {
  addMealEntries,
  fetchMealPhotoUrl,
  updateMealEntry,
  type NewMealInput,
} from '../lib/firestoreService';
import {
  MEAL_TYPE_LABELS,
  MEAL_TYPE_ORDER,
  UNIT_LABELS,
  type EstimatedFoodItem,
  type FoodCatalogItem,
  type MealEntry,
  type MealType,
  type PortionUnit,
} from '../types';

type TabMode = 'ai' | 'menu' | 'manual';

interface AddMealSheetProps {
  open: boolean;
  spaceId: string;
  uid: string;
  nickname: string;
  defaultDate: string;
  defaultMealType?: MealType;
  editingEntry?: MealEntry | null;
  onClose: () => void;
  onSaved?: (message: string) => void;
}

const ALL_UNITS: PortionUnit[] = [
  'gram',
  'potong',
  'porsi',
  'butir',
  'gelas',
  'sdm',
  'mangkuk',
  'buah',
];

export function AddMealSheet({
  open,
  spaceId,
  uid,
  nickname,
  defaultDate,
  defaultMealType,
  editingEntry,
  onClose,
  onSaved,
}: AddMealSheetProps) {
  const isEditing = Boolean(editingEntry);

  const [tab, setTab] = useState<TabMode>('ai');
  const [date, setDate] = useState(defaultDate);
  const [time, setTime] = useState(getCurrentTimeKey());
  const [mealType, setMealType] = useState<MealType>(defaultMealType || suggestMealTypeByTime());

  // Photo state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<CompressedPhoto | null>(null);
  const [existingPhotoUrl, setExistingPhotoUrl] = useState<string | null>(null);
  const [removeExistingPhoto, setRemoveExistingPhoto] = useState(false);
  const [compressing, setCompressing] = useState(false);

  // AI tab state
  const [aiQuery, setAiQuery] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiSummary, setAiSummary] = useState('');
  const [aiItems, setAiItems] = useState<EstimatedFoodItem[]>([]);
  const [aiError, setAiError] = useState('');

  // Menu search tab state
  const [searchTerm, setSearchTerm] = useState('');
  const [category, setCategory] = useState<'all' | FoodCatalogItem['category']>('all');
  const [selectedFood, setSelectedFood] = useState<FoodCatalogItem | null>(null);
  const [portionMode, setPortionMode] = useState<'unit' | 'gram'>('unit');
  const [portionValue, setPortionValue] = useState('1');
  const [menuNote, setMenuNote] = useState('');

  // Manual / Edit state
  const [mName, setMName] = useState('');
  const [mAmount, setMAmount] = useState('1');
  const [mUnit, setMUnit] = useState<PortionUnit>('porsi');
  const [mGrams, setMGrams] = useState('');
  const [mCalories, setMCalories] = useState('');
  const [mProtein, setMProtein] = useState('');
  const [mCarbs, setMCarbs] = useState('');
  const [mFat, setMFat] = useState('');
  const [mNote, setMNote] = useState('');

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!open) return;
    setFormError('');
    setAiError('');
    setPhoto(null);
    setRemoveExistingPhoto(false);
    setExistingPhotoUrl(null);
    setSelectedFood(null);
    setSearchTerm('');
    setCategory('all');
    setMenuNote('');
    setAiQuery('');
    setAiItems([]);
    setAiSummary('');

    if (editingEntry) {
      setTab('manual');
      setDate(editingEntry.date);
      setTime(editingEntry.time);
      setMealType(editingEntry.mealType);
      setMName(editingEntry.name);
      setMAmount(String(editingEntry.amount));
      setMUnit(editingEntry.unit);
      setMGrams(editingEntry.grams ? String(editingEntry.grams) : '');
      setMCalories(String(editingEntry.calories));
      setMProtein(editingEntry.protein ? String(editingEntry.protein) : '');
      setMCarbs(editingEntry.carbs ? String(editingEntry.carbs) : '');
      setMFat(editingEntry.fat ? String(editingEntry.fat) : '');
      setMNote(editingEntry.note || '');
      if (editingEntry.hasPhoto && editingEntry.photoId) {
        void fetchMealPhotoUrl(spaceId, editingEntry.photoId)
          .then((url) => setExistingPhotoUrl(url))
          .catch(() => setExistingPhotoUrl(null));
      }
    } else {
      setTab('ai');
      setDate(defaultDate);
      const nowTime = getCurrentTimeKey();
      setTime(nowTime);
      setMealType(defaultMealType || suggestMealTypeByTime(nowTime));
      setMName('');
      setMAmount('1');
      setMUnit('porsi');
      setMGrams('');
      setMCalories('');
      setMProtein('');
      setMCarbs('');
      setMFat('');
      setMNote('');
    }
  }, [open, editingEntry, defaultDate, defaultMealType, spaceId]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const filteredFoods = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return INDONESIAN_FOODS.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.aliases?.some((a) => a.toLowerCase().includes(q)) ?? false)
      );
    });
  }, [searchTerm, category]);

  const calculatedMenu = useMemo(() => {
    if (!selectedFood) return null;
    const amt = Math.max(0.1, Number(portionValue) || 0);
    return calculateFoodNutrition(selectedFood, amt, portionMode);
  }, [selectedFood, portionValue, portionMode]);

  const aiTotalCalories = useMemo(
    () => aiItems.reduce((sum, item) => sum + (Number(item.calories) || 0), 0),
    [aiItems],
  );

  if (!open) return null;

  async function handlePhotoSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFormError('');
    setCompressing(true);
    try {
      const compressed = await compressMealPhoto(file);
      setPhoto(compressed);
      setRemoveExistingPhoto(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal memproses foto.');
    } finally {
      setCompressing(false);
    }
  }

  function clearPhoto() {
    setPhoto(null);
    if (existingPhotoUrl) {
      setRemoveExistingPhoto(true);
    }
  }

  async function handleEstimateAI() {
    setAiError('');
    setFormError('');
    if (!aiQuery.trim() && !photo) {
      setAiError('Tulis nama makanan (contoh: "tempe goreng 45gr") atau lampirkan foto dulu ya.');
      return;
    }
    setAiLoading(true);
    try {
      const res = await fetch('/api/estimate-food', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: aiQuery.trim(),
          imageBase64: photo?.base64 || '',
          imageMimeType: photo?.mimeType || 'image/jpeg',
        }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setAiError(
          'Fitur Tanya AI butuh server aktif (tidak tersedia di GitHub Pages statis). Silakan pakai tab Cari Menu per gram atau Input Manual, atau buka lewat link Publish AI Studio.',
        );
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setAiError(data?.error || 'Gagal menghitung estimasi. Coba lagi sebentar ya.');
        return;
      }
      setAiSummary(String(data.summary || ''));
      setAiItems(Array.isArray(data.items) ? data.items : []);
    } catch {
      setAiError(
        'Layanan estimasi AI belum terjangkau dari hosting ini. Silakan pakai tab Cari Menu atau Input Manual ya.',
      );
    } finally {
      setAiLoading(false);
    }
  }

  function updateAiItem(index: number, patch: Partial<EstimatedFoodItem>) {
    setAiItems((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item)),
    );
  }

  function removeAiItem(index: number) {
    setAiItems((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleSaveAiItems() {
    if (aiItems.length === 0) return;
    setSaving(true);
    setFormError('');
    try {
      const payload: NewMealInput[] = aiItems.map((item) => ({
        date,
        time,
        mealType,
        name: item.name,
        amount: Number(item.amount) || 1,
        unit: item.unit,
        grams: Math.round(Number(item.grams) || 0),
        calories: Math.round(Number(item.calories) || 0),
        protein: Number(item.protein) || 0,
        carbs: Number(item.carbs) || 0,
        fat: Number(item.fat) || 0,
        source: 'ai',
        note: item.note || '',
      }));
      await addMealEntries({ spaceId, uid, nickname, items: payload, photo });
      onSaved?.(
        payload.length > 1
          ? `${payload.length} makanan berhasil dicatat`
          : `${payload[0].name} berhasil dicatat`,
      );
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan catatan.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveMenuFood() {
    if (!selectedFood || !calculatedMenu) return;
    setSaving(true);
    setFormError('');
    try {
      const amt = Math.max(0.1, Number(portionValue) || 1);
      const item: NewMealInput = {
        date,
        time,
        mealType,
        name: selectedFood.name,
        amount: amt,
        unit: portionMode === 'gram' ? 'gram' : selectedFood.defaultUnit,
        grams: calculatedMenu.grams,
        calories: calculatedMenu.calories,
        protein: calculatedMenu.protein,
        carbs: calculatedMenu.carbs,
        fat: calculatedMenu.fat,
        source: 'menu',
        note: menuNote.trim(),
      };
      await addMealEntries({ spaceId, uid, nickname, items: [item], photo });
      onSaved?.(`${item.name} berhasil dicatat`);
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan makanan.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveManual(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    if (!mName.trim()) {
      setFormError('Isi nama makanannya dulu ya.');
      return;
    }
    const cal = Number(mCalories);
    if (Number.isNaN(cal) || cal < 0) {
      setFormError('Masukkan angka kalori yang valid.');
      return;
    }

    const item: NewMealInput = {
      date,
      time,
      mealType,
      name: mName.trim(),
      amount: Math.max(0.1, Number(mAmount) || 1),
      unit: mUnit,
      grams: Math.max(0, Math.round(Number(mGrams) || (mUnit === 'gram' ? Number(mAmount) || 0 : 0))),
      calories: Math.round(cal),
      protein: Math.max(0, Number(mProtein) || 0),
      carbs: Math.max(0, Number(mCarbs) || 0),
      fat: Math.max(0, Number(mFat) || 0),
      source: editingEntry ? editingEntry.source : 'manual',
      note: mNote.trim(),
    };

    setSaving(true);
    try {
      if (editingEntry) {
        await updateMealEntry({
          spaceId,
          uid,
          entry: editingEntry,
          updates: item,
          newPhoto: photo,
          removePhoto: removeExistingPhoto && !photo,
        });
        onSaved?.('Perubahan tersimpan');
      } else {
        await addMealEntries({ spaceId, uid, nickname, items: [item], photo });
        onSaved?.(`${item.name} berhasil dicatat`);
      }
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan catatan.');
    } finally {
      setSaving(false);
    }
  }

  function handleSelectFood(food: FoodCatalogItem) {
    setSelectedFood(food);
    if (food.defaultUnit === 'gram') {
      setPortionMode('gram');
      setPortionValue('50');
    } else {
      setPortionMode('unit');
      setPortionValue('1');
    }
    setMenuNote('');
  }

  const activePhotoPreview = photo?.dataUrl || (!removeExistingPhoto ? existingPhotoUrl : null);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-[2px] animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? 'Edit catatan makanan' : 'Catat makanan'}
    >
      <div
        className="w-full sm:max-w-xl max-h-[92vh] bg-[var(--color-surface)] rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile drag handle */}
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center">
          <div className="w-10 h-1 rounded-full bg-[var(--color-line-strong)]" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-2 sm:pt-4 pb-3 border-b border-[var(--color-line)] shrink-0">
          <h2 className="font-display text-xl font-semibold text-[var(--color-ink)]">
            {isEditing ? 'Edit catatan mam' : 'Catat mam'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[var(--color-muted)] hover:bg-[var(--color-surface-soft)] hover:text-[var(--color-ink)] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Meal time, date, time row */}
          <div className="space-y-2.5">
            <div className="grid grid-cols-4 gap-1 p-1 bg-[var(--color-surface-soft)] rounded-xl">
              {MEAL_TYPE_ORDER.map((mt) => (
                <button
                  key={mt}
                  type="button"
                  onClick={() => setMealType(mt)}
                  className={`min-h-[38px] px-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    mealType === mt
                      ? 'bg-[var(--color-surface)] text-[var(--color-ink)] shadow-sm'
                      : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  {mt === 'siang' ? 'Siang' : mt === 'malam' ? 'Malam' : MEAL_TYPE_LABELS[mt]}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                aria-label="Tanggal makan"
                className="min-h-[40px] px-3 rounded-xl bg-[var(--color-canvas)] border border-[var(--color-line)] text-xs tabular-nums text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-sage)]"
              />
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                aria-label="Jam makan"
                className="min-h-[40px] px-3 rounded-xl bg-[var(--color-canvas)] border border-[var(--color-line)] text-xs tabular-nums text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-sage)]"
              />
            </div>
          </div>

          {/* Source tabs (hidden when editing existing item) */}
          {!isEditing && (
            <div className="flex items-center gap-4 border-b border-[var(--color-line)]">
              {[
                { id: 'ai' as const, label: 'Tanya AI', icon: Sparkles },
                { id: 'menu' as const, label: 'Cari Menu', icon: Search },
                { id: 'manual' as const, label: 'Input Manual', icon: Plus },
              ].map((t) => {
                const Icon = t.icon;
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setTab(t.id);
                      setFormError('');
                    }}
                    className={`inline-flex items-center gap-1.5 pb-2.5 pt-1 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-[var(--color-sage)] text-[var(--color-sage-ink)]'
                        : 'border-transparent text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {t.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Shared hidden photo input */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handlePhotoSelected}
            className="hidden"
          />

          {/* Photo preview bar (shared across all modes) */}
          <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--color-canvas)] border border-[var(--color-line)]">
            {activePhotoPreview ? (
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={activePhotoPreview}
                  alt="Pratinjau foto makanan"
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-lg object-cover shrink-0 border border-[var(--color-line)]"
                />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[var(--color-ink)] truncate">
                    Foto makanan siap disimpan
                  </p>
                  <p className="text-xs text-[var(--color-muted)]">
                    Otomatis dikompresi biar ringan
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2.5 text-[var(--color-muted)] min-w-0">
                <Camera className="w-4 h-4 shrink-0" />
                <span className="text-xs truncate">
                  {compressing ? 'Memproses foto...' : 'Foto mam-an (opsional, ikut tersimpan)'}
                </span>
              </div>
            )}

            <div className="flex items-center gap-1.5 shrink-0">
              {activePhotoPreview && (
                <button
                  type="button"
                  onClick={clearPhoto}
                  className="min-h-[36px] px-2.5 rounded-lg text-xs text-[var(--color-rose)] hover:bg-[var(--color-rose-soft)] transition-colors cursor-pointer"
                >
                  Hapus
                </button>
              )}
              <button
                type="button"
                disabled={compressing}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-[var(--color-surface)] border border-[var(--color-line-strong)] text-xs font-medium text-[var(--color-ink)] hover:bg-[var(--color-surface-soft)] transition-colors whitespace-nowrap cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                {activePhotoPreview ? 'Ganti' : 'Foto'}
              </button>
            </div>
          </div>

          {/* === TAB 1: TANYA AI === */}
          {!isEditing && tab === 'ai' && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[var(--color-muted)] mb-1.5">
                  Tulis seperti chat biasa atau cukup lampirkan foto di atas
                </label>
                <textarea
                  rows={3}
                  value={aiQuery}
                  onChange={(e) => setAiQuery(e.target.value)}
                  placeholder="Contoh: tempe goreng 45gr, nasi putih 120gr, telur rebus 1 butir"
                  className="w-full p-3.5 rounded-xl bg-[var(--color-canvas)] border border-[var(--color-line-strong)] text-sm text-[var(--color-ink)] placeholder:text-[var(--color-subtle)] focus:outline-none focus:border-[var(--color-sage)] resize-none"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {[
                    'tempe goreng 45gr',
                    'nasi putih 150gr + ayam bakar 1 potong',
                    'es kopi susu gula aren 1 cup',
                  ].map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => setAiQuery(sample)}
                      className="text-xs px-2.5 py-1 rounded-lg bg-[var(--color-surface-soft)] text-[var(--color-muted)] hover:text-[var(--color-ink)] transition-colors cursor-pointer"
                    >
                      {sample}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={handleEstimateAI}
                disabled={aiLoading}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--color-sage)] hover:bg-[var(--color-sage-hover)] text-white text-sm font-medium transition-colors disabled:opacity-60 cursor-pointer"
              >
                {aiLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Menghitung estimasi...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Hitung Kalori dengan AI
                  </>
                )}
              </button>

              {aiError && (
                <p className="text-sm text-[var(--color-rose)] bg-[var(--color-rose-soft)] px-3.5 py-2.5 rounded-xl">
                  {aiError}
                </p>
              )}

              {aiItems.length > 0 && (
                <div className="space-y-3 pt-2 border-t border-[var(--color-line)]">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-[var(--color-muted)]">
                      {aiSummary || 'Cek & sesuaikan angka di bawah sebelum disimpan.'}
                    </p>
                    <span className="text-sm font-semibold tabular-nums text-[var(--color-sage-ink)] whitespace-nowrap ml-3">
                      {aiTotalCalories.toLocaleString('id-ID')} kkal
                    </span>
                  </div>

                  {aiItems.map((item, idx) => (
                    <div
                      key={`${item.name}-${idx}`}
                      className="p-3.5 rounded-xl bg-[var(--color-canvas)] border border-[var(--color-line)] space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <input
                          type="text"
                          value={item.name}
                          onChange={(e) => updateAiItem(idx, { name: e.target.value })}
                          className="flex-1 text-sm font-semibold bg-transparent text-[var(--color-ink)] focus:outline-none border-b border-transparent focus:border-[var(--color-sage)]"
                        />
                        <button
                          type="button"
                          onClick={() => removeAiItem(idx)}
                          aria-label="Hapus item"
                          className="p-1 text-[var(--color-subtle)] hover:text-[var(--color-rose)] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="text-[11px] text-[var(--color-muted)]">Jumlah</label>
                          <input
                            type="number"
                            min={0.1}
                            step="any"
                            value={item.amount}
                            onChange={(e) =>
                              updateAiItem(idx, { amount: Number(e.target.value) || 0 })
                            }
                            className="w-full min-h-[36px] px-2 rounded-lg bg-[var(--color-surface)] border border-[var(--color-line)] text-xs tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] text-[var(--color-muted)]">Satuan</label>
                          <select
                            value={item.unit}
                            onChange={(e) =>
                              updateAiItem(idx, { unit: e.target.value as PortionUnit })
                            }
                            className="w-full min-h-[36px] px-2 rounded-lg bg-[var(--color-surface)] border border-[var(--color-line)] text-xs"
                          >
                            {ALL_UNITS.map((u) => (
                              <option key={u} value={u}>
                                {UNIT_LABELS[u]}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="text-[11px] text-[var(--color-muted)]">Kalori</label>
                          <input
                            type="number"
                            min={0}
                            value={item.calories}
                            onChange={(e) =>
                              updateAiItem(idx, { calories: Math.round(Number(e.target.value) || 0) })
                            }
                            className="w-full min-h-[36px] px-2 rounded-lg bg-[var(--color-surface)] border border-[var(--color-line)] text-xs font-semibold tabular-nums text-[var(--color-ink)]"
                          />
                        </div>
                      </div>

                      <div className="text-[11px] text-[var(--color-muted)] tabular-nums">
                        {item.grams > 0 ? `±${item.grams} gr · ` : ''}
                        Protein {item.protein}g · Karbo {item.carbs}g · Lemak {item.fat}g
                        {item.note ? ` · ${item.note}` : ''}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* === TAB 2: CARI MENU (ALA FATSECRET) === */}
          {!isEditing && tab === 'menu' && (
            <div className="space-y-3">
              {selectedFood ? (
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <button
                        type="button"
                        onClick={() => setSelectedFood(null)}
                        className="text-xs text-[var(--color-sage-ink)] hover:underline mb-1 cursor-pointer"
                      >
                        ← Kembali ke daftar menu
                      </button>
                      <h3 className="text-base font-semibold text-[var(--color-ink)]">
                        {selectedFood.name}
                      </h3>
                      <p className="text-xs text-[var(--color-muted)] tabular-nums">
                        Acuan: {selectedFood.per100g.calories} kkal / 100 gr · {selectedFood.unitLabel} (±{selectedFood.unitGrams} gr)
                      </p>
                    </div>
                  </div>

                  {/* Unit vs Gram segmented switch */}
                  <div className="grid grid-cols-2 gap-1 p-1 bg-[var(--color-surface-soft)] rounded-xl">
                    <button
                      type="button"
                      onClick={() => {
                        setPortionMode('unit');
                        setPortionValue('1');
                      }}
                      className={`min-h-[38px] rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        portionMode === 'unit'
                          ? 'bg-[var(--color-surface)] text-[var(--color-ink)] shadow-sm'
                          : 'text-[var(--color-muted)]'
                      }`}
                    >
                      Per {UNIT_LABELS[selectedFood.defaultUnit]}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPortionMode('gram');
                        setPortionValue(String(selectedFood.unitGrams));
                      }}
                      className={`min-h-[38px] rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        portionMode === 'gram'
                          ? 'bg-[var(--color-surface)] text-[var(--color-ink)] shadow-sm'
                          : 'text-[var(--color-muted)]'
                      }`}
                    >
                      Per gram (timbangan)
                    </button>
                  </div>

                  {/* Numeric stepper */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const step = portionMode === 'gram' ? 10 : 0.5;
                        const next = Math.max(step, (Number(portionValue) || step) - step);
                        setPortionValue(String(Math.round(next * 10) / 10));
                      }}
                      aria-label="Kurangi jumlah"
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[var(--color-line-strong)] hover:bg-[var(--color-surface-soft)] cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <div className="relative flex-1">
                      <input
                        type="number"
                        min={0.1}
                        step="any"
                        value={portionValue}
                        onChange={(e) => setPortionValue(e.target.value)}
                        className="w-full min-h-[44px] px-4 pr-16 rounded-xl bg-[var(--color-canvas)] border border-[var(--color-line-strong)] text-center text-base font-semibold tabular-nums text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-sage)]"
                      />
                      <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-[var(--color-muted)]">
                        {portionMode === 'gram' ? 'gram' : UNIT_LABELS[selectedFood.defaultUnit]}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const step = portionMode === 'gram' ? 10 : 0.5;
                        const next = (Number(portionValue) || 0) + step;
                        setPortionValue(String(Math.round(next * 10) / 10));
                      }}
                      aria-label="Tambah jumlah"
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[var(--color-line-strong)] hover:bg-[var(--color-surface-soft)] cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Quick presets for gram mode */}
                  {portionMode === 'gram' && (
                    <div className="flex flex-wrap gap-1.5">
                      {[30, 45, 75, 100, 150, 200].map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => setPortionValue(String(g))}
                          className="px-3 py-1.5 rounded-lg bg-[var(--color-surface-soft)] text-xs tabular-nums text-[var(--color-ink)] hover:bg-[var(--color-sage-soft)] transition-colors cursor-pointer"
                        >
                          {g} gr
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Calculated summary */}
                  {calculatedMenu && (
                    <div className="p-4 rounded-xl bg-[var(--color-sage-soft)] flex items-center justify-between">
                      <div>
                        <div className="text-2xl font-semibold tabular-nums text-[var(--color-sage-ink)]">
                          {calculatedMenu.calories.toLocaleString('id-ID')} kkal
                        </div>
                        <div className="text-xs text-[var(--color-sage-ink)]/85 tabular-nums mt-0.5">
                          ±{calculatedMenu.grams} gr · P {calculatedMenu.protein}g · K {calculatedMenu.carbs}g · L {calculatedMenu.fat}g
                        </div>
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-[var(--color-muted)] mb-1">
                      Catatan singkat (opsional)
                    </label>
                    <input
                      type="text"
                      maxLength={300}
                      value={menuNote}
                      onChange={(e) => setMenuNote(e.target.value)}
                      placeholder="Misal: goreng air fryer, sambal sedikit"
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-[var(--color-canvas)] border border-[var(--color-line)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-sage)]"
                    />
                  </div>
                </div>
              ) : (
                <>
                  <div className="relative">
                    <Search className="w-4 h-4 text-[var(--color-subtle)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Cari tempe goreng, nasi putih, telur, kopi susu..."
                      className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-[var(--color-canvas)] border border-[var(--color-line-strong)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-sage)]"
                    />
                  </div>

                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                    {FOOD_CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCategory(cat.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          category === cat.id
                            ? 'bg-[var(--color-sage)] text-white'
                            : 'bg-[var(--color-surface-soft)] text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>

                  <div className="divide-y divide-[var(--color-line)] border border-[var(--color-line)] rounded-xl overflow-hidden max-h-[260px] overflow-y-auto">
                    {filteredFoods.length === 0 ? (
                      <div className="p-6 text-center space-y-2">
                        <p className="text-sm text-[var(--color-muted)]">
                          Menu &ldquo;{searchTerm}&rdquo; belum ada di katalog lokal.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setAiQuery(searchTerm);
                            setTab('ai');
                          }}
                          className="text-xs font-medium text-[var(--color-sage-ink)] hover:underline cursor-pointer"
                        >
                          Tanyakan ke AI saja →
                        </button>
                      </div>
                    ) : (
                      filteredFoods.map((food) => {
                        const unitCal = Math.round((food.per100g.calories * food.unitGrams) / 100);
                        return (
                          <button
                            key={food.id}
                            type="button"
                            onClick={() => handleSelectFood(food)}
                            className="w-full px-3.5 py-3 flex items-center justify-between text-left hover:bg-[var(--color-canvas)] transition-colors cursor-pointer"
                          >
                            <div className="min-w-0 pr-3">
                              <p className="text-sm font-medium text-[var(--color-ink)] truncate">
                                {food.name}
                              </p>
                              <p className="text-xs text-[var(--color-muted)] tabular-nums truncate">
                                {food.unitLabel} (±{food.unitGrams} gr)
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="text-sm font-semibold tabular-nums text-[var(--color-ink)]">
                                {unitCal} kkal
                              </p>
                              <p className="text-[11px] text-[var(--color-subtle)] tabular-nums">
                                {food.per100g.calories}/100g
                              </p>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {/* === TAB 3: INPUT MANUAL / EDIT === */}
          {(isEditing || tab === 'manual') && (
            <form id="manual-meal-form" onSubmit={handleSaveManual} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-[var(--color-muted)] mb-1">
                  Nama makanan
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={mName}
                  onChange={(e) => setMName(e.target.value)}
                  placeholder="Misal: Tempe goreng rumah"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--color-canvas)] border border-[var(--color-line-strong)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-sage)]"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-[var(--color-muted)] mb-1">
                    Jumlah
                  </label>
                  <input
                    type="number"
                    min={0.1}
                    step="any"
                    required
                    value={mAmount}
                    onChange={(e) => setMAmount(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--color-canvas)] border border-[var(--color-line-strong)] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--color-muted)] mb-1">
                    Satuan
                  </label>
                  <select
                    value={mUnit}
                    onChange={(e) => setMUnit(e.target.value as PortionUnit)}
                    className="w-full min-h-[42px] px-2.5 rounded-xl bg-[var(--color-canvas)] border border-[var(--color-line-strong)] text-sm"
                  >
                    {ALL_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {UNIT_LABELS[u]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--color-muted)] mb-1">
                    Gram (opsional)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={mGrams}
                    onChange={(e) => setMGrams(e.target.value)}
                    placeholder="gr"
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--color-canvas)] border border-[var(--color-line-strong)] text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2">
                <div className="col-span-4 sm:col-span-1">
                  <label className="block text-xs font-medium text-[var(--color-ink)] mb-1">
                    Kalori (kkal)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={10000}
                    required
                    value={mCalories}
                    onChange={(e) => setMCalories(e.target.value)}
                    placeholder="0"
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--color-canvas)] border border-[var(--color-line-strong)] text-sm font-semibold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[var(--color-muted)] mb-1">Protein (g)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={mProtein}
                    onChange={(e) => setMProtein(e.target.value)}
                    placeholder="0"
                    className="w-full min-h-[42px] px-2.5 rounded-xl bg-[var(--color-canvas)] border border-[var(--color-line)] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[var(--color-muted)] mb-1">Karbo (g)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={mCarbs}
                    onChange={(e) => setMCarbs(e.target.value)}
                    placeholder="0"
                    className="w-full min-h-[42px] px-2.5 rounded-xl bg-[var(--color-canvas)] border border-[var(--color-line)] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[var(--color-muted)] mb-1">Lemak (g)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={mFat}
                    onChange={(e) => setMFat(e.target.value)}
                    placeholder="0"
                    className="w-full min-h-[42px] px-2.5 rounded-xl bg-[var(--color-canvas)] border border-[var(--color-line)] text-sm tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--color-muted)] mb-1">
                  Catatan (opsional)
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={mNote}
                  onChange={(e) => setMNote(e.target.value)}
                  placeholder="Misal: beli di warung dekat rumah"
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-[var(--color-canvas)] border border-[var(--color-line)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-sage)]"
                />
              </div>
            </form>
          )}

          {formError && (
            <p className="text-sm text-[var(--color-rose)] bg-[var(--color-rose-soft)] px-3.5 py-2.5 rounded-xl">
              {formError}
            </p>
          )}
        </div>

        {/* Footer sticky action */}
        <div className="px-5 py-3.5 border-t border-[var(--color-line)] bg-[var(--color-surface)] shrink-0 pb-safe">
          {!isEditing && tab === 'ai' ? (
            <button
              type="button"
              disabled={saving || aiItems.length === 0}
              onClick={handleSaveAiItems}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--color-sage)] hover:bg-[var(--color-sage-hover)] text-white text-sm font-medium transition-colors disabled:opacity-45 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              {saving
                ? 'Menyimpan...'
                : aiItems.length > 0
                  ? `Simpan ${aiItems.length} item (${aiTotalCalories.toLocaleString('id-ID')} kkal)`
                  : 'Hitung estimasi dulu untuk menyimpan'}
            </button>
          ) : !isEditing && tab === 'menu' ? (
            <button
              type="button"
              disabled={saving || !selectedFood}
              onClick={handleSaveMenuFood}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--color-sage)] hover:bg-[var(--color-sage-hover)] text-white text-sm font-medium transition-colors disabled:opacity-45 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              {saving
                ? 'Menyimpan...'
                : selectedFood && calculatedMenu
                  ? `Simpan ke Jurnal (${calculatedMenu.calories} kkal)`
                  : 'Pilih menu dulu'}
            </button>
          ) : (
            <button
              type="submit"
              form="manual-meal-form"
              disabled={saving}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--color-sage)] hover:bg-[var(--color-sage-hover)] text-white text-sm font-medium transition-colors disabled:opacity-60 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              {saving ? 'Menyimpan...' : isEditing ? 'Simpan Perubahan' : 'Simpan ke Jurnal'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

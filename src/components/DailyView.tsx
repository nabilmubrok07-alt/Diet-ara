import { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Heart,
  Pencil,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import {
  addDays,
  formatDateLong,
  formatNumber,
  formatUploadClock,
  formatUploadFull,
  getDayNumber,
  getDayShortLabel,
  getTodayKey,
  getWeekDates,
} from '../lib/dateUtils';
import {
  addPartnerNote,
  deleteMealEntry,
  deletePartnerNote,
  fetchMealPhotoUrl,
} from '../lib/firestoreService';
import {
  MEAL_TYPE_LABELS,
  MEAL_TYPE_ORDER,
  SOURCE_LABELS,
  UNIT_LABELS,
  type JournalSpace,
  type MealEntry,
  type MealType,
  type PartnerNote,
} from '../types';

import emptyImage from '../assets/images/mam_ara_empty_cute_1797824470762.jpg';

const EMPTY_IMAGE = emptyImage;

interface DailyViewProps {
  space: JournalSpace;
  uid: string;
  nickname: string;
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  entries: MealEntry[];
  weekDatesWithEntries: Set<string>;
  notes: PartnerNote[];
  loading: boolean;
  onOpenAdd: (mealType?: MealType) => void;
  onEditEntry: (entry: MealEntry) => void;
  onOpenPhoto: (
    imageUrl: string,
    title: string,
    subtitle: string,
    uploadedAtLabel: string,
  ) => void;
  onToast: (message: string) => void;
}

function MealPhotoThumb({
  spaceId,
  entry,
  onOpen,
}: {
  spaceId: string;
  entry: MealEntry;
  onOpen: (url: string) => void;
}) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!entry.hasPhoto || !entry.photoId) return;
    void fetchMealPhotoUrl(spaceId, entry.photoId)
      .then((res) => {
        if (active && res) setUrl(res);
      })
      .catch(() => {
        // leave subtle icon placeholder
      });
    return () => {
      active = false;
    };
  }, [spaceId, entry.hasPhoto, entry.photoId]);

  if (!entry.hasPhoto) return null;

  return (
    <button
      type="button"
      onClick={() => url && onOpen(url)}
      aria-label={`Lihat foto ${entry.name}`}
      className="w-12 h-12 rounded-xl overflow-hidden bg-[var(--color-surface-soft)] border border-[var(--color-line)] shrink-0 flex items-center justify-center cursor-pointer hover:opacity-90 transition-opacity"
    >
      {url ? (
        <img
          src={url}
          alt={entry.name}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      ) : (
        <Camera className="w-4 h-4 text-[var(--color-subtle)]" />
      )}
    </button>
  );
}

export function DailyView({
  space,
  uid,
  nickname,
  selectedDate,
  onSelectDate,
  entries,
  weekDatesWithEntries,
  notes,
  loading,
  onOpenAdd,
  onEditEntry,
  onOpenPhoto,
  onToast,
}: DailyViewProps) {
  const [noteText, setNoteText] = useState('');
  const [sendingNote, setSendingNote] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const todayKey = getTodayKey();
  const weekDates = useMemo(() => getWeekDates(selectedDate), [selectedDate]);

  const totals = useMemo(() => {
    return entries.reduce(
      (acc, e) => ({
        calories: acc.calories + e.calories,
        protein: acc.protein + e.protein,
        carbs: acc.carbs + e.carbs,
        fat: acc.fat + e.fat,
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 },
    );
  }, [entries]);

  const grouped = useMemo(() => {
    const map: Record<MealType, MealEntry[]> = {
      sarapan: [],
      siang: [],
      malam: [],
      camilan: [],
    };
    entries.forEach((e) => {
      map[e.mealType].push(e);
    });
    return map;
  }, [entries]);

  const target = space.dailyCalorieTarget;
  const maintenance = space.maintenanceCalories;
  const remaining = target - totals.calories;
  const isOverTarget = remaining < 0;
  const deficitToday = maintenance - totals.calories;
  const ratio = target > 0 ? Math.min(1, totals.calories / target) : 0;

  // Progress ring SVG math
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - ratio);

  const latestNote = notes[0] || null;

  async function handleSendNote(e: React.FormEvent) {
    e.preventDefault();
    const msg = noteText.trim();
    if (!msg) return;
    setSendingNote(true);
    try {
      await addPartnerNote({
        spaceId: space.id,
        uid,
        nickname,
        date: todayKey,
        message: msg,
      });
      setNoteText('');
      onToast('Catatan semangat terkirim');
    } catch {
      onToast('Gagal mengirim catatan');
    } finally {
      setSendingNote(false);
    }
  }

  async function handleDelete(entry: MealEntry) {
    setDeletingId(entry.id);
    try {
      await deleteMealEntry(space.id, entry);
      onToast(`${entry.name} dihapus`);
    } catch {
      onToast('Gagal menghapus catatan');
    } finally {
      setDeletingId(null);
    }
  }

  async function handleDeleteNote(noteId: string) {
    try {
      await deletePartnerNote(space.id, noteId);
    } catch {
      onToast('Gagal menghapus catatan semangat');
    }
  }

  return (
    <div className="space-y-6">
      {/* Horizontal Week Date Strip */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onSelectDate(addDays(selectedDate, -7))}
          aria-label="Minggu sebelumnya"
          className="min-h-[44px] min-w-[40px] flex items-center justify-center rounded-xl text-[var(--color-muted)] hover:bg-[var(--color-surface)] hover:text-[var(--color-ink)] transition-colors shrink-0 cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <div className="flex-1 grid grid-cols-7 gap-1 sm:gap-2">
          {weekDates.map((dk) => {
            const active = dk === selectedDate;
            const isToday = dk === todayKey;
            const hasData = weekDatesWithEntries.has(dk);
            return (
              <button
                key={dk}
                type="button"
                onClick={() => onSelectDate(dk)}
                className={`min-h-[58px] py-2 rounded-2xl flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--color-sage)] text-white'
                    : isToday
                      ? 'bg-[var(--color-sage-soft)] text-[var(--color-sage-ink)] hover:bg-[var(--color-sage)]/15'
                      : 'bg-[var(--color-surface)] text-[var(--color-ink)] hover:bg-[var(--color-surface-soft)] border border-[var(--color-line)]'
                }`}
              >
                <span
                  className={`text-[11px] font-medium ${
                    active ? 'text-white/85' : 'text-[var(--color-muted)]'
                  }`}
                >
                  {getDayShortLabel(dk)}
                </span>
                <span className="text-sm sm:text-base font-semibold tabular-nums leading-none">
                  {getDayNumber(dk)}
                </span>
                <span
                  className={`w-1.5 h-1.5 rounded-full mt-0.5 ${
                    hasData
                      ? active
                        ? 'bg-white'
                        : 'bg-[var(--color-sage)]'
                      : 'bg-transparent'
                  }`}
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onSelectDate(addDays(selectedDate, 7))}
          aria-label="Minggu berikutnya"
          className="min-h-[44px] min-w-[40px] flex items-center justify-center rounded-xl text-[var(--color-muted)] hover:bg-[var(--color-surface)] hover:text-[var(--color-ink)] transition-colors shrink-0 cursor-pointer"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* Balanced 2-Column Desktop Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left column: Daily Summary & Partner Note */}
        <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-20">
          <section className="bg-[var(--color-surface)] border border-[var(--color-line)] rounded-2xl p-6">
            <div className="flex items-center justify-between gap-2 mb-5">
              <div>
                <p className="text-xs text-[var(--color-muted)]">
                  Hai {nickname} · Ringkasan harian
                </p>
                <h1 className="font-display text-xl sm:text-2xl font-semibold text-[var(--color-ink)]">
                  {formatDateLong(selectedDate)}
                </h1>
              </div>
              {selectedDate !== todayKey && (
                <button
                  type="button"
                  onClick={() => onSelectDate(todayKey)}
                  className="text-xs font-medium text-[var(--color-sage-ink)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Ke hari ini
                </button>
              )}
            </div>

            {/* Calorie ring + core stats */}
            <div className="flex items-center gap-5 sm:gap-6">
              <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 136 136">
                  <circle
                    cx="68"
                    cy="68"
                    r={radius}
                    fill="none"
                    stroke="#F4E6E2"
                    strokeWidth="10"
                  />
                  <circle
                    cx="68"
                    cy="68"
                    r={radius}
                    fill="none"
                    stroke={isOverTarget ? '#C47A3B' : '#4B7A5E'}
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                    className="transition-[stroke-dashoffset] duration-300"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-2xl font-semibold tabular-nums leading-none text-[var(--color-ink)]">
                    {formatNumber(totals.calories)}
                  </span>
                  <span className="text-[11px] text-[var(--color-muted)] tabular-nums mt-1">
                    / {formatNumber(target)} kkal
                  </span>
                </div>
              </div>

              <div className="flex-1 min-w-0 space-y-2.5">
                <div>
                  <p className="text-xs text-[var(--color-muted)]">
                    {isOverTarget ? 'Melewati target harian' : 'Sisa kalori hari ini'}
                  </p>
                  <p
                    className={`text-2xl font-semibold tabular-nums ${
                      isOverTarget ? 'text-[var(--color-amber-ink)]' : 'text-[var(--color-matcha-ink)]'
                    }`}
                  >
                    {isOverTarget ? '+' : ''}
                    {formatNumber(Math.abs(remaining))}{' '}
                    <span className="text-sm font-normal">kkal</span>
                  </p>
                </div>

                {entries.length > 0 && (
                  <p className="text-xs text-[var(--color-muted)] tabular-nums leading-relaxed">
                    {deficitToday >= 0
                      ? `Masuk defisit ${formatNumber(deficitToday)} kkal dari pemeliharaan (${formatNumber(maintenance)}).`
                      : `Surplus ${formatNumber(Math.abs(deficitToday))} kkal di atas pemeliharaan (${formatNumber(maintenance)}).`}
                  </p>
                )}
              </div>
            </div>

            {/* Macro summary row */}
            <div className="grid grid-cols-3 gap-3 mt-6 pt-5 border-t border-[var(--color-line)]">
              <div>
                <p className="text-xs text-[var(--color-muted)]">Protein</p>
                <p className="text-base font-semibold tabular-nums text-[var(--color-ink)]">
                  {Math.round(totals.protein)} <span className="text-xs font-normal text-[var(--color-muted)]">g</span>
                </p>
              </div>
              <div>
                <p className="text-xs text-[var(--color-muted)]">Karbo</p>
                <p className="text-base font-semibold tabular-nums text-[var(--color-ink)]">
                  {Math.round(totals.carbs)} <span className="text-xs font-normal text-[var(--color-muted)]">g</span>
                </p>
              </div>
              <div>
                <p className="text-xs text-[var(--color-muted)]">Lemak</p>
                <p className="text-base font-semibold tabular-nums text-[var(--color-ink)]">
                  {Math.round(totals.fat)} <span className="text-xs font-normal text-[var(--color-muted)]">g</span>
                </p>
              </div>
            </div>

            {/* Primary Add CTA inside card on desktop & quick reach */}
            <button
              type="button"
              onClick={() => onOpenAdd()}
              className="w-full min-h-[46px] mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--color-sage)] hover:bg-[var(--color-sage-hover)] text-white text-sm font-medium transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Catat Mam
            </button>
          </section>

          {/* Catatan Semangat Pasangan */}
          <section className="bg-[var(--color-surface)] border border-[var(--color-line)] rounded-2xl p-5">
            <div className="flex items-center gap-2 text-[var(--color-ink)] mb-3">
              <Heart className="w-4 h-4 text-[var(--color-sage)]" />
              <h2 className="text-sm font-semibold">Catatan semangat</h2>
            </div>

            {latestNote ? (
              <div className="mb-3.5 pb-3.5 border-b border-[var(--color-line)] flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm text-[var(--color-ink)] leading-relaxed">
                    &ldquo;{latestNote.message}&rdquo;
                  </p>
                  <p className="text-xs text-[var(--color-muted)] mt-1">
                    {latestNote.authorName} · {latestNote.date === todayKey ? 'Hari ini' : latestNote.date}
                  </p>
                </div>
                {latestNote.authorUid === uid && (
                  <button
                    type="button"
                    onClick={() => handleDeleteNote(latestNote.id)}
                    aria-label="Hapus catatan"
                    className="p-1.5 text-[var(--color-subtle)] hover:text-[var(--color-rose)] transition-colors shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ) : (
              <p className="text-xs text-[var(--color-muted)] mb-3">
                Tinggalkan pesan singkat biar pasangan makin semangat jaga makan hari ini.
              </p>
            )}

            <form onSubmit={handleSendNote} className="flex items-center gap-2">
              <input
                type="text"
                maxLength={280}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Tulis semangat singkat..."
                className="flex-1 min-h-[40px] px-3 rounded-xl bg-[var(--color-canvas)] border border-[var(--color-line)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-sage)]"
              />
              <button
                type="submit"
                disabled={sendingNote || !noteText.trim()}
                aria-label="Kirim catatan semangat"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-[var(--color-sage-soft)] text-[var(--color-sage-ink)] hover:bg-[var(--color-sage)] hover:text-white transition-colors disabled:opacity-45 cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </section>
        </div>

        {/* Right column: Meals List */}
        <div className="lg:col-span-7 space-y-4">
          {loading ? (
            <div className="bg-[var(--color-surface)] border border-[var(--color-line)] rounded-2xl p-6 space-y-4">
              {[1, 2, 3].map((n) => (
                <div key={n} className="animate-pulse flex items-center justify-between gap-4 py-2">
                  <div className="space-y-2 flex-1">
                    <div className="h-4 bg-[var(--color-surface-soft)] rounded w-2/5" />
                    <div className="h-3 bg-[var(--color-surface-soft)] rounded w-3/5" />
                  </div>
                  <div className="h-5 bg-[var(--color-surface-soft)] rounded w-16" />
                </div>
              ))}
            </div>
          ) : entries.length === 0 ? (
            <div className="bg-[var(--color-surface)] border border-[var(--color-line)] rounded-2xl overflow-hidden">
              <div className="h-48 sm:h-56 bg-[var(--color-surface-soft)] overflow-hidden">
                <img
                  src={EMPTY_IMAGE}
                  alt="Buah segar dan es teh tawar di atas piring keramik"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6 text-center max-w-md mx-auto">
                <h2 className="font-display text-xl font-semibold text-[var(--color-ink)] mb-1.5">
                  Belum ada catatan mam hari ini
                </h2>
                <p className="text-sm text-[var(--color-muted)] leading-relaxed mb-5">
                  Yuk mulai tulis makanan pertama Ara — bisa ketik santai ke AI, foto piring cantik, atau cari menu per gram.
                </p>
                <button
                  type="button"
                  onClick={() => onOpenAdd('sarapan')}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-full bg-[var(--color-sage)] hover:bg-[var(--color-sage-hover)] text-white text-sm font-medium transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Catat mam pertama
                </button>
              </div>
            </div>
          ) : (
            MEAL_TYPE_ORDER.map((mt) => {
              const items = grouped[mt];
              const sectionCal = items.reduce((s, e) => s + e.calories, 0);
              return (
                <section
                  key={mt}
                  className="bg-[var(--color-surface)] border border-[var(--color-line)] rounded-2xl overflow-hidden"
                >
                  <div className="px-5 py-3.5 border-b border-[var(--color-line)] flex items-center justify-between gap-3">
                    <div className="flex items-baseline gap-2.5">
                      <h2 className="text-sm font-semibold text-[var(--color-ink)]">
                        {MEAL_TYPE_LABELS[mt]}
                      </h2>
                      <span className="text-xs text-[var(--color-muted)] tabular-nums">
                        {formatNumber(sectionCal)} kkal
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenAdd(mt)}
                      className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg text-xs font-medium text-[var(--color-sage-ink)] hover:bg-[var(--color-sage-soft)] transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Tambah
                    </button>
                  </div>

                  {items.length === 0 ? (
                    <p className="px-5 py-4 text-xs text-[var(--color-subtle)]">
                      Belum ada {MEAL_TYPE_LABELS[mt].toLowerCase()}.
                    </p>
                  ) : (
                    <ul className="divide-y divide-[var(--color-line)]">
                      {items.map((entry) => (
                        <li
                          key={entry.id}
                          className="px-5 py-3.5 flex items-start gap-3 hover:bg-[var(--color-canvas)]/70 transition-colors"
                        >
                          <MealPhotoThumb
                            spaceId={space.id}
                            entry={entry}
                            onOpen={(url) =>
                              onOpenPhoto(
                                url,
                                entry.name,
                                `${entry.amount} ${UNIT_LABELS[entry.unit]} · ${formatNumber(entry.calories)} kkal · oleh ${entry.createdByName}`,
                                formatUploadFull(entry.createdAt, entry.date, entry.time),
                              )
                            }
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-baseline justify-between gap-2">
                              <p className="text-sm font-medium text-[var(--color-ink)] truncate">
                                {entry.name}
                              </p>
                              <span className="text-sm font-semibold tabular-nums text-[var(--color-ink)] shrink-0">
                                {formatNumber(entry.calories)} <span className="text-xs font-normal text-[var(--color-muted)]">kkal</span>
                              </span>
                            </div>
                            <p className="text-xs text-[var(--color-muted)] tabular-nums mt-0.5 leading-relaxed">
                              {entry.amount} {UNIT_LABELS[entry.unit]}
                              {entry.unit !== 'gram' && entry.grams > 0 ? ` (±${entry.grams} gr)` : ''}
                              {' · '}
                              Up jam {formatUploadClock(entry.createdAt, entry.time)}
                              {' · '}
                              {SOURCE_LABELS[entry.source]}
                              {' · '}
                              oleh {entry.createdByName}
                            </p>
                            {entry.note && (
                              <p className="text-xs text-[var(--color-subtle)] mt-1 leading-relaxed">
                                {entry.note}
                              </p>
                            )}
                            <div className="flex items-center gap-1 mt-1.5 -ml-1.5">
                              <button
                                type="button"
                                onClick={() => onEditEntry(entry)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs text-[var(--color-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-surface-soft)] transition-colors cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" />
                                Edit
                              </button>
                              <button
                                type="button"
                                disabled={deletingId === entry.id}
                                onClick={() => handleDelete(entry)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs text-[var(--color-muted)] hover:text-[var(--color-rose)] hover:bg-[var(--color-rose-soft)] transition-colors disabled:opacity-50 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                                {deletingId === entry.id ? 'Menghapus...' : 'Hapus'}
                              </button>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

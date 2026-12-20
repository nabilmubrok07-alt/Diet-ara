import { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Clock,
  Pencil,
  Plus,
} from 'lucide-react';
import {
  formatDateLong,
  formatMonthLong,
  formatNumber,
  formatUploadClock,
  formatUploadFull,
  getDayNumber,
  getMonthCalendarCells,
  getTodayKey,
  shiftMonth,
} from '../lib/dateUtils';
import { fetchMealPhotoUrl } from '../lib/firestoreService';
import {
  MEAL_TYPE_LABELS,
  SOURCE_LABELS,
  UNIT_LABELS,
  type JournalSpace,
  type MealEntry,
} from '../types';

interface GalleryViewProps {
  space: JournalSpace;
  monthKey: string;
  onChangeMonth: (nextMonth: string) => void;
  monthEntries: MealEntry[];
  loading: boolean;
  onEditEntry: (entry: MealEntry) => void;
  onAddForDate: (dateKey: string) => void;
  onOpenPhoto: (imageUrl: string, title: string, subtitle: string, uploadedAtLabel: string) => void;
}

const WEEKDAY_HEADERS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

function GalleryPhotoCardImage({
  spaceId,
  entry,
  onOpen,
}: {
  spaceId: string;
  entry: MealEntry;
  onOpen: (url: string) => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    if (!entry.hasPhoto || !entry.photoId) return;
    void fetchMealPhotoUrl(spaceId, entry.photoId)
      .then((res) => {
        if (!active) return;
        if (res) setUrl(res);
        else setFailed(true);
      })
      .catch(() => {
        if (active) setFailed(true);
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
      aria-label={`Perbesar foto ${entry.name}`}
      className="relative w-full aspect-[4/3] bg-[var(--color-surface-soft)] overflow-hidden flex items-center justify-center group cursor-pointer"
    >
      {url ? (
        <img
          src={url}
          alt={entry.name}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      ) : (
        <div className="flex flex-col items-center gap-1 text-[var(--color-subtle)]">
          <Camera className="w-5 h-5" />
          <span className="text-[11px]">{failed ? 'Foto belum termuat' : 'Memuat foto...'}</span>
        </div>
      )}
    </button>
  );
}

export function GalleryView({
  space,
  monthKey,
  onChangeMonth,
  monthEntries,
  loading,
  onEditEntry,
  onAddForDate,
  onOpenPhoto,
}: GalleryViewProps) {
  const todayKey = getTodayKey();
  const [selectedDayFilter, setSelectedDayFilter] = useState<string | null>(null);
  const [onlyWithPhoto, setOnlyWithPhoto] = useState(false);

  // Reset selected date filter whenever user switches month
  useEffect(() => {
    setSelectedDayFilter(null);
  }, [monthKey]);

  const calendarCells = useMemo(() => getMonthCalendarCells(monthKey), [monthKey]);

  const dayMeta = useMemo(() => {
    const map = new Map<string, { count: number; photoCount: number; calories: number }>();
    monthEntries.forEach((e) => {
      const prev = map.get(e.date) || { count: 0, photoCount: 0, calories: 0 };
      map.set(e.date, {
        count: prev.count + 1,
        photoCount: prev.photoCount + (e.hasPhoto ? 1 : 0),
        calories: prev.calories + e.calories,
      });
    });
    return map;
  }, [monthEntries]);

  const totalPhotosInMonth = useMemo(
    () => monthEntries.filter((e) => e.hasPhoto).length,
    [monthEntries],
  );

  const groupedDates = useMemo(() => {
    const filtered = monthEntries.filter((e) => {
      if (selectedDayFilter && e.date !== selectedDayFilter) return false;
      if (onlyWithPhoto && !e.hasPhoto) return false;
      return true;
    });

    const map = new Map<string, MealEntry[]>();
    filtered.forEach((e) => {
      const arr = map.get(e.date) || [];
      arr.push(e);
      map.set(e.date, arr);
    });

    return Array.from(map.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([date, items]) => ({
        date,
        items: [...items].sort((a, b) => a.time.localeCompare(b.time)),
        totalCalories: items.reduce((s, item) => s + item.calories, 0),
        photoCount: items.filter((item) => item.hasPhoto).length,
      }));
  }, [monthEntries, selectedDayFilter, onlyWithPhoto]);

  return (
    <div className="space-y-6">
      {/* Header & Month switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <p className="text-xs text-[var(--color-muted)]">
            Riwayat &amp; foto makanan per tanggal
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--color-ink)]">
            Galeri {formatMonthLong(monthKey)}
          </h1>
        </div>

        <div className="flex items-center gap-1.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => onChangeMonth(shiftMonth(monthKey, -1))}
            aria-label="Bulan sebelumnya"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-[var(--color-surface)] border border-[var(--color-line)] text-[var(--color-muted)] hover:text-[var(--color-ink)] cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onChangeMonth(todayKey.slice(0, 7))}
            className="min-h-[40px] px-3 rounded-xl bg-[var(--color-surface)] border border-[var(--color-line)] text-xs font-medium text-[var(--color-ink)] hover:bg-[var(--color-surface-soft)] cursor-pointer whitespace-nowrap"
          >
            Bulan ini
          </button>
          <button
            type="button"
            onClick={() => onChangeMonth(shiftMonth(monthKey, 1))}
            aria-label="Bulan berikutnya"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-[var(--color-surface)] border border-[var(--color-line)] text-[var(--color-muted)] hover:text-[var(--color-ink)] cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Compact Monthly Date Picker Calendar */}
        <section className="lg:col-span-4 bg-[var(--color-surface)] border border-[var(--color-line)] rounded-2xl p-5 lg:sticky lg:top-20">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-[var(--color-ink)]">Pilih tanggal</h2>
            <span className="text-xs text-[var(--color-muted)] tabular-nums">
              {totalPhotosInMonth} foto bulan ini
            </span>
          </div>

          <div className="grid grid-cols-7 gap-1 mb-1">
            {WEEKDAY_HEADERS.map((d) => (
              <div
                key={d}
                className="text-center text-[11px] font-medium text-[var(--color-subtle)] py-1"
              >
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((dk, idx) => {
              if (!dk) {
                return <div key={`empty-${idx}`} className="aspect-square" />;
              }
              const info = dayMeta.get(dk);
              const isSelected = selectedDayFilter === dk;
              const isToday = dk === todayKey;
              return (
                <button
                  key={dk}
                  type="button"
                  onClick={() => setSelectedDayFilter(isSelected ? null : dk)}
                  className={`aspect-square rounded-xl flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--color-sage)] text-white'
                      : isToday
                        ? 'bg-[var(--color-sage-soft)] text-[var(--color-sage-ink)] font-semibold'
                        : info
                          ? 'bg-[var(--color-canvas)] text-[var(--color-ink)] hover:bg-[var(--color-surface-soft)]'
                          : 'text-[var(--color-subtle)] hover:bg-[var(--color-surface-soft)]'
                  }`}
                >
                  <span className="text-xs tabular-nums leading-none">{getDayNumber(dk)}</span>
                  <div className="flex items-center gap-0.5 h-1.5">
                    {info && info.photoCount > 0 ? (
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isSelected ? 'bg-white' : 'bg-[var(--color-sage)]'
                        }`}
                        aria-hidden="true"
                      />
                    ) : info ? (
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isSelected ? 'bg-white/70' : 'bg-[var(--color-line-strong)]'
                        }`}
                        aria-hidden="true"
                      />
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>

          <p className="text-[11px] text-[var(--color-subtle)] mt-3 leading-relaxed">
            Titik hijau = ada foto mam · Titik krem = ada catatan · Klik tanggal lagi untuk menampilkan semua hari.
          </p>

          {/* Filters */}
          <div className="mt-4 pt-4 border-t border-[var(--color-line)] flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setOnlyWithPhoto(false)}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                !onlyWithPhoto
                  ? 'bg-[var(--color-sage)] text-white'
                  : 'bg-[var(--color-surface-soft)] text-[var(--color-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              Semua catatan
            </button>
            <button
              type="button"
              onClick={() => setOnlyWithPhoto(true)}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                onlyWithPhoto
                  ? 'bg-[var(--color-sage)] text-white'
                  : 'bg-[var(--color-surface-soft)] text-[var(--color-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              Hanya ada foto
            </button>
          </div>
        </section>

        {/* Right: Chronological Date-by-Date Photo Journal */}
        <div className="lg:col-span-8 space-y-5">
          {loading ? (
            <div className="bg-[var(--color-surface)] border border-[var(--color-line)] rounded-2xl p-6 space-y-4">
              {[1, 2].map((n) => (
                <div key={n} className="animate-pulse space-y-2">
                  <div className="h-5 bg-[var(--color-surface-soft)] rounded w-48" />
                  <div className="h-32 bg-[var(--color-surface-soft)] rounded-xl w-full" />
                </div>
              ))}
            </div>
          ) : groupedDates.length === 0 ? (
            <div className="bg-[var(--color-surface)] border border-[var(--color-line)] rounded-2xl p-8 text-center">
              <Camera className="w-7 h-7 text-[var(--color-subtle)] mx-auto mb-2.5" />
              <h2 className="font-display text-xl font-semibold text-[var(--color-ink)] mb-1">
                {selectedDayFilter
                  ? `Belum ada ${onlyWithPhoto ? 'foto ' : ''}catatan di ${formatDateLong(selectedDayFilter)}`
                  : onlyWithPhoto
                    ? 'Belum ada foto makanan di bulan ini'
                    : 'Belum ada catatan makanan di bulan ini'}
              </h2>
              <p className="text-sm text-[var(--color-muted)] leading-relaxed mb-5 max-w-md mx-auto">
                {selectedDayFilter
                  ? 'Kamu bisa langsung mencatat makanan atau mengunggah foto untuk tanggal ini.'
                  : 'Setiap kali Ara foto makanan saat mencatat, fotonya otomatis tersimpan dan muncul rapi per tanggal di sini.'}
              </p>
              <button
                type="button"
                onClick={() => onAddForDate(selectedDayFilter || todayKey)}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-5 rounded-xl bg-[var(--color-sage)] hover:bg-[var(--color-sage-hover)] text-white text-sm font-medium transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Catat mam {selectedDayFilter ? `tgl ${getDayNumber(selectedDayFilter)}` : 'hari ini'}
              </button>
            </div>
          ) : (
            groupedDates.map((group) => (
              <section
                key={group.date}
                className="bg-[var(--color-surface)] border border-[var(--color-line)] rounded-2xl overflow-hidden"
              >
                <div className="px-5 py-3.5 border-b border-[var(--color-line)] flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-[var(--color-ink)]">
                      {formatDateLong(group.date)}
                    </h2>
                    <p className="text-xs text-[var(--color-muted)] tabular-nums">
                      {group.items.length} catatan · {group.photoCount} foto · Total{' '}
                      {formatNumber(group.totalCalories)} kkal
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAddForDate(group.date)}
                    className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg text-xs font-medium text-[var(--color-sage-ink)] hover:bg-[var(--color-sage-soft)] transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Tambah
                  </button>
                </div>

                <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {group.items.map((entry) => {
                    const uploadClock = formatUploadClock(entry.createdAt, entry.time);
                    const uploadFull = formatUploadFull(entry.createdAt, entry.date, entry.time);
                    return (
                      <article
                        key={entry.id}
                        className="rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] overflow-hidden flex flex-col"
                      >
                        <GalleryPhotoCardImage
                          spaceId={space.id}
                          entry={entry}
                          onOpen={(url) =>
                            onOpenPhoto(
                              url,
                              entry.name,
                              `${entry.amount} ${UNIT_LABELS[entry.unit]} · ${formatNumber(entry.calories)} kkal · oleh ${entry.createdByName}`,
                              uploadFull,
                            )
                          }
                        />
                        <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                          <div>
                            <div className="flex items-baseline justify-between gap-2">
                              <h3 className="text-sm font-semibold text-[var(--color-ink)] truncate">
                                {entry.name}
                              </h3>
                              <span className="text-sm font-semibold tabular-nums text-[var(--color-sage-ink)] shrink-0">
                                {formatNumber(entry.calories)} kkal
                              </span>
                            </div>
                            <p className="text-xs text-[var(--color-muted)] tabular-nums mt-0.5">
                              {MEAL_TYPE_LABELS[entry.mealType]} · {entry.amount} {UNIT_LABELS[entry.unit]}
                              {entry.unit !== 'gram' && entry.grams > 0 ? ` (±${entry.grams} gr)` : ''}
                              {' · '}
                              {SOURCE_LABELS[entry.source]}
                            </p>
                            {entry.note && (
                              <p className="text-xs text-[var(--color-subtle)] mt-1 leading-relaxed">
                                {entry.note}
                              </p>
                            )}
                          </div>

                          <div className="pt-2 border-t border-[var(--color-line)] flex items-center justify-between gap-2 text-[11px] text-[var(--color-muted)] tabular-nums">
                            <span className="inline-flex items-center gap-1 truncate">
                              <Clock className="w-3 h-3 shrink-0" />
                              Up jam {uploadClock} · {entry.createdByName}
                            </span>
                            <button
                              type="button"
                              onClick={() => onEditEntry(entry)}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-[var(--color-surface)] hover:text-[var(--color-ink)] transition-colors shrink-0 cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                              {entry.hasPhoto ? 'Edit' : '+ Foto'}
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

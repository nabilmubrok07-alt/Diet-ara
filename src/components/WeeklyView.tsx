import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Award, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  addDays,
  formatDateShort,
  formatNumber,
  formatWeekRange,
  getDayShortLabel,
  getTodayKey,
  getWeekDates,
} from '../lib/dateUtils';
import type { JournalSpace, MealEntry } from '../types';

interface WeeklyViewProps {
  space: JournalSpace;
  anchorDate: string;
  onChangeAnchorDate: (dateKey: string) => void;
  weekEntries: MealEntry[];
  onJumpToDate: (dateKey: string) => void;
}

export function WeeklyView({
  space,
  anchorDate,
  onChangeAnchorDate,
  weekEntries,
  onJumpToDate,
}: WeeklyViewProps) {
  const todayKey = getTodayKey();
  const weekDates = useMemo(() => getWeekDates(anchorDate), [anchorDate]);
  const isCurrentWeek = weekDates.includes(todayKey);

  const dayRows = useMemo(() => {
    const byDate = new Map<string, { calories: number; count: number }>();
    weekEntries.forEach((e) => {
      const prev = byDate.get(e.date) || { calories: 0, count: 0 };
      byDate.set(e.date, { calories: prev.calories + e.calories, count: prev.count + 1 });
    });

    return weekDates.map((dk) => {
      const rec = byDate.get(dk) || { calories: 0, count: 0 };
      const hasData = rec.count > 0;
      const deficitVsMaintenance = hasData ? space.maintenanceCalories - rec.calories : 0;
      const diffVsTarget = hasData ? space.dailyCalorieTarget - rec.calories : 0;
      return {
        date: dk,
        dayShort: getDayShortLabel(dk),
        dateShort: formatDateShort(dk),
        calories: rec.calories,
        count: rec.count,
        hasData,
        deficitVsMaintenance,
        diffVsTarget,
        isOverTarget: hasData && rec.calories > space.dailyCalorieTarget,
      };
    });
  }, [weekDates, weekEntries, space.maintenanceCalories, space.dailyCalorieTarget]);

  const summary = useMemo(() => {
    const logged = dayRows.filter((d) => d.hasData);
    const totalCalories = logged.reduce((s, d) => s + d.calories, 0);
    const avgCalories = logged.length > 0 ? Math.round(totalCalories / logged.length) : 0;
    const totalDeficit = logged.reduce((s, d) => s + d.deficitVsMaintenance, 0);
    const daysOnTarget = logged.filter((d) => !d.isOverTarget).length;
    const targetForLoggedDays = logged.length * Math.max(0, space.maintenanceCalories - space.dailyCalorieTarget);
    const weeklyTarget = space.weeklyDeficitTarget;
    return {
      loggedCount: logged.length,
      totalCalories,
      avgCalories,
      totalDeficit,
      daysOnTarget,
      targetForLoggedDays,
      weeklyTarget,
    };
  }, [dayRows, space.maintenanceCalories, space.dailyCalorieTarget, space.weeklyDeficitTarget]);

  const deficitRatio =
    summary.weeklyTarget > 0
      ? Math.max(0, Math.min(1, summary.totalDeficit / summary.weeklyTarget))
      : 0;

  const isInDeficit = summary.loggedCount > 0 && summary.totalDeficit > 0;
  const hitWeeklyGoal =
    summary.weeklyTarget > 0 && summary.totalDeficit >= summary.weeklyTarget;

  return (
    <div className="space-y-6">
      {/* Header & Week Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <p className="text-xs text-[var(--color-muted)]">Rekap Senin–Minggu</p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--color-ink)]">
            {formatWeekRange(weekDates)}
          </h1>
        </div>

        <div className="flex items-center gap-1.5 self-start sm:self-auto">
          {!isCurrentWeek && (
            <button
              type="button"
              onClick={() => onChangeAnchorDate(todayKey)}
              className="min-h-[40px] px-3 rounded-xl bg-[var(--color-sage-soft)] text-[var(--color-sage-ink)] text-xs font-medium hover:opacity-90 transition-opacity whitespace-nowrap cursor-pointer"
            >
              Minggu ini
            </button>
          )}
          <button
            type="button"
            onClick={() => onChangeAnchorDate(addDays(anchorDate, -7))}
            aria-label="Minggu sebelumnya"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-[var(--color-surface)] border border-[var(--color-line)] text-[var(--color-muted)] hover:text-[var(--color-ink)] cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onChangeAnchorDate(addDays(anchorDate, 7))}
            aria-label="Minggu berikutnya"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-[var(--color-surface)] border border-[var(--color-line)] text-[var(--color-muted)] hover:text-[var(--color-ink)] cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Celebratory Weekly Deficit Banner */}
      <section
        className={`rounded-3xl border p-6 ${
          summary.loggedCount === 0
            ? 'bg-[var(--color-surface)] border-[var(--color-line)]'
            : isInDeficit
              ? 'bg-[var(--color-matcha-soft)] border-[var(--color-matcha)]/25'
              : 'bg-[var(--color-amber-soft)] border-[var(--color-amber)]/25'
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              {isInDeficit && <Award className="w-5 h-5 text-[var(--color-matcha-ink)]" />}
              <span
                className={`text-xs font-medium ${
                  summary.loggedCount === 0
                    ? 'text-[var(--color-muted)]'
                    : isInDeficit
                      ? 'text-[var(--color-matcha-ink)]'
                      : 'text-[var(--color-amber-ink)]'
                }`}
              >
                {summary.loggedCount === 0
                  ? 'Belum ada catatan minggu ini'
                  : hitWeeklyGoal
                    ? 'Yeay! Target defisit mingguan tercapai'
                    : isInDeficit
                      ? 'Masuk zona defisit cantik'
                      : 'Di atas batas pemeliharaan'}
              </span>
            </div>

            <div className="flex items-baseline gap-2 flex-wrap">
              <span
                className={`font-display text-3xl sm:text-4xl font-semibold tabular-nums ${
                  summary.loggedCount === 0
                    ? 'text-[var(--color-ink)]'
                    : isInDeficit
                      ? 'text-[var(--color-matcha-ink)]'
                      : 'text-[var(--color-amber-ink)]'
                }`}
              >
                {summary.loggedCount === 0
                  ? '0 kkal'
                  : isInDeficit
                    ? `-${formatNumber(summary.totalDeficit)} kkal`
                    : `+${formatNumber(Math.abs(summary.totalDeficit))} kkal`}
              </span>
              {summary.weeklyTarget > 0 && (
                <span className="text-sm text-[var(--color-muted)] tabular-nums">
                  dari target defisit -{formatNumber(summary.weeklyTarget)} kkal/minggu
                </span>
              )}
            </div>

            <p className="text-sm text-[var(--color-ink)]/80 leading-relaxed max-w-2xl">
              {summary.loggedCount === 0
                ? 'Mulai catat makan harian supaya total defisit minggu ini langsung terhitung otomatis.'
                : hitWeeklyGoal
                  ? 'Yeay, keren banget! Total asupan minggu ini sudah mencapai target defisit. Pertahankan pelan-pelan ya.'
                  : isInDeficit
                    ? `Dari ${summary.loggedCount} hari yang sudah dicatat, ${summary.daysOnTarget} hari sesuai target. Estimasi setara ±${(summary.totalDeficit / 7700).toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kg lemak tubuh.`
                    : 'Tidak apa-apa, masih ada hari berikutnya untuk kembali seimbang tanpa perlu ekstrem.'}
            </p>
          </div>
        </div>

        {summary.weeklyTarget > 0 && summary.loggedCount > 0 && (
          <div className="mt-5">
            <div className="h-2.5 w-full rounded-full bg-white/70 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isInDeficit ? 'bg-[var(--color-matcha)]' : 'bg-[var(--color-amber)]'
                }`}
                style={{ width: `${Math.round(deficitRatio * 100)}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-xs text-[var(--color-muted)] tabular-nums mt-1.5">
              <span>Progres target mingguan</span>
              <span>{Math.round(deficitRatio * 100)}%</span>
            </div>
          </div>
        )}
      </section>

      {/* 3 Clean KPI Stats */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className="bg-[var(--color-surface)] border border-[var(--color-line)] rounded-2xl p-4 sm:p-5">
          <p className="text-xs text-[var(--color-muted)] mb-1">Total masuk</p>
          <p className="text-lg sm:text-2xl font-semibold tabular-nums text-[var(--color-ink)]">
            {formatNumber(summary.totalCalories)}
          </p>
          <p className="text-[11px] text-[var(--color-subtle)]">kkal tercatat</p>
        </div>
        <div className="bg-[var(--color-surface)] border border-[var(--color-line)] rounded-2xl p-4 sm:p-5">
          <p className="text-xs text-[var(--color-muted)] mb-1">Rata-rata / hari</p>
          <p className="text-lg sm:text-2xl font-semibold tabular-nums text-[var(--color-ink)]">
            {formatNumber(summary.avgCalories)}
          </p>
          <p className="text-[11px] text-[var(--color-subtle)] tabular-nums">
            target {formatNumber(space.dailyCalorieTarget)}
          </p>
        </div>
        <div className="bg-[var(--color-surface)] border border-[var(--color-line)] rounded-2xl p-4 sm:p-5">
          <p className="text-xs text-[var(--color-muted)] mb-1">Hari tercatat</p>
          <p className="text-lg sm:text-2xl font-semibold tabular-nums text-[var(--color-ink)]">
            {summary.loggedCount} / 7
          </p>
          <p className="text-[11px] text-[var(--color-subtle)] tabular-nums">
            {summary.daysOnTarget} hari sesuai target
          </p>
        </div>
      </div>

      {/* Bar Chart + Table Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-7 bg-[var(--color-surface)] border border-[var(--color-line)] rounded-2xl p-5 sm:p-6 flex flex-col">
          <div className="flex items-baseline justify-between gap-2 mb-4">
            <h2 className="text-sm font-semibold text-[var(--color-ink)]">
              Asupan kalori per hari
            </h2>
            <span className="text-xs text-[var(--color-muted)] tabular-nums">
              Garis target {formatNumber(space.dailyCalorieTarget)} kkal
            </span>
          </div>

          <div className="w-full h-64 sm:h-72 mt-auto">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dayRows} margin={{ top: 12, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EFEAE1" />
                <XAxis
                  dataKey="dayShort"
                  tick={{ fill: '#6E655B', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#8C8276', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#F5F1EA' }}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #E9E3D8',
                    backgroundColor: '#FFFFFF',
                    fontSize: '12px',
                  }}
                  formatter={(value: unknown) => [
                    `${formatNumber(Number(value) || 0)} kkal`,
                    'Kalori masuk',
                  ]}
                  labelFormatter={(_, payload) => {
                    const row = payload?.[0]?.payload as { dateShort?: string; dayShort?: string } | undefined;
                    return row ? `${row.dayShort}, ${row.dateShort}` : '';
                  }}
                />
                <ReferenceLine
                  y={space.dailyCalorieTarget}
                  stroke="#4B7A5E"
                  strokeDasharray="4 4"
                  strokeWidth={1.5}
                />
                <ReferenceLine
                  y={space.maintenanceCalories}
                  stroke="#C47A3B"
                  strokeDasharray="2 4"
                  strokeWidth={1}
                />
                <Bar dataKey="calories" radius={[10, 10, 0, 0]} maxBarSize={42}>
                  {dayRows.map((entry) => (
                    <Cell
                      key={entry.date}
                      fill={
                        !entry.hasData
                          ? '#F4E6E2'
                          : entry.isOverTarget
                            ? '#C47A3B'
                            : '#4B7A5E'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-[11px] text-[var(--color-subtle)] mt-3">
            Hijau = sesuai target · Amber = melewati target · Klik baris di tabel untuk membuka catatan harinya.
          </p>
        </section>

        <section className="lg:col-span-5 bg-[var(--color-surface)] border border-[var(--color-line)] rounded-2xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[var(--color-line)]">
            <h2 className="text-sm font-semibold text-[var(--color-ink)]">Rincian harian</h2>
          </div>
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-[var(--color-muted)] border-b border-[var(--color-line)]">
                  <th className="text-left font-medium py-2.5 pl-5 pr-2">Hari</th>
                  <th className="text-right font-medium py-2.5 px-2">Masuk</th>
                  <th className="text-right font-medium py-2.5 pl-2 pr-5">Defisit / Surplus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-line)]">
                {dayRows.map((row) => (
                  <tr
                    key={row.date}
                    onClick={() => onJumpToDate(row.date)}
                    className="hover:bg-[var(--color-canvas)] transition-colors cursor-pointer"
                  >
                    <td className="py-3 pl-5 pr-2 whitespace-nowrap">
                      <span className="font-medium text-[var(--color-ink)]">
                        {row.dayShort}
                      </span>{' '}
                      <span className="text-xs text-[var(--color-muted)] tabular-nums">
                        {row.dateShort}
                      </span>
                      {row.date === todayKey && (
                        <span className="text-[11px] text-[var(--color-sage-ink)] ml-1.5">
                          · Hari ini
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-2 text-right tabular-nums text-[var(--color-ink)]">
                      {row.hasData ? `${formatNumber(row.calories)}` : '—'}
                    </td>
                    <td className="py-3 pl-2 pr-5 text-right tabular-nums text-xs font-medium whitespace-nowrap">
                      {!row.hasData ? (
                        <span className="text-[var(--color-subtle)] font-normal">Kosong</span>
                      ) : row.deficitVsMaintenance >= 0 ? (
                        <span className="text-[var(--color-matcha-ink)]">
                          -{formatNumber(row.deficitVsMaintenance)} defisit
                        </span>
                      ) : (
                        <span className="text-[var(--color-amber-ink)]">
                          +{formatNumber(Math.abs(row.deficitVsMaintenance))} surplus
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}

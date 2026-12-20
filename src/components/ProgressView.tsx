import { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Plus, Trash2 } from 'lucide-react';
import { formatDateShort, formatDecimal, getTodayKey } from '../lib/dateUtils';
import { addWeightEntry, deleteWeightEntry } from '../lib/firestoreService';
import type { JournalSpace, WeightEntry } from '../types';

interface ProgressViewProps {
  space: JournalSpace;
  uid: string;
  nickname: string;
  weights: WeightEntry[];
  onToast: (message: string) => void;
}

export function ProgressView({ space, uid, nickname, weights, onToast }: ProgressViewProps) {
  const [date, setDate] = useState(getTodayKey());
  const [weightInput, setWeightInput] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const sortedAsc = useMemo(
    () => [...weights].sort((a, b) => a.date.localeCompare(b.date)),
    [weights],
  );
  const sortedDesc = useMemo(() => [...sortedAsc].reverse(), [sortedAsc]);

  const latest = sortedAsc[sortedAsc.length - 1] || null;
  const first = sortedAsc[0] || null;
  const delta = latest && first && sortedAsc.length > 1 ? latest.weightKg - first.weightKg : 0;
  const remainingToGoal =
    latest && space.goalWeightKg > 0 ? latest.weightKg - space.goalWeightKg : null;

  const chartData = useMemo(
    () =>
      sortedAsc.map((w) => ({
        date: w.date,
        label: formatDateShort(w.date),
        weightKg: w.weightKg,
      })),
    [sortedAsc],
  );

  const yDomain = useMemo(() => {
    const vals = sortedAsc.map((w) => w.weightKg);
    if (space.goalWeightKg > 0) vals.push(space.goalWeightKg);
    if (vals.length === 0) return [40, 80] as [number, number];
    const min = Math.floor(Math.min(...vals) - 1.5);
    const max = Math.ceil(Math.max(...vals) + 1.5);
    return [min, max] as [number, number];
  }, [sortedAsc, space.goalWeightKg]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const num = Number(weightInput.replace(',', '.'));
    if (Number.isNaN(num) || num < 20 || num > 350) {
      setError('Masukkan berat badan yang valid (20–350 kg).');
      return;
    }
    setSaving(true);
    try {
      await addWeightEntry({
        spaceId: space.id,
        uid,
        nickname,
        date,
        weightKg: num,
        note,
      });
      setWeightInput('');
      setNote('');
      onToast('Berat badan tercatat');
    } catch {
      setError('Gagal menyimpan berat badan. Coba lagi sebentar ya.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(w: WeightEntry) {
    try {
      await deleteWeightEntry(space.id, w.id);
      onToast('Catatan berat dihapus');
    } catch {
      onToast('Gagal menghapus catatan berat');
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-[var(--color-muted)]">Tren jangka panjang</p>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--color-ink)]">
          Progres berat badan
        </h1>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-[var(--color-surface)] border border-[var(--color-line)] rounded-2xl p-4 sm:p-5">
          <p className="text-xs text-[var(--color-muted)] mb-1">Berat terakhir</p>
          <p className="text-2xl font-semibold tabular-nums text-[var(--color-ink)]">
            {latest ? `${formatDecimal(latest.weightKg)} kg` : '—'}
          </p>
          <p className="text-[11px] text-[var(--color-subtle)]">
            {latest ? formatDateShort(latest.date) : 'Belum dicatat'}
          </p>
        </div>

        <div className="bg-[var(--color-surface)] border border-[var(--color-line)] rounded-2xl p-4 sm:p-5">
          <p className="text-xs text-[var(--color-muted)] mb-1">Perubahan total</p>
          <p
            className={`text-2xl font-semibold tabular-nums ${
              delta < 0
                ? 'text-[var(--color-sage-ink)]'
                : delta > 0
                  ? 'text-[var(--color-amber-ink)]'
                  : 'text-[var(--color-ink)]'
            }`}
          >
            {sortedAsc.length > 1
              ? `${delta > 0 ? '+' : ''}${formatDecimal(delta)} kg`
              : '—'}
          </p>
          <p className="text-[11px] text-[var(--color-subtle)]">
            {first && sortedAsc.length > 1 ? `Sejak ${formatDateShort(first.date)}` : 'Perlu ≥ 2 catatan'}
          </p>
        </div>

        <div className="bg-[var(--color-surface)] border border-[var(--color-line)] rounded-2xl p-4 sm:p-5">
          <p className="text-xs text-[var(--color-muted)] mb-1">Target berat</p>
          <p className="text-2xl font-semibold tabular-nums text-[var(--color-ink)]">
            {space.goalWeightKg > 0 ? `${formatDecimal(space.goalWeightKg)} kg` : 'Belum diatur'}
          </p>
          <p className="text-[11px] text-[var(--color-subtle)]">Ubah di Pengaturan</p>
        </div>

        <div className="bg-[var(--color-surface)] border border-[var(--color-line)] rounded-2xl p-4 sm:p-5">
          <p className="text-xs text-[var(--color-muted)] mb-1">Menuju target</p>
          <p className="text-2xl font-semibold tabular-nums text-[var(--color-ink)]">
            {remainingToGoal === null
              ? '—'
              : remainingToGoal <= 0
                ? 'Tercapai'
                : `${formatDecimal(remainingToGoal)} kg`}
          </p>
          <p className="text-[11px] text-[var(--color-subtle)]">
            {remainingToGoal !== null && remainingToGoal > 0 ? 'lagi' : 'Pelan tapi konsisten'}
          </p>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form + History */}
        <div className="lg:col-span-5 space-y-5">
          <section className="bg-[var(--color-surface)] border border-[var(--color-line)] rounded-2xl p-5 sm:p-6">
            <h2 className="text-sm font-semibold text-[var(--color-ink)] mb-4">
              Catat timbangan baru
            </h2>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[var(--color-muted)] mb-1">Tanggal</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--color-canvas)] border border-[var(--color-line-strong)] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[var(--color-muted)] mb-1">Berat (kg)</label>
                  <input
                    type="number"
                    step="0.1"
                    min={20}
                    max={350}
                    value={weightInput}
                    onChange={(e) => setWeightInput(e.target.value)}
                    placeholder="56.4"
                    required
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--color-canvas)] border border-[var(--color-line-strong)] text-sm font-semibold tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-[var(--color-muted)] mb-1">
                  Catatan singkat (opsional)
                </label>
                <input
                  type="text"
                  maxLength={240}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Misal: timbang pagi sebelum sarapan"
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--color-canvas)] border border-[var(--color-line)] text-sm"
                />
              </div>

              {error && (
                <p className="text-xs text-[var(--color-rose)] bg-[var(--color-rose-soft)] px-3 py-2 rounded-xl">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={saving}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--color-sage)] hover:bg-[var(--color-sage-hover)] text-white text-sm font-medium transition-colors disabled:opacity-60 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {saving ? 'Menyimpan...' : 'Simpan Berat Badan'}
              </button>
            </form>
          </section>

          <section className="bg-[var(--color-surface)] border border-[var(--color-line)] rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--color-line)]">
              <h2 className="text-sm font-semibold text-[var(--color-ink)]">Riwayat timbangan</h2>
            </div>
            {sortedDesc.length === 0 ? (
              <p className="px-5 py-6 text-xs text-[var(--color-muted)] text-center">
                Belum ada riwayat timbangan. Catat berat pertama di atas ya.
              </p>
            ) : (
              <ul className="divide-y divide-[var(--color-line)] max-h-[300px] overflow-y-auto">
                {sortedDesc.map((w) => (
                  <li key={w.id} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold tabular-nums text-[var(--color-ink)]">
                        {formatDecimal(w.weightKg)} kg
                      </p>
                      <p className="text-xs text-[var(--color-muted)] truncate">
                        {formatDateShort(w.date)} · oleh {w.createdByName}
                        {w.note ? ` · ${w.note}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(w)}
                      aria-label={`Hapus berat ${w.weightKg} kg`}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[var(--color-subtle)] hover:text-[var(--color-rose)] hover:bg-[var(--color-rose-soft)] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Chart */}
        <section className="lg:col-span-7 bg-[var(--color-surface)] border border-[var(--color-line)] rounded-2xl p-5 sm:p-6">
          <div className="flex items-baseline justify-between gap-2 mb-4">
            <h2 className="text-sm font-semibold text-[var(--color-ink)]">Grafik tren berat</h2>
            {space.goalWeightKg > 0 && (
              <span className="text-xs text-[var(--color-sage-ink)] tabular-nums">
                Target {formatDecimal(space.goalWeightKg)} kg
              </span>
            )}
          </div>

          {chartData.length < 2 ? (
            <div className="h-72 flex items-center justify-center text-center px-6 bg-[var(--color-canvas)] rounded-xl border border-dashed border-[var(--color-line-strong)]">
              <p className="text-sm text-[var(--color-muted)] max-w-xs leading-relaxed">
                Catat minimal 2 kali timbangan agar garis tren progresnya mulai terlihat.
              </p>
            </div>
          ) : (
            <div className="w-full h-72 sm:h-80">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 12, right: 16, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EFEAE1" />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#6E655B', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    domain={yDomain}
                    tick={{ fill: '#8C8276', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #E9E3D8',
                      backgroundColor: '#FFFFFF',
                      fontSize: '12px',
                    }}
                    formatter={(val: unknown) => [
                      `${formatDecimal(Number(val) || 0)} kg`,
                      'Berat badan',
                    ]}
                  />
                  {space.goalWeightKg > 0 && (
                    <ReferenceLine
                      y={space.goalWeightKg}
                      stroke="#3F6B54"
                      strokeDasharray="4 4"
                      strokeWidth={1.5}
                    />
                  )}
                  <Line
                    type="monotone"
                    dataKey="weightKg"
                    stroke="#3F6B54"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#3F6B54', strokeWidth: 0 }}
                    activeDot={{ r: 6, fill: '#3F6B54' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Calculator, Check, Copy, LogOut, Trash2, Users } from 'lucide-react';
import { formatNumber } from '../lib/dateUtils';
import {
  clearAllSpaceData,
  updateMyNickname,
  updateSpaceTargets,
} from '../lib/firestoreService';
import type { JournalSpace, SpaceMember } from '../types';

interface SettingsViewProps {
  space: JournalSpace;
  members: SpaceMember[];
  uid: string;
  email: string;
  currentNickname: string;
  onSignOut: () => void;
  onToast: (message: string) => void;
}

export function SettingsView({
  space,
  members,
  uid,
  email,
  currentNickname,
  onSignOut,
  onToast,
}: SettingsViewProps) {
  const [copied, setCopied] = useState(false);

  // Profile nickname
  const [nickname, setNickname] = useState(currentNickname);
  const [savingNick, setSavingNick] = useState(false);

  // Space targets
  const [spaceName, setSpaceName] = useState(space.name);
  const [maintenance, setMaintenance] = useState(String(space.maintenanceCalories));
  const [dailyTarget, setDailyTarget] = useState(String(space.dailyCalorieTarget));
  const [goalWeight, setGoalWeight] = useState(space.goalWeightKg > 0 ? String(space.goalWeightKg) : '');
  const [savingTargets, setSavingTargets] = useState(false);

  // Simple TDEE calculator helper
  const [showCalc, setShowCalc] = useState(false);
  const [calcGender, setCalcGender] = useState<'female' | 'male'>('female');
  const [calcAge, setCalcAge] = useState('23');
  const [calcHeight, setCalcHeight] = useState('158');
  const [calcWeight, setCalcWeight] = useState('56');
  const [calcActivity, setCalcActivity] = useState('1.375');

  // Reset data state
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    setNickname(currentNickname);
  }, [currentNickname]);

  useEffect(() => {
    setSpaceName(space.name);
    setMaintenance(String(space.maintenanceCalories));
    setDailyTarget(String(space.dailyCalorieTarget));
    setGoalWeight(space.goalWeightKg > 0 ? String(space.goalWeightKg) : '');
  }, [space]);

  const maintNum = Math.max(1000, Math.min(6500, Number(maintenance) || space.maintenanceCalories));
  const targetNum = Math.max(800, Math.min(6000, Number(dailyTarget) || space.dailyCalorieTarget));
  const impliedDailyDeficit = maintNum - targetNum;
  const impliedWeeklyDeficit = Math.max(0, impliedDailyDeficit * 7);

  async function handleCopyCode() {
    try {
      await navigator.clipboard.writeText(space.inviteCode);
      setCopied(true);
      onToast('Kode undangan disalin');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onToast(`Kode: ${space.inviteCode}`);
    }
  }

  async function handleSaveNickname(e: React.FormEvent) {
    e.preventDefault();
    if (!nickname.trim()) return;
    setSavingNick(true);
    try {
      await updateMyNickname(space.id, uid, email, nickname.trim());
      onToast('Nama panggilan diperbarui');
    } catch {
      onToast('Gagal menyimpan nama panggilan');
    } finally {
      setSavingNick(false);
    }
  }

  async function handleSaveTargets(e: React.FormEvent) {
    e.preventDefault();
    setSavingTargets(true);
    try {
      await updateSpaceTargets(space.id, {
        name: spaceName.trim() || space.name,
        maintenanceCalories: maintNum,
        dailyCalorieTarget: targetNum,
        weeklyDeficitTarget: impliedWeeklyDeficit,
        goalWeightKg: Number(goalWeight) || 0,
      });
      onToast('Target jurnal disimpan & tersinkron');
    } catch {
      onToast('Gagal menyimpan target jurnal');
    } finally {
      setSavingTargets(false);
    }
  }

  function applyTdeeCalculation() {
    const w = Number(calcWeight) || 56;
    const h = Number(calcHeight) || 158;
    const a = Number(calcAge) || 23;
    const mult = Number(calcActivity) || 1.375;
    const bmr = calcGender === 'female' ? 10 * w + 6.25 * h - 5 * a - 161 : 10 * w + 6.25 * h - 5 * a + 5;
    const tdee = Math.round((bmr * mult) / 10) * 10;
    setMaintenance(String(tdee));
    setDailyTarget(String(Math.max(1200, tdee - 400)));
    setShowCalc(false);
    onToast('Estimasi TDEE diterapkan (belum disimpan)');
  }

  async function handleResetAllData() {
    setResetting(true);
    try {
      const deletedCount = await clearAllSpaceData(space.id);
      setConfirmResetOpen(false);
      onToast(
        deletedCount > 0
          ? `Jurnal dibersihkan (${deletedCount} data dihapus)`
          : 'Jurnal sudah kosong dan siap dipakai',
      );
    } catch {
      onToast('Gagal membersihkan data jurnal');
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <p className="text-xs text-[var(--color-muted)]">Ruang bersama &amp; preferensi</p>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--color-ink)]">
          Pengaturan
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Shared space & members */}
        <div className="lg:col-span-5 space-y-5">
          <section className="bg-[var(--color-surface)] border border-[var(--color-line)] rounded-2xl p-5 sm:p-6">
            <div className="flex items-center gap-2 text-[var(--color-sage)] mb-2">
              <Users className="w-4 h-4" />
              <h2 className="text-sm font-semibold text-[var(--color-ink)]">
                Kode ruang bersama
              </h2>
            </div>
            <p className="text-xs text-[var(--color-muted)] leading-relaxed mb-4">
              Bagikan kode ini ke pasanganmu agar bisa membuka dan mencatat ke jurnal yang sama secara real-time.
            </p>

            <div className="flex items-center gap-2 p-3 rounded-xl bg-[var(--color-canvas)] border border-[var(--color-line-strong)] mb-5">
              <span className="flex-1 font-mono text-xl font-semibold tracking-widest text-center text-[var(--color-ink)]">
                {space.inviteCode}
              </span>
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg bg-[var(--color-surface)] border border-[var(--color-line-strong)] text-xs font-medium text-[var(--color-ink)] hover:bg-[var(--color-surface-soft)] transition-colors cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[var(--color-sage)]" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Disalin' : 'Salin'}
              </button>
            </div>

            <div className="pt-4 border-t border-[var(--color-line)]">
              <p className="text-xs text-[var(--color-muted)] mb-2.5">
                Anggota terhubung ({members.length})
              </p>
              <ul className="space-y-2">
                {members.map((m) => (
                  <li key={m.uid} className="flex items-center justify-between text-sm">
                    <span className="font-medium text-[var(--color-ink)]">
                      {m.nickname}
                      {m.uid === uid && (
                        <span className="text-xs text-[var(--color-muted)] font-normal"> · kamu</span>
                      )}
                    </span>
                    <span className="text-xs text-[var(--color-muted)]">
                      {m.role === 'owner' ? 'Pembuat' : 'Pasangan'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="bg-[var(--color-surface)] border border-[var(--color-line)] rounded-2xl p-5 sm:p-6">
            <h2 className="text-sm font-semibold text-[var(--color-ink)] mb-3">
              Nama panggilan saya
            </h2>
            <form onSubmit={handleSaveNickname} className="flex items-center gap-2">
              <input
                type="text"
                maxLength={60}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                required
                className="flex-1 min-h-[42px] px-3 rounded-xl bg-[var(--color-canvas)] border border-[var(--color-line-strong)] text-sm"
              />
              <button
                type="submit"
                disabled={savingNick}
                className="min-h-[42px] px-4 rounded-xl bg-[var(--color-sage-soft)] text-[var(--color-sage-ink)] text-sm font-medium hover:bg-[var(--color-sage)] hover:text-white transition-colors disabled:opacity-60 cursor-pointer"
              >
                {savingNick ? '...' : 'Simpan'}
              </button>
            </form>
            <p className="text-xs text-[var(--color-subtle)] mt-2 truncate">{email}</p>
          </section>

          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--color-rose)]/30 bg-[var(--color-rose-soft)]/60 text-sm text-[var(--color-rose)] hover:bg-[var(--color-rose-soft)] transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            Hapus semua data lama (mulai dari kosong)
          </button>

          <button
            type="button"
            onClick={onSignOut}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--color-line-strong)] text-sm text-[var(--color-muted)] hover:text-[var(--color-rose)] hover:border-[var(--color-rose)]/40 hover:bg-[var(--color-rose-soft)]/50 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Keluar dari akun
          </button>
        </div>

        {/* Right: Calorie & Weight Targets */}
        <section className="lg:col-span-7 bg-[var(--color-surface)] border border-[var(--color-line)] rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-sm font-semibold text-[var(--color-ink)]">
              Target kalori &amp; jurnal
            </h2>
            <button
              type="button"
              onClick={() => setShowCalc((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-sage-ink)] hover:underline cursor-pointer"
            >
              <Calculator className="w-3.5 h-3.5" />
              {showCalc ? 'Tutup kalkulator' : 'Hitung kebutuhan kalori'}
            </button>
          </div>

          {showCalc && (
            <div className="mb-5 p-4 rounded-xl bg-[var(--color-canvas)] border border-[var(--color-line)] space-y-3">
              <p className="text-xs text-[var(--color-muted)]">
                Estimasi cepat rumus Mifflin-St Jeor untuk mencari kalori pemeliharaan harian:
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block text-[11px] text-[var(--color-muted)] mb-1">Jenis kelamin</label>
                  <select
                    value={calcGender}
                    onChange={(e) => setCalcGender(e.target.value as 'female' | 'male')}
                    className="w-full min-h-[38px] px-2 rounded-lg bg-[var(--color-surface)] border border-[var(--color-line)] text-xs"
                  >
                    <option value="female">Perempuan</option>
                    <option value="male">Laki-laki</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--color-muted)] mb-1">Usia (th)</label>
                  <input
                    type="number"
                    value={calcAge}
                    onChange={(e) => setCalcAge(e.target.value)}
                    className="w-full min-h-[38px] px-2 rounded-lg bg-[var(--color-surface)] border border-[var(--color-line)] text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--color-muted)] mb-1">Tinggi (cm)</label>
                  <input
                    type="number"
                    value={calcHeight}
                    onChange={(e) => setCalcHeight(e.target.value)}
                    className="w-full min-h-[38px] px-2 rounded-lg bg-[var(--color-surface)] border border-[var(--color-line)] text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--color-muted)] mb-1">Berat (kg)</label>
                  <input
                    type="number"
                    value={calcWeight}
                    onChange={(e) => setCalcWeight(e.target.value)}
                    className="w-full min-h-[38px] px-2 rounded-lg bg-[var(--color-surface)] border border-[var(--color-line)] text-xs tabular-nums"
                  />
                </div>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-end gap-2.5">
                <div className="flex-1">
                  <label className="block text-[11px] text-[var(--color-muted)] mb-1">Aktivitas harian</label>
                  <select
                    value={calcActivity}
                    onChange={(e) => setCalcActivity(e.target.value)}
                    className="w-full min-h-[38px] px-2.5 rounded-lg bg-[var(--color-surface)] border border-[var(--color-line)] text-xs"
                  >
                    <option value="1.2">Santai (banyak duduk)</option>
                    <option value="1.375">Ringan (olahraga 1–3×/minggu)</option>
                    <option value="1.55">Sedang (olahraga 3–5×/minggu)</option>
                    <option value="1.725">Aktif (olahraga 6–7×/minggu)</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={applyTdeeCalculation}
                  className="min-h-[38px] px-4 rounded-lg bg-[var(--color-sage)] text-white text-xs font-medium hover:bg-[var(--color-sage-hover)] transition-colors whitespace-nowrap cursor-pointer"
                >
                  Pakai angka ini
                </button>
              </div>
            </div>
          )}

          <form onSubmit={handleSaveTargets} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[var(--color-muted)] mb-1">
                Nama jurnal
              </label>
              <input
                type="text"
                maxLength={80}
                value={spaceName}
                onChange={(e) => setSpaceName(e.target.value)}
                required
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--color-canvas)] border border-[var(--color-line-strong)] text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[var(--color-muted)] mb-1">
                  Kalori pemeliharaan / TDEE (kkal)
                </label>
                <input
                  type="number"
                  min={1000}
                  max={6500}
                  value={maintenance}
                  onChange={(e) => setMaintenance(e.target.value)}
                  required
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--color-canvas)] border border-[var(--color-line-strong)] text-sm font-semibold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--color-muted)] mb-1">
                  Target kalori harian (kkal)
                </label>
                <input
                  type="number"
                  min={800}
                  max={6000}
                  value={dailyTarget}
                  onChange={(e) => setDailyTarget(e.target.value)}
                  required
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--color-canvas)] border border-[var(--color-line-strong)] text-sm font-semibold tabular-nums"
                />
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[var(--color-sage-soft)] text-xs text-[var(--color-sage-ink)] tabular-nums leading-relaxed">
              {impliedDailyDeficit > 0 ? (
                <>
                  Target defisit harian: <strong>-{formatNumber(impliedDailyDeficit)} kkal</strong> · Target defisit mingguan: <strong>-{formatNumber(impliedWeeklyDeficit)} kkal/minggu</strong>
                </>
              ) : (
                <>Target harian sama atau di atas pemeliharaan (mode menjaga/menaikkan berat).</>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--color-muted)] mb-1">
                Target berat badan (kg, opsional)
              </label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={300}
                value={goalWeight}
                onChange={(e) => setGoalWeight(e.target.value)}
                placeholder="Kosongkan jika belum ada"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--color-canvas)] border border-[var(--color-line-strong)] text-sm tabular-nums"
              />
            </div>

            <button
              type="submit"
              disabled={savingTargets}
              className="w-full sm:w-auto min-h-[46px] px-6 rounded-2xl bg-[var(--color-sage)] hover:bg-[var(--color-sage-hover)] text-white text-sm font-medium transition-colors disabled:opacity-60 cursor-pointer"
            >
              {savingTargets ? 'Menyimpan...' : 'Simpan Pengaturan'}
            </button>
          </form>
        </section>
      </div>

      {confirmResetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-4 animate-fade-in"
          onClick={() => !resetting && setConfirmResetOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi hapus semua data"
        >
          <div
            className="w-full max-w-sm bg-[var(--color-surface)] border border-[var(--color-line)] rounded-3xl p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-xl font-semibold text-[var(--color-ink)]">
              Bersihkan semua isi jurnal?
            </h3>
            <p className="text-sm text-[var(--color-muted)] leading-relaxed">
              Semua catatan makanan, foto mam-an, catatan semangat, dan riwayat timbangan lama akan dihapus supaya Ara bisa mulai dari kosong. Target kalori dan kode pasangan tetap aman.
            </p>
            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                disabled={resetting}
                onClick={() => setConfirmResetOpen(false)}
                className="min-h-[42px] rounded-xl bg-[var(--color-surface-soft)] text-sm font-medium text-[var(--color-ink)] hover:opacity-90 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={resetting}
                onClick={handleResetAllData}
                className="min-h-[42px] rounded-xl bg-[var(--color-rose)] text-sm font-medium text-white hover:opacity-90 disabled:opacity-60 cursor-pointer"
              >
                {resetting ? 'Menghapus...' : 'Ya, bersihkan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

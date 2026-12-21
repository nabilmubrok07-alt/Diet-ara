import { useState } from 'react';
import type { User } from 'firebase/auth';
import { ArrowRight, BookOpen, Camera, Heart, TrendingDown, Users } from 'lucide-react';
import { createJournalSpace, joinJournalSpaceByCode } from '../lib/firestoreService';
import heroImage from '../assets/images/mam_ara_hero_cute_1797824469089.jpg';

interface SignInLandingProps {
  loading: boolean;
  error: string;
  onGoogleSignIn: () => void;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onEmailSignUp: (email: string, password: string, name: string) => Promise<void>;
}

export function SignInLanding({
  loading,
  error,
  onGoogleSignIn,
  onEmailSignIn,
  onEmailSignUp,
}: SignInLandingProps) {
  const [authTab, setAuthTab] = useState<'google' | 'email'>('google');
  const [emailMode, setEmailMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [localError, setLocalError] = useState('');

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLocalError('');
    if (!email.trim() || !password) {
      setLocalError('Isi email dan password dulu ya.');
      return;
    }
    if (emailMode === 'register' && password.length < 6) {
      setLocalError('Password minimal 6 karakter.');
      return;
    }
    if (emailMode === 'register') {
      await onEmailSignUp(email.trim(), password, name.trim());
    } else {
      await onEmailSignIn(email.trim(), password);
    }
  }

  const displayError = localError || error;

  return (
    <div className="min-h-screen bg-[var(--color-canvas)] flex flex-col">
      <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between gap-8">
        <span className="inline-flex items-center gap-2 font-display text-xl font-semibold tracking-tight text-[var(--color-ink)] whitespace-nowrap shrink-0">
          <Heart className="w-4 h-4 text-[var(--color-sage)] fill-[var(--color-sage)]" />
          Mam Ara
        </span>
        <button
          type="button"
          onClick={onGoogleSignIn}
          disabled={loading}
          className="px-4 py-2 text-sm font-medium rounded-full bg-[var(--color-sage)] hover:bg-[var(--color-sage-hover)] text-white transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
        >
          {loading ? 'Membuka...' : 'Masuk'}
        </button>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-6 lg:py-12 flex items-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch w-full">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium text-[var(--color-sage-ink)] mb-2.5">
              Jurnal makan manis &amp; kalori berdua
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight leading-[1.12] text-[var(--color-ink)] text-balance mb-4">
              Semua catatan mam Ara di satu buku kecil.
            </h1>
            <p className="text-base text-[var(--color-muted)] leading-relaxed max-w-xl mb-7">
              Tidak perlu repot pindah antara ChatGPT, FatSecret, dan buku catatan lagi. Cukup ketik <em>&ldquo;tempe goreng 45gr&rdquo;</em> atau foto piring — kalori, jam unggah, galeri foto per tanggal, dan defisit mingguan langsung tersimpan berdua.
            </p>

            {/* Auth Card: Google OR Email/Password */}
            <div className="bg-[var(--color-surface)] border border-[var(--color-line)] rounded-3xl p-5 max-w-md mb-8 shadow-sm shadow-[#c46878]/5">
              <div className="grid grid-cols-2 gap-1 p-1 bg-[var(--color-surface-soft)] rounded-2xl mb-4">
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('google');
                    setLocalError('');
                  }}
                  className={`min-h-[38px] rounded-xl text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                    authTab === 'google'
                      ? 'bg-[var(--color-surface)] text-[var(--color-ink)] shadow-sm'
                      : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  Akun Google
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('email');
                    setLocalError('');
                  }}
                  className={`min-h-[38px] rounded-xl text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                    authTab === 'email'
                      ? 'bg-[var(--color-surface)] text-[var(--color-ink)] shadow-sm'
                      : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  Email &amp; Password
                </button>
              </div>

              {authTab === 'google' ? (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={onGoogleSignIn}
                    disabled={loading}
                    className="w-full inline-flex items-center justify-center gap-2.5 min-h-[48px] px-6 py-3 rounded-2xl bg-[var(--color-sage)] hover:bg-[var(--color-sage-hover)] text-white text-sm font-medium transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {loading ? 'Menghubungkan...' : 'Masuk dengan Google'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <p className="text-xs text-[var(--color-muted)] text-center leading-relaxed">
                    Sekali klik saja untuk masuk ke jurnal Ara atau pasangan.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleEmailSubmit} className="space-y-3">
                  {emailMode === 'register' && (
                    <div>
                      <label className="block text-xs font-medium text-[var(--color-muted)] mb-1">
                        Nama panggilan
                      </label>
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Ara atau Nabil"
                        maxLength={60}
                        className="w-full min-h-[42px] px-3.5 rounded-2xl bg-[var(--color-canvas)] border border-[var(--color-line-strong)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-sage)]"
                      />
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-medium text-[var(--color-muted)] mb-1">
                      Email
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nama@email.com"
                      required
                      className="w-full min-h-[42px] px-3.5 rounded-2xl bg-[var(--color-canvas)] border border-[var(--color-line-strong)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-sage)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--color-muted)] mb-1">
                      Password
                    </label>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimal 6 karakter"
                      required
                      minLength={6}
                      className="w-full min-h-[42px] px-3.5 rounded-2xl bg-[var(--color-canvas)] border border-[var(--color-line-strong)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-sage)]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full min-h-[44px] rounded-2xl bg-[var(--color-sage)] hover:bg-[var(--color-sage-hover)] text-white text-sm font-medium transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {loading
                      ? 'Memproses...'
                      : emailMode === 'register'
                        ? 'Buat Akun Baru'
                        : 'Masuk dengan Email'}
                  </button>

                  <div className="text-center pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEmailMode(emailMode === 'login' ? 'register' : 'login');
                        setLocalError('');
                      }}
                      className="text-xs text-[var(--color-sage-ink)] hover:underline cursor-pointer"
                    >
                      {emailMode === 'login'
                        ? 'Belum punya akun email? Daftar di sini'
                        : 'Sudah punya akun? Masuk di sini'}
                    </button>
                  </div>
                </form>
              )}

              {displayError && (
                <p className="text-xs text-[var(--color-rose)] bg-[var(--color-rose-soft)] px-3.5 py-2.5 rounded-2xl mt-3 leading-relaxed">
                  {displayError}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-5 border-t border-[var(--color-line)]">
              <div className="flex flex-col gap-1.5">
                <Camera className="w-4 h-4 text-[var(--color-sage)]" />
                <p className="text-sm font-semibold text-[var(--color-ink)]">Galeri per tanggal</p>
                <p className="text-xs text-[var(--color-muted)] leading-relaxed">
                  Cek foto mam tgl 20 atau 25 lengkap dengan jam unggah.
                </p>
              </div>
              <div className="flex flex-col gap-1.5">
                <TrendingDown className="w-4 h-4 text-[var(--color-matcha)]" />
                <p className="text-sm font-semibold text-[var(--color-ink)]">Defisit mingguan</p>
                <p className="text-xs text-[var(--color-muted)] leading-relaxed">
                  Otomatis rekap Senin–Minggu biar Ara happy tiap target tercapai.
                </p>
              </div>
              <div className="flex flex-col gap-1.5">
                <Users className="w-4 h-4 text-[var(--color-sage)]" />
                <p className="text-sm font-semibold text-[var(--color-ink)]">Sinkron berdua</p>
                <p className="text-xs text-[var(--color-muted)] leading-relaxed">
                  Catatan langsung berubah di HP Ara dan pasangan.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative w-full h-72 sm:h-96 lg:h-full lg:min-h-[480px] rounded-3xl overflow-hidden bg-[var(--color-surface-soft)] border border-[var(--color-line)] shadow-sm shadow-[#c46878]/10">
              <img
                src={heroImage}
                alt="Meja makan siang sehat dengan nasi putih, tempe goreng, telur rebus, sayur, dan buku catatan pink"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

interface SpaceOnboardingProps {
  user: User;
  onSpaceReady: (spaceId: string) => void;
  onSignOut: () => void;
}

export function SpaceOnboarding({ user, onSpaceReady, onSignOut }: SpaceOnboardingProps) {
  const defaultName = user.displayName ? user.displayName.split(' ')[0] : '';
  const [mode, setMode] = useState<'create' | 'join'>('create');
  const [nickname, setNickname] = useState(defaultName);
  const [spaceName, setSpaceName] = useState('Mam Ara');
  const [maintenance, setMaintenance] = useState('1900');
  const [deficitPreset, setDeficitPreset] = useState(400);
  const [goalWeight, setGoalWeight] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const maintNum = Math.max(1000, Math.min(6500, Number(maintenance) || 1900));
  const targetNum = Math.max(800, maintNum - deficitPreset);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!nickname.trim()) {
      setError('Isi nama panggilanmu dulu ya.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'create') {
        const spaceId = await createJournalSpace({
          uid: user.uid,
          email: user.email || '',
          nickname: nickname.trim(),
          spaceName: spaceName.trim() || 'Mam Ara',
          maintenanceCalories: maintNum,
          dailyCalorieTarget: targetNum,
          goalWeightKg: Number(goalWeight) || 0,
        });
        onSpaceReady(spaceId);
      } else {
        const spaceId = await joinJournalSpaceByCode({
          uid: user.uid,
          email: user.email || '',
          nickname: nickname.trim(),
          code: inviteCode,
        });
        onSpaceReady(spaceId);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal menyiapkan ruang jurnal. Silakan coba lagi.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--color-canvas)] flex flex-col">
      <header className="w-full max-w-3xl mx-auto px-6 py-5 flex items-center justify-between gap-6">
        <span className="inline-flex items-center gap-2 font-display text-xl font-semibold text-[var(--color-ink)]">
          <Heart className="w-4 h-4 text-[var(--color-sage)] fill-[var(--color-sage)]" />
          Mam Ara
        </span>
        <button
          type="button"
          onClick={onSignOut}
          className="text-sm text-[var(--color-muted)] hover:text-[var(--color-ink)] transition-colors cursor-pointer"
        >
          Keluar
        </button>
      </header>

      <main className="flex-1 w-full max-w-lg mx-auto px-6 py-6 sm:py-10">
        <div className="bg-[var(--color-surface)] border border-[var(--color-line)] rounded-3xl p-6 sm:p-8 shadow-sm shadow-[#c46878]/5">
          <div className="flex items-center gap-2 text-[var(--color-sage-ink)] mb-2.5">
            <BookOpen className="w-4 h-4" />
            <span className="text-xs font-medium">Siapkan jurnal baru</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--color-ink)] mb-2">
            Hai, mulai dari kosong yuk
          </h1>
          <p className="text-sm text-[var(--color-muted)] leading-relaxed mb-6">
            Buat jurnal <strong>Mam Ara</strong> baru tanpa data contoh, atau masukkan kode 6 karakter dari pasanganmu agar terhubung.
          </p>

          <div className="grid grid-cols-2 gap-1 p-1 bg-[var(--color-surface-soft)] rounded-2xl mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('create');
                setError('');
              }}
              className={`min-h-[40px] rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                mode === 'create'
                  ? 'bg-[var(--color-surface)] text-[var(--color-ink)] shadow-sm'
                  : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              Buat jurnal baru
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('join');
                setError('');
              }}
              className={`min-h-[40px] rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                mode === 'join'
                  ? 'bg-[var(--color-surface)] text-[var(--color-ink)] shadow-sm'
                  : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              Gabung pakai kode
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-[var(--color-ink)] mb-1.5">
                Nama panggilanmu
              </label>
              <input
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Misal: Ara atau Nabil"
                maxLength={60}
                required
                className="w-full min-h-[44px] px-3.5 rounded-2xl bg-[var(--color-canvas)] border border-[var(--color-line-strong)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-sage)]"
              />
            </div>

            {mode === 'create' ? (
              <>
                <div>
                  <label className="block text-sm font-medium text-[var(--color-ink)] mb-1.5">
                    Nama jurnal
                  </label>
                  <input
                    type="text"
                    value={spaceName}
                    onChange={(e) => setSpaceName(e.target.value)}
                    placeholder="Mam Ara"
                    maxLength={80}
                    required
                    className="w-full min-h-[44px] px-3.5 rounded-2xl bg-[var(--color-canvas)] border border-[var(--color-line-strong)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-sage)]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-[var(--color-ink)] mb-1.5">
                      Pemeliharaan (kkal)
                    </label>
                    <input
                      type="number"
                      min={1000}
                      max={6500}
                      value={maintenance}
                      onChange={(e) => setMaintenance(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 rounded-2xl bg-[var(--color-canvas)] border border-[var(--color-line-strong)] text-sm tabular-nums text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-sage)]"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[var(--color-ink)] mb-1.5">
                      Target berat (opsional)
                    </label>
                    <input
                      type="number"
                      min={20}
                      max={300}
                      step="0.1"
                      value={goalWeight}
                      onChange={(e) => setGoalWeight(e.target.value)}
                      placeholder="kg"
                      className="w-full min-h-[44px] px-3.5 rounded-2xl bg-[var(--color-canvas)] border border-[var(--color-line-strong)] text-sm tabular-nums text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-sage)]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-[var(--color-ink)] mb-1.5">
                    Pilih ritme defisit harian
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { value: 300, label: 'Santai', sub: '-300 kkal' },
                      { value: 400, label: 'Seimbang', sub: '-400 kkal' },
                      { value: 500, label: 'Fokus', sub: '-500 kkal' },
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setDeficitPreset(opt.value)}
                        className={`py-2.5 px-2 rounded-2xl border text-center transition-colors cursor-pointer ${
                          deficitPreset === opt.value
                            ? 'bg-[var(--color-sage-soft)] border-[var(--color-sage)] text-[var(--color-sage-ink)]'
                            : 'bg-[var(--color-canvas)] border-[var(--color-line)] text-[var(--color-muted)] hover:border-[var(--color-line-strong)]'
                        }`}
                      >
                        <div className="text-sm font-medium">{opt.label}</div>
                        <div className="text-xs tabular-nums opacity-85">{opt.sub}</div>
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-[var(--color-muted)] mt-2.5 tabular-nums">
                    Target makan: <strong className="text-[var(--color-ink)]">{targetNum.toLocaleString('id-ID')} kkal/hari</strong> · Target defisit mingguan: <strong className="text-[var(--color-matcha-ink)]">{(deficitPreset * 7).toLocaleString('id-ID')} kkal</strong>
                  </p>
                </div>
              </>
            ) : (
              <div>
                <label className="block text-sm font-medium text-[var(--color-ink)] mb-1.5">
                  Kode undangan pasangan (6 karakter)
                </label>
                <input
                  type="text"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
                  placeholder="Contoh: ARA48K"
                  maxLength={6}
                  required
                  className="w-full min-h-[48px] px-4 rounded-2xl bg-[var(--color-canvas)] border border-[var(--color-line-strong)] font-mono text-lg tracking-widest uppercase text-center text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-sage)]"
                />
                <p className="text-xs text-[var(--color-muted)] mt-2">
                  Minta kode 6 huruf/angka di tab Pengaturan pasanganmu.
                </p>
              </div>
            )}

            {error && (
              <p className="text-sm text-[var(--color-rose)] bg-[var(--color-rose-soft)] px-4 py-3 rounded-2xl">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] rounded-2xl bg-[var(--color-sage)] hover:bg-[var(--color-sage-hover)] text-white text-sm font-medium transition-colors disabled:opacity-60 cursor-pointer mt-2"
            >
              {submitting
                ? 'Menyimpan...'
                : mode === 'create'
                  ? 'Mulai Jurnal Mam Ara'
                  : 'Gabung ke Jurnal'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}

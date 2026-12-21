import { useEffect, useMemo, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import {
  BarChart3,
  BookOpen,
  Heart,
  Images,
  LineChart as LineChartIcon,
  Plus,
  Settings,
} from 'lucide-react';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './lib/firebase';
import { clearPhotoCache, getUserProfile } from './lib/firestoreService';
import { getMonthBounds, getMonthKey, getTodayKey, getWeekDates } from './lib/dateUtils';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SignInLanding, SpaceOnboarding } from './components/AuthOnboarding';
import { DailyView } from './components/DailyView';
import { GalleryView } from './components/GalleryView';
import { WeeklyView } from './components/WeeklyView';
import { ProgressView } from './components/ProgressView';
import { SettingsView } from './components/SettingsView';
import { AddMealSheet } from './components/AddMealSheet';
import { PhotoModal } from './components/PhotoModal';
import type {
  JournalSpace,
  MealEntry,
  MealType,
  PartnerNote,
  SpaceMember,
  WeightEntry,
} from './types';

type NavTab = 'today' | 'gallery' | 'weekly' | 'progress' | 'settings';

function formatAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  if (code.includes('popup-closed-by-user')) return '';
  if (code.includes('operation-not-allowed')) {
    return 'Login Email & Password belum diaktifkan di Firebase Console (Authentication → Sign-in method → Email/Password).';
  }
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) {
    return 'Email atau password tidak sesuai. Cek lagi ya.';
  }
  if (code.includes('email-already-in-use')) {
    return 'Email ini sudah terdaftar. Silakan langsung masuk saja.';
  }
  if (code.includes('weak-password')) {
    return 'Password minimal 6 karakter.';
  }
  if (code.includes('invalid-email')) {
    return 'Format email belum valid.';
  }
  return 'Gagal masuk. Periksa koneksi internet dan coba lagi ya.';
}

function CatatanMamApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const [profileLoading, setProfileLoading] = useState(false);
  const [activeSpaceId, setActiveSpaceId] = useState<string>('');
  const [myNickname, setMyNickname] = useState<string>('');

  const [space, setSpace] = useState<JournalSpace | null>(null);
  const [members, setMembers] = useState<SpaceMember[]>([]);
  const [weekEntries, setWeekEntries] = useState<MealEntry[]>([]);
  const [entriesLoading, setEntriesLoading] = useState(true);
  const [monthEntries, setMonthEntries] = useState<MealEntry[]>([]);
  const [monthLoading, setMonthLoading] = useState(false);
  const [weights, setWeights] = useState<WeightEntry[]>([]);
  const [notes, setNotes] = useState<PartnerNote[]>([]);

  const [tab, setTab] = useState<NavTab>('today');
  const [selectedDate, setSelectedDate] = useState<string>(getTodayKey());
  const [weekAnchorDate, setWeekAnchorDate] = useState<string>(getTodayKey());
  const [galleryMonth, setGalleryMonth] = useState<string>(getMonthKey(getTodayKey()));

  // Add / Edit sheet state
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetDefaultDate, setSheetDefaultDate] = useState<string>(getTodayKey());
  const [sheetDefaultMeal, setSheetDefaultMeal] = useState<MealType | undefined>(undefined);
  const [editingEntry, setEditingEntry] = useState<MealEntry | null>(null);

  // Lightbox state
  const [photoView, setPhotoView] = useState<{
    url: string;
    title: string;
    subtitle: string;
    uploadedAtLabel: string;
  } | null>(null);

  // Subtle toast feedback
  const [toast, setToast] = useState<string>('');

  function showToast(message: string) {
    setToast(message);
  }

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  // 1. Auth readiness gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setActiveSpaceId('');
        setSpace(null);
        setMembers([]);
        setWeekEntries([]);
        setMonthEntries([]);
        setWeights([]);
        setNotes([]);
        clearPhotoCache();
      }
    });
    return unsub;
  }, []);

  // 2. Load user profile to discover activeSpaceId
  useEffect(() => {
    if (!authReady || !user) return;
    let active = true;
    setProfileLoading(true);
    void getUserProfile(user.uid)
      .then((profile) => {
        if (!active) return;
        if (profile?.activeSpaceId) {
          setActiveSpaceId(profile.activeSpaceId);
          setMyNickname(profile.nickname || user.displayName?.split(' ')[0] || 'Ara');
        } else {
          setActiveSpaceId('');
          setMyNickname(user.displayName?.split(' ')[0] || '');
        }
      })
      .catch(() => {
        if (active) setActiveSpaceId('');
      })
      .finally(() => {
        if (active) setProfileLoading(false);
      });

    return () => {
      active = false;
    };
  }, [authReady, user]);

  // 3. Subscribe to shared space & members (real-time sync between Ara & partner)
  const uid = user?.uid || '';
  useEffect(() => {
    if (!authReady || !uid || !activeSpaceId) return;

    const spacePath = `spaces/${activeSpaceId}`;
    const unsubSpace = onSnapshot(
      doc(db, 'spaces', activeSpaceId),
      (snap) => {
        if (!snap.exists()) {
          setSpace(null);
          return;
        }
        const data = snap.data();
        setSpace({
          id: snap.id,
          name: String(data.name || 'Mam Ara'),
          inviteCode: String(data.inviteCode || ''),
          ownerId: String(data.ownerId || ''),
          memberIds: Array.isArray(data.memberIds) ? data.memberIds : [],
          dailyCalorieTarget: Number(data.dailyCalorieTarget) || 1500,
          maintenanceCalories: Number(data.maintenanceCalories) || 1900,
          weeklyDeficitTarget: Number(data.weeklyDeficitTarget) || 2800,
          goalWeightKg: Number(data.goalWeightKg) || 0,
        });
      },
      (err) => handleFirestoreError(err, OperationType.GET, spacePath),
    );

    const membersPath = `spaces/${activeSpaceId}/members`;
    const unsubMembers = onSnapshot(
      query(collection(db, 'spaces', activeSpaceId, 'members'), limit(10)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as SpaceMember);
        setMembers(list);
        const me = list.find((m) => m.uid === uid);
        if (me?.nickname) setMyNickname(me.nickname);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, membersPath),
    );

    return () => {
      unsubSpace();
      unsubMembers();
    };
  }, [authReady, uid, activeSpaceId]);

  // Compute active week range matching whichever date tab is visible
  const activeWeekAnchor = tab === 'weekly' ? weekAnchorDate : selectedDate;
  const activeWeekDates = useMemo(() => getWeekDates(activeWeekAnchor), [activeWeekAnchor]);
  const weekStart = activeWeekDates[0];
  const weekEnd = activeWeekDates[6];

  // 4. Subscribe to entries strictly for the active Monday-Sunday week
  useEffect(() => {
    if (!authReady || !uid || !activeSpaceId || !weekStart || !weekEnd) return;
    setEntriesLoading(true);
    const entriesPath = `spaces/${activeSpaceId}/entries`;
    const q = query(
      collection(db, 'spaces', activeSpaceId, 'entries'),
      where('date', '>=', weekStart),
      where('date', '<=', weekEnd),
      orderBy('date', 'asc'),
      limit(250),
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: MealEntry[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<MealEntry, 'id'>),
        }));
        list.sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
        setWeekEntries(list);
        setEntriesLoading(false);
      },
      (err) => {
        setEntriesLoading(false);
        handleFirestoreError(err, OperationType.LIST, entriesPath);
      },
    );

    return unsub;
  }, [authReady, uid, activeSpaceId, weekStart, weekEnd]);

  // 4b. Subscribe to monthly entries ONLY while on Gallery tab (lets user browse tgl 20, tgl 25, etc.)
  useEffect(() => {
    if (!authReady || !uid || !activeSpaceId || tab !== 'gallery') return;
    const { start, end } = getMonthBounds(galleryMonth);
    setMonthLoading(true);
    const entriesPath = `spaces/${activeSpaceId}/entries`;
    const q = query(
      collection(db, 'spaces', activeSpaceId, 'entries'),
      where('date', '>=', start),
      where('date', '<=', end),
      orderBy('date', 'desc'),
      limit(400),
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: MealEntry[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<MealEntry, 'id'>),
        }));
        setMonthEntries(list);
        setMonthLoading(false);
      },
      (err) => {
        setMonthLoading(false);
        handleFirestoreError(err, OperationType.LIST, entriesPath);
      },
    );

    return unsub;
  }, [authReady, uid, activeSpaceId, tab, galleryMonth]);

  // 5. Subscribe to latest notes (bounded to 10)
  useEffect(() => {
    if (!authReady || !uid || !activeSpaceId) return;
    const notesPath = `spaces/${activeSpaceId}/notes`;
    const q = query(
      collection(db, 'spaces', activeSpaceId, 'notes'),
      orderBy('createdAt', 'desc'),
      limit(10),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: PartnerNote[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<PartnerNote, 'id'>),
        }));
        setNotes(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, notesPath),
    );
    return unsub;
  }, [authReady, uid, activeSpaceId]);

  // 6. Subscribe to weight history (bounded to 60 latest points)
  useEffect(() => {
    if (!authReady || !uid || !activeSpaceId) return;
    const weightsPath = `spaces/${activeSpaceId}/weights`;
    const q = query(
      collection(db, 'spaces', activeSpaceId, 'weights'),
      orderBy('date', 'desc'),
      limit(60),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: WeightEntry[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<WeightEntry, 'id'>),
        }));
        setWeights(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, weightsPath),
    );
    return unsub;
  }, [authReady, uid, activeSpaceId]);

  const dailyEntries = useMemo(
    () => weekEntries.filter((e) => e.date === selectedDate),
    [weekEntries, selectedDate],
  );

  const weekDatesWithEntries = useMemo(() => {
    const s = new Set<string>();
    weekEntries.forEach((e) => s.add(e.date));
    return s;
  }, [weekEntries]);

  async function handleGoogleSignIn() {
    setAuthError('');
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = formatAuthError(err);
      if (msg) setAuthError(msg);
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleEmailSignIn(email: string, password: string) {
    setAuthError('');
    setAuthLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleEmailSignUp(email: string, password: string, name: string) {
    setAuthError('');
    setAuthLoading(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      if (name) {
        await updateProfile(cred.user, { displayName: name });
      }
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleSignOut() {
    await signOut(auth);
  }

  function openAddSheet(mealType?: MealType, overrideDate?: string) {
    setEditingEntry(null);
    setSheetDefaultDate(overrideDate || selectedDate);
    setSheetDefaultMeal(mealType);
    setSheetOpen(true);
  }

  function openEditSheet(entry: MealEntry) {
    setEditingEntry(entry);
    setSheetDefaultDate(entry.date);
    setSheetDefaultMeal(entry.mealType);
    setSheetOpen(true);
  }

  // Loading auth gate
  if (!authReady || (user && profileLoading)) {
    return (
      <div className="min-h-screen bg-[var(--color-canvas)] flex items-center justify-center">
        <div className="text-center space-y-2">
          <p className="font-display text-2xl font-semibold text-[var(--color-ink)] inline-flex items-center gap-2">
            <Heart className="w-5 h-5 text-[var(--color-sage)] fill-[var(--color-sage)]" />
            Mam Ara
          </p>
          <p className="text-xs text-[var(--color-muted)]">Membuka jurnal...</p>
        </div>
      </div>
    );
  }

  // Unauthenticated state
  if (!user) {
    return (
      <SignInLanding
        loading={authLoading}
        error={authError}
        onGoogleSignIn={handleGoogleSignIn}
        onEmailSignIn={handleEmailSignIn}
        onEmailSignUp={handleEmailSignUp}
      />
    );
  }

  // Authenticated, needs to create or join a shared space
  if (!activeSpaceId) {
    return (
      <SpaceOnboarding
        user={user}
        onSpaceReady={(id) => {
          setActiveSpaceId(id);
          showToast('Jurnal siap digunakan');
        }}
        onSignOut={handleSignOut}
      />
    );
  }

  // Waiting for space document
  if (!space) {
    return (
      <div className="min-h-screen bg-[var(--color-canvas)] flex items-center justify-center">
        <div className="text-center space-y-2">
          <p className="font-display text-xl font-semibold text-[var(--color-ink)]">
            Menyinkronkan jurnal...
          </p>
          <p className="text-xs text-[var(--color-muted)]">Mohon tunggu sebentar</p>
        </div>
      </div>
    );
  }

  const navItems: Array<{ id: NavTab; label: string; icon: typeof BookOpen }> = [
    { id: 'today', label: 'Hari Ini', icon: BookOpen },
    { id: 'gallery', label: 'Galeri', icon: Images },
    { id: 'weekly', label: 'Mingguan', icon: BarChart3 },
    { id: 'progress', label: 'Progres', icon: LineChartIcon },
    { id: 'settings', label: 'Atur', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[var(--color-canvas)] flex flex-col">
      {/* Desktop & Mobile Top Bar (strict 3-zone contract) */}
      <header className="sticky top-0 z-30 bg-[var(--color-canvas)]/92 backdrop-blur-md border-b border-[var(--color-line)]">
        <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => {
              setTab('today');
              setSelectedDate(getTodayKey());
            }}
            className="inline-flex items-center gap-2 font-display text-lg sm:text-xl font-semibold tracking-tight text-[var(--color-ink)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Heart className="w-4 h-4 text-[var(--color-sage)] fill-[var(--color-sage)] shrink-0" />
            {space.name}
          </button>

          <nav className="hidden md:flex items-center gap-6">
            {navItems.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'weekly') setWeekAnchorDate(selectedDate);
                    if (item.id === 'gallery') setGalleryMonth(getMonthKey(selectedDate));
                    setTab(item.id);
                  }}
                  className={`py-1 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-[var(--color-sage)] text-[var(--color-ink)]'
                      : 'border-transparent text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  {item.id === 'settings' ? 'Pengaturan' : item.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => openAddSheet()}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-full bg-[var(--color-sage)] hover:bg-[var(--color-sage-hover)] text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Catat Mam
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24 md:pb-12">
        {tab === 'today' && (
          <DailyView
            space={space}
            uid={user.uid}
            nickname={myNickname}
            selectedDate={selectedDate}
            onSelectDate={(dk) => {
              setSelectedDate(dk);
              setWeekAnchorDate(dk);
            }}
            entries={dailyEntries}
            weekDatesWithEntries={weekDatesWithEntries}
            notes={notes}
            loading={entriesLoading}
            onOpenAdd={(mt) => openAddSheet(mt)}
            onEditEntry={openEditSheet}
            onOpenPhoto={(url, title, subtitle, uploadedAtLabel) =>
              setPhotoView({ url, title, subtitle, uploadedAtLabel })
            }
            onToast={showToast}
          />
        )}

        {tab === 'gallery' && (
          <GalleryView
            space={space}
            monthKey={galleryMonth}
            onChangeMonth={setGalleryMonth}
            monthEntries={monthEntries}
            loading={monthLoading}
            onEditEntry={openEditSheet}
            onAddForDate={(dk) => openAddSheet(undefined, dk)}
            onOpenPhoto={(url, title, subtitle, uploadedAtLabel) =>
              setPhotoView({ url, title, subtitle, uploadedAtLabel })
            }
          />
        )}

        {tab === 'weekly' && (
          <WeeklyView
            space={space}
            anchorDate={weekAnchorDate}
            onChangeAnchorDate={setWeekAnchorDate}
            weekEntries={weekEntries}
            onJumpToDate={(dk) => {
              setSelectedDate(dk);
              setTab('today');
            }}
          />
        )}

        {tab === 'progress' && (
          <ProgressView
            space={space}
            uid={user.uid}
            nickname={myNickname}
            weights={weights}
            onToast={showToast}
          />
        )}

        {tab === 'settings' && (
          <SettingsView
            space={space}
            members={members}
            uid={user.uid}
            email={user.email || ''}
            currentNickname={myNickname}
            onSignOut={handleSignOut}
            onToast={showToast}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Navigation (compact 5 tabs, stays under 15% cap) */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-[var(--color-surface)]/95 backdrop-blur-md border-t border-[var(--color-line)] pb-safe"
        aria-label="Navigasi utama"
      >
        <div className="grid grid-cols-5 h-15">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'weekly') setWeekAnchorDate(selectedDate);
                  if (item.id === 'gallery') setGalleryMonth(getMonthKey(selectedDate));
                  setTab(item.id);
                }}
                className={`flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                  active ? 'text-[var(--color-sage-ink)]' : 'text-[var(--color-muted)]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Add / Edit Meal Bottom Sheet / Modal */}
      <AddMealSheet
        open={sheetOpen}
        spaceId={space.id}
        uid={user.uid}
        nickname={myNickname}
        defaultDate={sheetDefaultDate}
        defaultMealType={sheetDefaultMeal}
        editingEntry={editingEntry}
        onClose={() => {
          setSheetOpen(false);
          setEditingEntry(null);
        }}
        onSaved={showToast}
      />

      {/* Fullscreen Photo Lightbox */}
      <PhotoModal
        imageUrl={photoView?.url || null}
        title={photoView?.title || ''}
        subtitle={photoView?.subtitle}
        uploadedAtLabel={photoView?.uploadedAtLabel}
        onClose={() => setPhotoView(null)}
      />

      {/* Subtle Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[var(--color-ink)] text-white text-xs sm:text-sm font-medium shadow-lg animate-fade-in whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CatatanMamApp />
    </ErrorBoundary>
  );
}

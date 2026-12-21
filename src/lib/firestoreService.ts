import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { generateInviteCode } from './dateUtils';
import type {
  EntrySource,
  JournalSpace,
  MealEntry,
  MealType,
  PortionUnit,
  UserProfile,
} from '../types';
import type { CompressedPhoto } from './imageUtils';

const photoCache = new Map<string, string>();

export function clearPhotoCache() {
  photoCache.clear();
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function createJournalSpace(params: {
  uid: string;
  email: string;
  nickname: string;
  spaceName: string;
  dailyCalorieTarget: number;
  maintenanceCalories: number;
  goalWeightKg: number;
}): Promise<string> {
  const spaceRef = doc(collection(db, 'spaces'));
  const spaceId = spaceRef.id;
  const inviteCode = generateInviteCode();
  const safeNick = params.nickname.trim().slice(0, 60) || 'Aku';
  const safeName = params.spaceName.trim().slice(0, 80) || 'Jurnal Diet Kita';
  const maintenance = Math.max(1000, Math.min(6500, Math.round(params.maintenanceCalories)));
  const dailyTarget = Math.max(800, Math.min(6000, Math.round(params.dailyCalorieTarget)));
  const weeklyDeficitTarget = Math.max(0, Math.min(10000, (maintenance - dailyTarget) * 7));
  const goalWeight = Math.max(0, Math.min(300, Number(params.goalWeightKg) || 0));

  try {
    const batch = writeBatch(db);
    batch.set(spaceRef, {
      name: safeName,
      inviteCode,
      ownerId: params.uid,
      memberIds: [params.uid],
      dailyCalorieTarget: dailyTarget,
      maintenanceCalories: maintenance,
      weeklyDeficitTarget,
      goalWeightKg: goalWeight,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'spaces', spaceId, 'members', params.uid), {
      uid: params.uid,
      nickname: safeNick,
      role: 'owner',
      joinedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'invites', inviteCode), {
      spaceId,
      ownerId: params.uid,
      createdAt: serverTimestamp(),
    });

    batch.set(doc(db, 'users', params.uid), {
      uid: params.uid,
      nickname: safeNick,
      email: params.email.slice(0, 200),
      activeSpaceId: spaceId,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return spaceId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `spaces/${spaceId}`);
  }
}

export async function joinJournalSpaceByCode(params: {
  uid: string;
  email: string;
  nickname: string;
  code: string;
}): Promise<string> {
  const normalized = params.code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (normalized.length !== 6) {
    throw new Error('Kode undangan harus terdiri dari 6 huruf atau angka.');
  }

  let spaceId = '';
  try {
    const inviteSnap = await getDoc(doc(db, 'invites', normalized));
    if (!inviteSnap.exists()) {
      throw new Error('Kode undangan tidak ditemukan. Cek kembali kode dari pasanganmu ya.');
    }
    spaceId = String(inviteSnap.data().spaceId || '');
  } catch (err) {
    if (err instanceof Error && err.message.includes('Kode undangan')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.GET, `invites/${normalized}`);
  }

  const safeNick = params.nickname.trim().slice(0, 60) || 'Partner';

  // Read space doc: if already a member, simply update activeSpaceId.
  // If not yet a member, join atomically using existing memberIds?
  // Wait: non-members cannot read spaces/{spaceId}, so use a dedicated join check?
  // Wait! In our rules, Action 2 checks existing().memberIds on spaces/{spaceId}.
  // Since Firestore rules deny `get` for non-members, client needs `arrayUnion`!
  // Let's handle both cases safely: first try setting activeSpaceId directly if already member,
  // otherwise run the atomic batch with `arrayUnion(params.uid)` (which doesn't need a prior read!).
  try {
    const { arrayUnion } = await import('firebase/firestore');
    const batch = writeBatch(db);
    batch.update(doc(db, 'spaces', spaceId), {
      memberIds: arrayUnion(params.uid),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'spaces', spaceId, 'members', params.uid), {
      uid: params.uid,
      nickname: safeNick,
      role: 'partner',
      joinedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', params.uid), {
      uid: params.uid,
      nickname: safeNick,
      email: params.email.slice(0, 200),
      activeSpaceId: spaceId,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return spaceId;
  } catch (err) {
    // Fallback: user might already be a member of this space!
    try {
      const existingSpace = await getDoc(doc(db, 'spaces', spaceId));
      if (existingSpace.exists()) {
        await setDoc(doc(db, 'users', params.uid), {
          uid: params.uid,
          nickname: safeNick,
          email: params.email.slice(0, 200),
          activeSpaceId: spaceId,
          updatedAt: serverTimestamp(),
        });
        return spaceId;
      }
    } catch {
      // fall through to original error handler
    }
    handleFirestoreError(err, OperationType.WRITE, `spaces/${spaceId}`);
  }
}

export async function updateSpaceTargets(
  spaceId: string,
  updates: {
    name: string;
    dailyCalorieTarget: number;
    maintenanceCalories: number;
    weeklyDeficitTarget: number;
    goalWeightKg: number;
  },
): Promise<void> {
  const path = `spaces/${spaceId}`;
  try {
    await updateDoc(doc(db, 'spaces', spaceId), {
      name: updates.name.trim().slice(0, 80) || 'Jurnal Diet Kita',
      dailyCalorieTarget: Math.max(800, Math.min(6000, Math.round(updates.dailyCalorieTarget))),
      maintenanceCalories: Math.max(1000, Math.min(6500, Math.round(updates.maintenanceCalories))),
      weeklyDeficitTarget: Math.max(0, Math.min(10000, Math.round(updates.weeklyDeficitTarget))),
      goalWeightKg: Math.max(0, Math.min(300, Number(updates.goalWeightKg) || 0)),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateMyNickname(
  spaceId: string,
  uid: string,
  email: string,
  nickname: string,
): Promise<void> {
  const safeNick = nickname.trim().slice(0, 60);
  if (!safeNick) return;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'spaces', spaceId, 'members', uid), {
      nickname: safeNick,
    });
    batch.update(doc(db, 'users', uid), {
      nickname: safeNick,
      email: email.slice(0, 200),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `spaces/${spaceId}/members/${uid}`);
  }
}

export interface NewMealInput {
  date: string;
  time: string;
  mealType: MealType;
  name: string;
  amount: number;
  unit: PortionUnit;
  grams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  source: EntrySource;
  note: string;
}

export async function addMealEntries(params: {
  spaceId: string;
  uid: string;
  nickname: string;
  items: NewMealInput[];
  photo?: CompressedPhoto | null;
}): Promise<void> {
  if (params.items.length === 0) return;
  const path = `spaces/${params.spaceId}/entries`;

  try {
    const batch = writeBatch(db);
    const sharedPhotoRef = params.photo
      ? doc(collection(db, 'spaces', params.spaceId, 'mealPhotos'))
      : null;

    let firstEntryId = '';

    params.items.forEach((item, index) => {
      const entryRef = doc(collection(db, 'spaces', params.spaceId, 'entries'));
      if (index === 0) firstEntryId = entryRef.id;
      const attachPhoto = Boolean(sharedPhotoRef && index === 0);

      batch.set(entryRef, {
        date: item.date,
        time: item.time,
        mealType: item.mealType,
        name: item.name.trim().slice(0, 120) || 'Makanan',
        amount: Math.max(0.1, Math.min(10000, Number(item.amount) || 1)),
        unit: item.unit,
        grams: Math.max(0, Math.min(10000, Math.round(Number(item.grams) || 0))),
        calories: Math.max(0, Math.min(10000, Math.round(Number(item.calories) || 0))),
        protein: Math.max(0, Math.min(500, Math.round((Number(item.protein) || 0) * 10) / 10)),
        carbs: Math.max(0, Math.min(1000, Math.round((Number(item.carbs) || 0) * 10) / 10)),
        fat: Math.max(0, Math.min(500, Math.round((Number(item.fat) || 0) * 10) / 10)),
        source: item.source,
        note: item.note.trim().slice(0, 300),
        hasPhoto: attachPhoto,
        photoId: attachPhoto && sharedPhotoRef ? sharedPhotoRef.id : '',
        createdByUid: params.uid,
        createdByName: params.nickname.trim().slice(0, 60) || 'Aku',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    if (sharedPhotoRef && params.photo && firstEntryId) {
      batch.set(sharedPhotoRef, {
        entryId: firstEntryId,
        mimeType: params.photo.mimeType,
        dataUrl: params.photo.dataUrl,
        createdByUid: params.uid,
        createdAt: serverTimestamp(),
      });
      photoCache.set(`${params.spaceId}:${sharedPhotoRef.id}`, params.photo.dataUrl);
    }

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateMealEntry(params: {
  spaceId: string;
  uid: string;
  entry: MealEntry;
  updates: NewMealInput;
  newPhoto?: CompressedPhoto | null;
  removePhoto?: boolean;
}): Promise<void> {
  const path = `spaces/${params.spaceId}/entries/${params.entry.id}`;
  try {
    const batch = writeBatch(db);
    let hasPhoto = params.entry.hasPhoto;
    let photoId = params.entry.photoId;

    if (params.newPhoto) {
      if (photoId) {
        batch.delete(doc(db, 'spaces', params.spaceId, 'mealPhotos', photoId));
        photoCache.delete(`${params.spaceId}:${photoId}`);
      }
      const newPhotoRef = doc(collection(db, 'spaces', params.spaceId, 'mealPhotos'));
      batch.set(newPhotoRef, {
        entryId: params.entry.id,
        mimeType: params.newPhoto.mimeType,
        dataUrl: params.newPhoto.dataUrl,
        createdByUid: params.uid,
        createdAt: serverTimestamp(),
      });
      hasPhoto = true;
      photoId = newPhotoRef.id;
      photoCache.set(`${params.spaceId}:${photoId}`, params.newPhoto.dataUrl);
    } else if (params.removePhoto && photoId) {
      batch.delete(doc(db, 'spaces', params.spaceId, 'mealPhotos', photoId));
      photoCache.delete(`${params.spaceId}:${photoId}`);
      hasPhoto = false;
      photoId = '';
    }

    batch.update(doc(db, 'spaces', params.spaceId, 'entries', params.entry.id), {
      date: params.updates.date,
      time: params.updates.time,
      mealType: params.updates.mealType,
      name: params.updates.name.trim().slice(0, 120) || 'Makanan',
      amount: Math.max(0.1, Math.min(10000, Number(params.updates.amount) || 1)),
      unit: params.updates.unit,
      grams: Math.max(0, Math.min(10000, Math.round(Number(params.updates.grams) || 0))),
      calories: Math.max(0, Math.min(10000, Math.round(Number(params.updates.calories) || 0))),
      protein: Math.max(0, Math.min(500, Math.round((Number(params.updates.protein) || 0) * 10) / 10)),
      carbs: Math.max(0, Math.min(1000, Math.round((Number(params.updates.carbs) || 0) * 10) / 10)),
      fat: Math.max(0, Math.min(500, Math.round((Number(params.updates.fat) || 0) * 10) / 10)),
      source: params.updates.source,
      note: params.updates.note.trim().slice(0, 300),
      hasPhoto,
      photoId,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteMealEntry(spaceId: string, entry: MealEntry): Promise<void> {
  const path = `spaces/${spaceId}/entries/${entry.id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'spaces', spaceId, 'entries', entry.id));
    if (entry.hasPhoto && entry.photoId) {
      batch.delete(doc(db, 'spaces', spaceId, 'mealPhotos', entry.photoId));
      photoCache.delete(`${spaceId}:${entry.photoId}`);
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchMealPhotoUrl(spaceId: string, photoId: string): Promise<string | null> {
  if (!photoId) return null;
  const key = `${spaceId}:${photoId}`;
  const cached = photoCache.get(key);
  if (cached) return cached;

  const path = `spaces/${spaceId}/mealPhotos/${photoId}`;
  try {
    const snap = await getDoc(doc(db, 'spaces', spaceId, 'mealPhotos', photoId));
    if (!snap.exists()) return null;
    const dataUrl = String(snap.data().dataUrl || '');
    if (dataUrl) photoCache.set(key, dataUrl);
    return dataUrl || null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function addWeightEntry(params: {
  spaceId: string;
  uid: string;
  nickname: string;
  date: string;
  weightKg: number;
  note: string;
}): Promise<void> {
  const path = `spaces/${params.spaceId}/weights`;
  try {
    const ref = doc(collection(db, 'spaces', params.spaceId, 'weights'));
    await setDoc(ref, {
      date: params.date,
      weightKg: Math.max(20, Math.min(350, Math.round(params.weightKg * 10) / 10)),
      note: params.note.trim().slice(0, 240),
      createdByUid: params.uid,
      createdByName: params.nickname.trim().slice(0, 60) || 'Aku',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteWeightEntry(spaceId: string, weightId: string): Promise<void> {
  const path = `spaces/${spaceId}/weights/${weightId}`;
  try {
    await deleteDoc(doc(db, 'spaces', spaceId, 'weights', weightId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function addPartnerNote(params: {
  spaceId: string;
  uid: string;
  nickname: string;
  date: string;
  message: string;
}): Promise<void> {
  const safe = params.message.trim().slice(0, 280);
  if (!safe) return;
  const path = `spaces/${params.spaceId}/notes`;
  try {
    const ref = doc(collection(db, 'spaces', params.spaceId, 'notes'));
    await setDoc(ref, {
      date: params.date,
      message: safe,
      authorUid: params.uid,
      authorName: params.nickname.trim().slice(0, 60) || 'Aku',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deletePartnerNote(spaceId: string, noteId: string): Promise<void> {
  const path = `spaces/${spaceId}/notes/${noteId}`;
  try {
    await deleteDoc(doc(db, 'spaces', spaceId, 'notes', noteId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/** Delete all entries, photos, weight logs, and encouragement notes inside a journal space. */
export async function clearAllSpaceData(spaceId: string): Promise<number> {
  const subcollections = ['entries', 'mealPhotos', 'weights', 'notes'] as const;
  let totalDeleted = 0;

  try {
    for (const sub of subcollections) {
      const colRef = collection(db, 'spaces', spaceId, sub);
      const snap = await getDocs(colRef);
      if (snap.empty) continue;

      const docs = snap.docs;
      for (let i = 0; i < docs.length; i += 400) {
        const chunk = docs.slice(i, i + 400);
        const batch = writeBatch(db);
        chunk.forEach((d) => batch.delete(d.ref));
        await batch.commit();
        totalDeleted += chunk.length;
      }
    }
    photoCache.clear();
    return totalDeleted;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `spaces/${spaceId}`);
  }
}

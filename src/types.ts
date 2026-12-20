import type { Timestamp } from 'firebase/firestore';

export type MealType = 'sarapan' | 'siang' | 'malam' | 'camilan';

export type PortionUnit =
  | 'gram'
  | 'potong'
  | 'porsi'
  | 'butir'
  | 'gelas'
  | 'sdm'
  | 'mangkuk'
  | 'buah';

export type EntrySource = 'ai' | 'menu' | 'manual';

export interface UserProfile {
  uid: string;
  nickname: string;
  email: string;
  activeSpaceId: string;
  updatedAt?: Timestamp;
}

export interface JournalSpace {
  id: string;
  name: string;
  inviteCode: string;
  ownerId: string;
  memberIds: string[];
  dailyCalorieTarget: number;
  maintenanceCalories: number;
  weeklyDeficitTarget: number;
  goalWeightKg: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface SpaceMember {
  uid: string;
  nickname: string;
  role: 'owner' | 'partner';
  joinedAt?: Timestamp;
}

export interface MealEntry {
  id: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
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
  hasPhoto: boolean;
  photoId: string;
  createdByUid: string;
  createdByName: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface MealPhoto {
  id: string;
  entryId: string;
  mimeType: 'image/jpeg' | 'image/webp';
  dataUrl: string;
  createdByUid: string;
  createdAt?: Timestamp;
}

export interface WeightEntry {
  id: string;
  date: string; // YYYY-MM-DD
  weightKg: number;
  note: string;
  createdByUid: string;
  createdByName: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PartnerNote {
  id: string;
  date: string; // YYYY-MM-DD
  message: string;
  authorUid: string;
  authorName: string;
  createdAt?: Timestamp;
}

export interface EstimatedFoodItem {
  name: string;
  amount: number;
  unit: PortionUnit;
  grams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  note: string;
}

export interface FoodCatalogItem {
  id: string;
  name: string;
  category: 'pokok' | 'lauk' | 'sayur' | 'jajanan' | 'minuman' | 'buah';
  aliases?: string[];
  per100g: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  };
  defaultUnit: PortionUnit;
  unitGrams: number;
  unitLabel: string;
}

export const MEAL_TYPE_LABELS: Record<MealType, string> = {
  sarapan: 'Sarapan',
  siang: 'Makan Siang',
  malam: 'Makan Malam',
  camilan: 'Camilan',
};

export const MEAL_TYPE_ORDER: MealType[] = ['sarapan', 'siang', 'malam', 'camilan'];

export const UNIT_LABELS: Record<PortionUnit, string> = {
  gram: 'gr',
  potong: 'potong',
  porsi: 'porsi',
  butir: 'butir',
  gelas: 'gelas',
  sdm: 'sdm',
  mangkuk: 'mangkuk',
  buah: 'buah',
};

export const SOURCE_LABELS: Record<EntrySource, string> = {
  ai: 'Tanya AI',
  menu: 'Cari Menu',
  manual: 'Manual',
};

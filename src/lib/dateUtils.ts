const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const MONTHS_LONG = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const DAYS_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const DAYS_LONG = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function fromDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function getTodayKey(): string {
  return toDateKey(new Date());
}

export function getCurrentTimeKey(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function addDays(dateKey: string, delta: number): string {
  const d = fromDateKey(dateKey);
  d.setDate(d.getDate() + delta);
  return toDateKey(d);
}

/** Returns Monday..Sunday (7 YYYY-MM-DD keys) containing `dateKey` */
export function getWeekDates(dateKey: string): string[] {
  const d = fromDateKey(dateKey);
  const day = d.getDay(); // 0 = Sun, 1 = Mon, ...
  const diffToMonday = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diffToMonday);
  const result: string[] = [];
  for (let i = 0; i < 7; i += 1) {
    result.push(toDateKey(d));
    d.setDate(d.getDate() + 1);
  }
  return result;
}

export function getDayShortLabel(dateKey: string): string {
  return DAYS_SHORT[fromDateKey(dateKey).getDay()];
}

export function getDayNumber(dateKey: string): number {
  return fromDateKey(dateKey).getDate();
}

export function formatDateLong(dateKey: string): string {
  const d = fromDateKey(dateKey);
  const today = getTodayKey();
  const label = `${DAYS_LONG[d.getDay()]}, ${d.getDate()} ${MONTHS_LONG[d.getMonth()]}`;
  if (dateKey === today) return `Hari ini · ${d.getDate()} ${MONTHS_LONG[d.getMonth()]}`;
  if (dateKey === addDays(today, -1)) return `Kemarin · ${d.getDate()} ${MONTHS_LONG[d.getMonth()]}`;
  return label;
}

export function formatDateShort(dateKey: string): string {
  const d = fromDateKey(dateKey);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

export function formatWeekRange(weekDates: string[]): string {
  if (weekDates.length === 0) return '';
  const start = fromDateKey(weekDates[0]);
  const end = fromDateKey(weekDates[weekDates.length - 1]);
  if (start.getMonth() === end.getMonth()) {
    return `${start.getDate()}–${end.getDate()} ${MONTHS_LONG[end.getMonth()]} ${end.getFullYear()}`;
  }
  return `${start.getDate()} ${MONTHS_SHORT[start.getMonth()]} – ${end.getDate()} ${MONTHS_SHORT[end.getMonth()]} ${end.getFullYear()}`;
}

export function formatNumber(val: number): string {
  return Math.round(val).toLocaleString('id-ID');
}

export function formatDecimal(val: number, digits = 1): string {
  return val.toLocaleString('id-ID', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function suggestMealTypeByTime(timeStr?: string): 'sarapan' | 'siang' | 'malam' | 'camilan' {
  const hour = timeStr ? Number(timeStr.split(':')[0]) : new Date().getHours();
  if (hour >= 4 && hour < 10) return 'sarapan';
  if (hour >= 10 && hour < 15) return 'siang';
  if (hour >= 17 && hour < 22) return 'malam';
  return 'camilan';
}

export function getMonthKey(dateKey: string): string {
  return dateKey.slice(0, 7); // YYYY-MM
}

export function shiftMonth(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, (m || 1) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function getMonthBounds(monthKey: string): { start: string; end: string; daysInMonth: number } {
  const [y, m] = monthKey.split('-').map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  return {
    start: `${monthKey}-01`,
    end: `${monthKey}-${String(lastDay).padStart(2, '0')}`,
    daysInMonth: lastDay,
  };
}

export function formatMonthLong(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  return `${MONTHS_LONG[(m || 1) - 1]} ${y}`;
}

/** Returns Monday-first calendar cells for a month (null = padding cell). */
export function getMonthCalendarCells(monthKey: string): Array<string | null> {
  const [y, m] = monthKey.split('-').map(Number);
  const firstDay = new Date(y, (m || 1) - 1, 1);
  const dayOfWeek = firstDay.getDay(); // 0=Sun..6=Sat
  const leadingBlanks = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  const daysInMonth = new Date(y, m, 0).getDate();
  const cells: Array<string | null> = [];
  for (let i = 0; i < leadingBlanks; i += 1) cells.push(null);
  for (let d = 1; d <= daysInMonth; d += 1) {
    cells.push(`${monthKey}-${String(d).padStart(2, '0')}`);
  }
  return cells;
}

/** Format exact Firestore Timestamp into Indonesian local upload time e.g. "12:34" or "20 Des, 12:34". */
export function formatUploadClock(
  createdAt: { toDate?: () => Date } | undefined,
  fallbackTime?: string,
): string {
  if (createdAt && typeof createdAt.toDate === 'function') {
    const dt = createdAt.toDate();
    const hh = String(dt.getHours()).padStart(2, '0');
    const mm = String(dt.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  }
  return fallbackTime || '--:--';
}

export function formatUploadFull(
  createdAt: { toDate?: () => Date } | undefined,
  fallbackDate?: string,
  fallbackTime?: string,
): string {
  if (createdAt && typeof createdAt.toDate === 'function') {
    const dt = createdAt.toDate();
    const hh = String(dt.getHours()).padStart(2, '0');
    const mm = String(dt.getMinutes()).padStart(2, '0');
    return `${dt.getDate()} ${MONTHS_SHORT[dt.getMonth()]}, ${hh}:${mm}`;
  }
  if (fallbackDate && fallbackTime) {
    return `${formatDateShort(fallbackDate)}, ${fallbackTime}`;
  }
  return fallbackTime || '';
}

/**
 * Ethiopian calendar helpers for Fleet date input/display.
 *
 * Dates are stored as Gregorian YYYY-MM-DD. The UI can show and accept
 * Ethiopian dates (including Pagume) when the user selects that calendar.
 * The conversion uses the same deterministic rule as the backend importer:
 * Meskerem 1 is Sep 11, or Sep 12 when the following Gregorian year is leap.
 */

export interface EthiopianDate {
  year: number;
  month: number; // 1..13 (13 = Pagume)
  day: number;
}

export const ETHIOPIAN_MONTHS_EN = [
  'Meskerem', 'Tikimt', 'Hidar', 'Tahsas', 'Tir', 'Yekatit',
  'Megabit', 'Miazia', 'Ginbot', 'Sene', 'Hamle', 'Nehase', 'Pagume',
];

export const ETHIOPIAN_MONTHS_AM = [
  'መስከረም', 'ጥቅምት', 'ኅዳር', 'ታኅሣሥ', 'ጥር', 'የካቲት',
  'መጋቢት', 'ሚያዝያ', 'ግንቦት', 'ሰኔ', 'ሐምሌ', 'ነሐሴ', 'ጳጉሜ',
];

function isGregorianLeap(year: number): boolean {
  if (year % 4 !== 0) return false;
  if (year % 100 !== 0) return true;
  return year % 400 === 0;
}

export function ethiopianIsLeap(year: number): boolean {
  return year % 4 === 0;
}

export function ethiopianMonthLength(year: number, month: number): number {
  if (month >= 1 && month <= 12) return 30;
  if (month === 13) return ethiopianIsLeap(year) ? 6 : 5;
  return 0;
}

/** UTC date of Meskerem 1 for an Ethiopian year. */
function ethiopianNewYearUtc(year: number): Date {
  const gregorianYear = year + 7;
  const followingGregorianIsLeap = isGregorianLeap(gregorianYear + 1);
  return new Date(Date.UTC(gregorianYear, 8, followingGregorianIsLeap ? 12 : 11));
}

/** Convert an Ethiopian date to Gregorian YYYY-MM-DD. Returns null if invalid. */
export function ethiopianToYmd(year: number, month: number, day: number): string | null {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  if (year < 1900 || year > 2200) return null;
  if (month < 1 || month > 13) return null;
  if (day < 1 || day > ethiopianMonthLength(year, month)) return null;
  const ny = ethiopianNewYearUtc(year);
  const date = new Date(ny.getTime() + (30 * (month - 1) + (day - 1)) * 86400000);
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function localParts(input: Date | string): { y: number; m: number; d: number } | null {
  if (typeof input === 'string') {
    const raw = input.trim();
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
    if (m) return { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
  }
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return null;
  return { y: date.getFullYear(), m: date.getMonth() + 1, d: date.getDate() };
}

/** Convert a Gregorian date (Date or YYYY-MM-DD/ISO string) to Ethiopian. */
export function gregorianToEthiopian(input: Date | string): EthiopianDate | null {
  const parts = localParts(input);
  if (!parts) return null;
  const utc = Date.UTC(parts.y, parts.m - 1, parts.d);
  let ey = parts.y - 8;
  while (ethiopianNewYearUtc(ey + 1).getTime() <= utc) ey += 1;
  while (ethiopianNewYearUtc(ey).getTime() > utc) ey -= 1;
  const diff = Math.floor((utc - ethiopianNewYearUtc(ey).getTime()) / 86400000);
  return {
    year: ey,
    month: Math.floor(diff / 30) + 1,
    day: (diff % 30) + 1,
  };
}

export function ethiopianMonthName(month: number, lang: 'en' | 'am' = 'en'): string {
  const list = lang === 'am' ? ETHIOPIAN_MONTHS_AM : ETHIOPIAN_MONTHS_EN;
  return list[month - 1] || String(month);
}

/** Display an Ethiopian date as DD/MM/YYYY EC (or ዓ.ም in Amharic). */
export function formatEthiopianDate(input: Date | string, lang: 'en' | 'am' = 'en'): string {
  const e = gregorianToEthiopian(input);
  if (!e) return '—';
  const dd = String(e.day).padStart(2, '0');
  const mm = String(e.month).padStart(2, '0');
  return `${dd}/${mm}/${e.year} ${lang === 'am' ? 'ዓ.ም' : 'EC'}`;
}

/** Ethiopian date range of one Gregorian month, e.g. "Meskerem 21 – Tikimt 20, 2019 EC". */
export function ethiopianMonthRange(year: number, month: number, lang: 'en' | 'am' = 'en'): string {
  const first = gregorianToEthiopian(`${year}-${String(month).padStart(2, '0')}-01`);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const last = gregorianToEthiopian(`${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`);
  if (!first || !last) return '';
  const era = lang === 'am' ? 'ዓ.ም' : 'EC';
  const fmt = (e: EthiopianDate, withYear: boolean) =>
    `${ethiopianMonthName(e.month, lang)} ${e.day}${withYear ? `, ${e.year}` : ''}`;
  if (first.year === last.year) {
    return `${fmt(first, false)} – ${fmt(last, true)} ${era}`;
  }
  return `${fmt(first, true)} ${era} – ${fmt(last, true)} ${era}`;
}

/** Today in the Ethiopian calendar. */
export function todayEthiopian(): EthiopianDate {
  return gregorianToEthiopian(new Date())!;
}

/** A practical year list around the current Ethiopian year. */
export function ethiopianYearOptions(center?: number): number[] {
  const base = center ?? todayEthiopian().year;
  const years: number[] = [];
  for (let y = base - 10; y <= base + 10; y += 1) years.push(y);
  return years;
}

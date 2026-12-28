import { useMemo } from 'react';
import { useUIStore } from '../../stores/uiStore';
import { useLang, useT } from '../../i18n';
import { formatDisplayDate } from '../../lib/dates';
import {
  ethiopianMonthLength,
  ethiopianMonthName,
  ethiopianMonthRange,
  ethiopianToYmd,
  ethiopianYearOptions,
  formatEthiopianDate,
  gregorianToEthiopian,
  todayEthiopian,
} from '../../lib/ethiopianDate';

/** Display a stored date in the calendar the user selected. Dates stay Gregorian in storage. */
export function calendarDateText(
  value: string | Date | null | undefined,
  calendar: 'gregorian' | 'ethiopian',
  lang: 'en' | 'am',
): string {
  if (!value) return '—';
  return calendar === 'ethiopian' ? formatEthiopianDate(value, lang) : formatDisplayDate(value);
}

/** Gregorian month + Ethiopian range when the Ethiopian calendar is active. */
export function calendarPeriodText(
  year: number,
  month: number,
  calendar: 'gregorian' | 'ethiopian',
  lang: 'en' | 'am',
  monthName: string,
): string {
  const base = `${monthName} ${year}`;
  if (calendar !== 'ethiopian') return base;
  return `${base} · ${ethiopianMonthRange(year, month, lang)}`;
}

/** Subscribe a component to the active calendar without reading the value. */
export function useCalendar() {
  return useUIStore((s) => s.calendar);
}

/** Global calendar switch: Gregorian / Ethiopian. Dates are always stored as Gregorian. */
export function CalendarToggle({ className = '' }: { className?: string }) {
  const calendar = useUIStore((s) => s.calendar);
  const setCalendar = useUIStore((s) => s.setCalendar);
  const t = useT();

  return (
    <div
      className={`inline-flex items-center rounded-lg border border-line bg-surface p-0.5 ${className}`}
      role="group"
      aria-label={t('calendarLabel')}
      title={t('calendarStoredHint')}
    >
      <button
        type="button"
        onClick={() => setCalendar('gregorian')}
        aria-pressed={calendar === 'gregorian'}
        className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors ${
          calendar === 'gregorian' ? 'bg-primary-600 text-white' : 'text-muted hover:text-ink'
        }`}
      >
        {t('calendarGregorian')}
      </button>
      <button
        type="button"
        onClick={() => setCalendar('ethiopian')}
        aria-pressed={calendar === 'ethiopian'}
        className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors ${
          calendar === 'ethiopian' ? 'bg-primary-600 text-white' : 'text-muted hover:text-ink'
        }`}
      >
        {t('calendarEthiopian')}
      </button>
    </div>
  );
}

interface DateInputProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  disabled?: boolean;
  required?: boolean;
  id?: string;
  className?: string;
  max?: string;
  min?: string;
  ariaLabel?: string;
  /** Hide the secondary date hint under the field. */
  hideHint?: boolean;
}

/**
 * Date field that follows the user's calendar preference.
 * The value passed in/out is always Gregorian YYYY-MM-DD.
 */
export function DateInput({
  value,
  onChange,
  label,
  disabled,
  required,
  id,
  className = '',
  max,
  min,
  ariaLabel,
  hideHint,
}: DateInputProps) {
  const calendar = useUIStore((s) => s.calendar);
  const lang = useLang();
  const t = useT();

  const ethiopian = useMemo(() => {
    if (value) return gregorianToEthiopian(value);
    return todayEthiopian();
  }, [value]);

  if (calendar === 'gregorian') {
    return (
      <label className="block" htmlFor={id}>
        {label && (
          <span className="mb-1 block text-xs font-medium text-muted">
            {label}
            {required ? ' *' : ''}
          </span>
        )}
        <input
          id={id}
          type="date"
          aria-label={ariaLabel || label}
          className={`v-input w-full ${className}`}
          value={value}
          min={min}
          max={max}
          disabled={disabled}
          required={required}
          onChange={(e) => onChange(e.target.value)}
        />
        {value && !hideHint && (
          <span className="mt-1 block text-[11px] text-muted">{formatEthiopianDate(value, lang)}</span>
        )}
      </label>
    );
  }

  const e = ethiopian!;
  const maxDay = ethiopianMonthLength(e.year, e.month);
  const day = Math.min(e.day, maxDay);
  const years = ethiopianYearOptions(e.year);

  const outOfRange = (y: number, m: number, d: number) => {
    const ymd = ethiopianToYmd(y, m, d);
    if (!ymd) return true;
    if (min && ymd < min) return true;
    if (max && ymd > max) return true;
    return false;
  };

  const update = (nextYear: number, nextMonth: number, nextDay: number) => {
    const maxD = ethiopianMonthLength(nextYear, nextMonth);
    const safeDay = Math.min(nextDay, maxD);
    if (outOfRange(nextYear, nextMonth, safeDay)) return;
    const ymd = ethiopianToYmd(nextYear, nextMonth, safeDay);
    if (ymd) onChange(ymd);
  };

  return (
    <div>
      {label && (
        <span className="mb-1 block text-xs font-medium text-muted">
          {label}
          {required ? ' *' : ''}
        </span>
      )}
      <div className="grid grid-cols-3 gap-1.5" role="group" aria-label={ariaLabel || label}>
        <select
          className="v-input w-full"
          aria-label={t('calendarDay')}
          value={day}
          disabled={disabled}
          onChange={(ev) => update(e.year, e.month, Number(ev.target.value))}
        >
          {Array.from({ length: maxDay }, (_, i) => i + 1).map((d) => (
            <option key={d} value={d} disabled={outOfRange(e.year, e.month, d)}>
              {d}
            </option>
          ))}
        </select>
        <select
          className="v-input w-full"
          aria-label={t('calendarMonth')}
          value={e.month}
          disabled={disabled}
          onChange={(ev) => update(e.year, Number(ev.target.value), day)}
        >
          {Array.from({ length: 13 }, (_, i) => i + 1).map((m) => (
            <option key={m} value={m} disabled={outOfRange(e.year, m, 1)}>
              {ethiopianMonthName(m, lang)}
            </option>
          ))}
        </select>
        <select
          className="v-input w-full"
          aria-label={t('calendarYear')}
          value={e.year}
          disabled={disabled}
          onChange={(ev) => update(Number(ev.target.value), e.month, day)}
        >
          {years.map((y) => (
            <option key={y} value={y} disabled={outOfRange(y, 1, 1)}>
              {y}
            </option>
          ))}
        </select>
      </div>
      {value && !hideHint && (
        <span className="mt-1 block text-[11px] text-muted">{formatDisplayDate(value)}</span>
      )}
    </div>
  );
}

/** Display a stored date in the user's preferred calendar. */
export function DateText({
  value,
  className = '',
}: {
  value?: string | Date | null;
  className?: string;
}) {
  const calendar = useUIStore((s) => s.calendar);
  const lang = useLang();
  if (!value) return <span className={className}>—</span>;
  return <span className={className}>{calendarDateText(value, calendar, lang)}</span>;
}

/** Show the Ethiopian range of the shown Gregorian month when Ethiopian is active. */
export function PeriodRangeHint({
  year,
  month,
  className = 'text-[11px] text-muted',
}: {
  year: number;
  month: number;
  className?: string;
}) {
  const calendar = useUIStore((s) => s.calendar);
  const lang = useLang();
  const t = useT();
  if (calendar !== 'ethiopian') return null;
  return (
    <span className={className}>
      {t('calendarEthiopianRange', { range: ethiopianMonthRange(year, month, lang) })}
    </span>
  );
}

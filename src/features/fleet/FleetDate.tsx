import { useMemo } from 'react';
import { useUIStore } from '../../stores/uiStore';
import { useLang, useT } from '../../i18n';
import { formatDisplayDate } from '../../lib/dates';
import {
  ethiopianMonthLength,
  ethiopianMonthName,
  ethiopianToYmd,
  ethiopianYearOptions,
  formatEthiopianDate,
  gregorianToEthiopian,
  todayEthiopian,
} from '../../lib/ethiopianDate';

interface FleetDateInputProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  disabled?: boolean;
  required?: boolean;
  id?: string;
}

/**
 * Date input that follows the user's calendar preference.
 * The value passed in/out is always Gregorian YYYY-MM-DD.
 */
export function FleetDateInput({ value, onChange, label, disabled, required, id }: FleetDateInputProps) {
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
        {label && <span className="mb-1 block text-xs font-medium text-muted">{label}{required ? ' *' : ''}</span>}
        <input
          id={id}
          type="date"
          className="v-input w-full"
          value={value}
          disabled={disabled}
          required={required}
          onChange={(e) => onChange(e.target.value)}
        />
        {value && <span className="mt-1 block text-[11px] text-muted">{formatEthiopianDate(value, lang)}</span>}
      </label>
    );
  }

  const e = ethiopian!;
  const maxDay = ethiopianMonthLength(e.year, e.month);
  const day = Math.min(e.day, maxDay);
  const years = ethiopianYearOptions(e.year);

  const update = (nextYear: number, nextMonth: number, nextDay: number) => {
    const max = ethiopianMonthLength(nextYear, nextMonth);
    const safeDay = Math.min(nextDay, max);
    const ymd = ethiopianToYmd(nextYear, nextMonth, safeDay);
    if (ymd) onChange(ymd);
  };

  return (
    <div>
      {label && <span className="mb-1 block text-xs font-medium text-muted">{label}{required ? ' *' : ''}</span>}
      <div className="grid grid-cols-3 gap-1.5">
        <select
          className="v-input w-full"
          aria-label={t('fleetFuelDay')}
          value={day}
          disabled={disabled}
          onChange={(ev) => update(e.year, e.month, Number(ev.target.value))}
        >
          {Array.from({ length: maxDay }, (_, i) => i + 1).map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
        <select
          className="v-input w-full"
          aria-label={t('fleetFuelMonth')}
          value={e.month}
          disabled={disabled}
          onChange={(ev) => update(e.year, Number(ev.target.value), day)}
        >
          {Array.from({ length: 13 }, (_, i) => i + 1).map((m) => (
            <option key={m} value={m}>{ethiopianMonthName(m, lang)}</option>
          ))}
        </select>
        <select
          className="v-input w-full"
          aria-label={t('fleetFuelYear')}
          value={e.year}
          disabled={disabled}
          onChange={(ev) => update(Number(ev.target.value), e.month, day)}
        >
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>
      {value && <span className="mt-1 block text-[11px] text-muted">{formatDisplayDate(value)}</span>}
    </div>
  );
}

/** Display a stored Gregorian date in the user's preferred calendar. */
export function FleetDateDisplay({ value, className = '' }: { value?: string | Date | null; className?: string }) {
  const calendar = useUIStore((s) => s.calendar);
  const lang = useLang();
  if (!value) return <span className={className}>—</span>;
  const text = calendar === 'ethiopian' ? formatEthiopianDate(value, lang) : formatDisplayDate(value);
  return <span className={className}>{text}</span>;
}

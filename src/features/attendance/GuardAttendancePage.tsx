import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CalendarDays, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, ClipboardList, Info, Lock, Printer, X } from 'lucide-react';
import api from '../../lib/api';
import { useCan } from '../../stores/authStore';
import { Badge, Button, Card, EmptyState, FormField, LoadingSpinner, Modal, Select, Tabs } from '../../components/ui';
import { InfoTooltip } from '../../components/ui/Tooltip';
import { todayYmd, toYmd } from '../../lib/dates';
import { fullName } from '../../lib/personName';
import { useLang, useT } from '../../i18n';
import { useUIStore } from '../../stores/uiStore';
import { DateInput, PeriodRangeHint, calendarDateText, calendarPeriodText } from '../../components/ui';
import { MonthlyHoursReportModal } from './MonthlyHoursReportModal';

interface SiteOption { _id: string; siteName: string; siteCode?: string }

/** The submitted payroll that pays this guard, so their hours are read-only. */
interface PayrollLock { siteId: string | null; siteName: string; status: string }

interface RosterRow {
  guard: { _id: string; employeeCode: string; firstName: string; middleName?: string; lastName: string; status: string };
  assignment: { _id: string; role: string; isPrimary: boolean; effectiveFrom: string; rate: number };
  attendable: boolean;
  payrollLock?: PayrollLock | null;
  record: { _id: string; hoursWorked: number; notes?: string } | null;
  otherSiteHours: number;
  otherSiteDetail: { siteName: string; hours: number }[];
}

interface DayRoster {
  site: { _id: string; siteName: string; siteCode?: string };
  date: string;
  config: { maxDailyHours: number; expectedDailyHours: number };
  futureDate: boolean;
  editable: boolean;
  rows: RosterRow[];
}

interface Draft {
  hours: string;
  touched: boolean;
}

interface MonthlyRow {
  guard: { _id: string; employeeCode: string; firstName: string; middleName?: string; lastName: string; status: string };
  primarySiteId: string | null;
  primarySiteName?: string;
  warnings?: string[];
  sites: { siteId: string; siteName: string; siteCode: string; isPrimary: boolean; totalHours: number; normalHours: number; sundayHours: number; source?: string; dayCount: number }[];
  totalHours: number;
}

interface MonthlyTotals {
  config: { maxDailyHours: number; expectedDailyHours: number };
  rows: MonthlyRow[];
  missingAttendance: { _id: string; employeeCode: string; firstName: string; middleName?: string; lastName: string }[];
  grandTotal: number;
}

interface Readiness {
  guardsWithAttendance: number;
  ready: boolean;
  issues: { guard: { employeeCode?: string; firstName?: string; middleName?: string; lastName?: string }; type: string; message: string }[];
}

/** One guard × site row of the monthly hours worksheet. */
interface MonthlySheetRow {
  assignment: { _id: string; role: string; isPrimary: boolean; effectiveFrom: string };
  guard: { _id: string; employeeCode: string; firstName: string; middleName?: string; lastName: string; status: string };
  site: { _id: string; siteName: string; siteCode: string };
  sheet: { _id: string; normalHours: number; sundayHours: number; otHours: number; notes: string } | null;
  daily: { totalHours: number; normalHours: number } | null;
  payrollLock?: PayrollLock | null;
  warnings: string[];
}

interface MonthlySheet {
  rows: MonthlySheetRow[];
  stats: {
    assignedRows: number;
    savedSheets: number;
    guardsWithDaily: number;
    totalNormal: number;
    totalSunday: number;
    totalOt: number;
  };
}

/** All of one guard's monthly-hour rows, grouped for the by-guard entry view. */
interface GuardGroup {
  guard: MonthlySheetRow['guard'];
  sites: MonthlySheetRow[];
  primary: MonthlySheetRow | null;
  savedRows: number;
  total: number;
  changed: boolean;
  hasError: boolean;
  hasWarnings: boolean;
}

const monthName = (m: number) =>
  ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m - 1];

/**
 * The four hour sections of the monthly sheet, in printed order.
 *
 * Normal hours are paid at the basic rate; Sunday and OT hours are both priced
 * at the site OT rate. `primaryOnly`
 * marks the sections a guard may NOT fill in at a site where they are not
 * primary — an extra-site worker only enters Sunday/OT hours there.
 */
const HOURS_SECTIONS = [
  { key: 'normalHours' as const, labelKey: 'attendanceColNormalHours' as const, inputCls: 'border-line focus:ring-primary-500', primaryOnly: true },
  { key: 'sundayHours' as const, labelKey: 'attendanceColSundayHours' as const, inputCls: 'border-info-line focus:ring-info/30', primaryOnly: false },
  { key: 'otHours' as const, labelKey: 'attendanceColOtHours' as const, inputCls: 'border-sky-300 focus:ring-sky-400/30', primaryOnly: false },
];

export default function GuardAttendancePage() {
  const may = useCan();
  const [guardSearch, setGuardSearch] = useState('');
  const [primaryFilter, setPrimaryFilter] = useState('');
  const [additionalFilter, setAdditionalFilter] = useState('');
  const [attendanceStatus, setAttendanceStatus] = useState('');
  const t = useT();
  const lang = useLang();
  const calendar = useUIStore((s) => s.calendar);
  const [tab, setTab] = useState<'daily' | 'monthly' | 'hours'>('daily');

  const canManage = may('guard-attendance.manage');
  const canVoid = may('guard-attendance.void');
  const canMonthly = may('guard-attendance.monthly');
  const canFuture = may('guard-attendance.future');

  const [sites, setSites] = useState<SiteOption[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // ── Daily entry state ─────────────────────────────────────────────
  const [siteId, setSiteId] = useState('');
  const [date, setDate] = useState(todayYmd());
  const [roster, setRoster] = useState<DayRoster | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const [voidTarget, setVoidTarget] = useState<{ recordId: string; guardName: string; hours: number } | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [voiding, setVoiding] = useState(false);

  // ── Monthly totals state ─────────────────────────────────────────
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [siteFilter, setSiteFilter] = useState('');
  const [totals, setTotals] = useState<MonthlyTotals | null>(null);
  const [readiness, setReadiness] = useState<Readiness | null>(null);
  const [monthlyLoading, setMonthlyLoading] = useState(false);

  // ── Monthly hours (new input mode) state ─────────────────────────
  const [sheet, setSheet] = useState<MonthlySheet | null>(null);
  const [sheetDrafts, setSheetDrafts] = useState<Record<string, { normalHours: string; sundayHours: string; otHours: string; notes: string; touched: boolean }>>({});
  const [sheetLoading, setSheetLoading] = useState(false);
  const [sheetSaving, setSheetSaving] = useState(false);
  const [sheetRowErrors, setSheetRowErrors] = useState<Record<string, string>>({});
  const [removalRows, setRemovalRows] = useState<MonthlySheetRow[]>([]);
  const [sheetOnly, setSheetOnly] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  // ── Monthly hours view: one guard across all of his sites ────────
  const [hoursView, setHoursView] = useState<'guard' | 'site'>('guard');
  const [guardQuery, setGuardQuery] = useState('');
  const [expandedGuards, setExpandedGuards] = useState<Record<string, boolean>>({});
  const [expandSeq, setExpandSeq] = useState<string[]>([]);

  // Guard-payroll lock for the viewed month (replaces the removed "periods" API).
  // `locked` = the whole month; otherwise only the guards of `lockedSites` are locked.
  const [periodLock, setPeriodLock] = useState<{ locked: boolean; lockedSites: { siteId: string; siteName: string; status: string }[] } | null>(null);

  const errMsg = (e: any, fallback: string) => e?.response?.data?.message || e?.message || fallback;
  const rowKey = (guardId: string, sId: string) => `${guardId}:${sId}`;

  // Payroll lock + month label for whichever period is on screen.
  useEffect(() => {
    const pk = tab === 'daily' ? date.slice(0, 7) : `${year}-${String(month).padStart(2, '0')}`;
    api.get('/guard-payroll/attendance-lock', { params: { periodKey: pk } })
      .then((res) => setPeriodLock({ locked: !!res.data.data?.locked, lockedSites: res.data.data?.lockedSites || [] }))
      .catch(() => setPeriodLock(null));
  }, [year, month, date, tab]);
  const periodLabel = calendarPeriodText(year, month, calendar, lang, monthName(month));
  const dayPeriodLabel = (dateStr: string) => `${monthName(Number(dateStr.slice(5, 7)))} ${dateStr.slice(0, 4)}`;

  // ── Loaders ──────────────────────────────────────────────────────
  useEffect(() => {
    api.get('/sites', { params: { limit: 1000, sort: 'siteName', dir: 'asc' } })
      .then((res) => {
        const list: SiteOption[] = res.data.data || [];
        setSites(list);
        if (list.length > 0 && !siteId) setSiteId(list[0]._id);
      })
      .catch((e) => setError(errMsg(e, t('attendanceFailedLoadMonthly'))));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadDay = useCallback(async () => {
    if (!siteId || !date) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(`/attendance/day?siteId=${siteId}&date=${date}`);
      const data: DayRoster = res.data.data;
      setRoster(data);
      const next: Record<string, Draft> = {};
      for (const row of data.rows) {
        next[row.guard._id] = {
          hours: row.record ? String(row.record.hoursWorked) : '',
          touched: false,
        };
      }
      setDrafts(next);
      setRowErrors({});
      setNotice(null);
    } catch (e) {
      setRoster(null);
      setError(errMsg(e, t('attendanceFailedLoadRoster')));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siteId, date]);

  useEffect(() => { loadDay(); }, [loadDay]);

  const loadMonthly = useCallback(async () => {
    setMonthlyLoading(true);
    try {
      const qs = `year=${year}&month=${month}${siteFilter ? `&siteId=${siteFilter}` : ''}`;
      const [tRes, rRes] = await Promise.all([
        api.get(`/attendance/monthly?${qs}`),
        api.get(`/attendance/payroll-readiness?year=${year}&month=${month}`),
      ]);
      setTotals(tRes.data.data);
      setReadiness(rRes.data.data);
    } catch (e: any) {
      setTotals(null);
      setReadiness(null);
      const msg = errMsg(e, t('attendanceFailedLoadMonthly'));
      if (msg.includes('Route not found') || e?.response?.status === 404) {
        setError(null);
      } else {
        setError(msg);
      }
    } finally {
      setMonthlyLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, month, siteFilter]);

  const loadSheet = useCallback(async () => {
    setSheetLoading(true);
    setError(null);
    try {
      // Always load every guard × site row: the By-guard view needs all of a
      // guard's sites, and the site filter is applied on screen instead.
      const res = await api.get(`/attendance/monthly-sheet?year=${year}&month=${month}`);
      const data: MonthlySheet = res.data.data;
      setSheet(data);
      const next: typeof sheetDrafts = {};
      for (const row of data.rows) {
        // Extra-site rows carry only OT-rate work: Sunday and OT hours. Normal
        // hours belong to the guard's primary site's sheet.
        const otOnly = !row.assignment.isPrimary;
        const saved = row.sheet;
        // Hours saved in the normal bucket at an extra site are paid at that
        // site's OT rate (payroll counts them as OT), so they show up as OT here.
        const otValue = (saved?.otHours || 0) + (otOnly ? saved?.normalHours || 0 : 0);

        next[rowKey(row.guard._id, row.site._id)] = {
          normalHours: saved && !otOnly ? String(saved.normalHours || '') : '',
          sundayHours: saved ? String(saved.sundayHours || '') : '',
          otHours: otValue ? String(otValue) : '',
          notes: saved?.notes || '',
          touched: false,
        };
      }
      setSheetDrafts(next);
      setSheetRowErrors({});
      setNotice(null);
    } catch (e: any) {
      const msg = errMsg(e, t('attendanceFailedLoadMonthly'));
      if (msg.includes('Route not found') || e?.response?.status === 404) {
        setSheet({
          rows: [],
          stats: {
            assignedRows: 0,
            savedSheets: 0,
            guardsWithDaily: 0,
            totalNormal: 0,
            totalSunday: 0,
            totalOt: 0,
          },
        });
        setError(null);
      } else {
        setSheet(null);
        setError(msg);
      }
    } finally {
      setSheetLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, month]);

  useEffect(() => { if (tab === 'monthly') loadMonthly(); }, [tab, loadMonthly]);
  useEffect(() => { if (tab === 'hours') loadSheet(); }, [tab, loadSheet]);

  // ── Daily entry handlers ─────────────────────────────────────────
  const setDraft = (guardId: string, patch: Partial<Draft>) => {
    setDrafts((prev) => ({ ...prev, [guardId]: { ...(prev[guardId] || { hours: '', touched: false }), ...patch, touched: true } }));
  };

  const validateDraft = (guardId: string, value: string, rosterData: DayRoster): string => {
    if (value === '') return '';
    const h = Number(value);
    const max = rosterData.config.maxDailyHours;
    if (!Number.isFinite(h)) return t('attendanceNotANumber');
    if (h <= 0) return t('attendanceMustBeAbove0');
    if (Math.round(h * 100) / 100 !== h) return t('attendanceMax2Decimals');
    if (h > max) return t('attendanceMaxPerDay', { max: String(max) });
    const row = rosterData.rows.find((r) => r.guard._id === guardId);
    if (row && Math.round((h + row.otherSiteHours) * 100) / 100 > max) {
      return t('attendanceAlsoOtherSite', { hours: String(row.otherSiteHours) });
    }
    return '';
  };

  const saveDay = async () => {
    if (!roster) return;
    const errors: Record<string, string> = {};
    const entries: { guardId: string; hoursWorked: number }[] = [];
    for (const row of roster.rows) {
      const draft = drafts[row.guard._id];
      if (!draft || draft.hours === '' || rowLocked(row)) continue;
      const msg = validateDraft(row.guard._id, draft.hours, roster);
      if (msg) { errors[row.guard._id] = msg; continue; }
      entries.push({ guardId: row.guard._id, hoursWorked: Number(draft.hours) });
    }
    setRowErrors(errors);
    if (Object.keys(errors).length > 0) {
      setError(t('attendanceFixRowsBeforeSave'));
      return;
    }
    if (entries.length === 0) { setError(t('attendanceEnterAtLeastOne')); return; }

    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.post('/attendance/day', { siteId, date, entries });
      const failed: { guardId: string; message: string }[] = res.data.data?.failed || [];
      const savedCount: number = (res.data.data?.saved || []).length;
      if (failed.length > 0) {
        const names = failed.map((f) => {
          const row = roster.rows.find((r) => r.guard._id === f.guardId);
          const name = row ? fullName(row.guard) : f.guardId;
          return `${name}: ${f.message}`;
        });
        setError(t('attendanceSavedWithRejected', { saved: String(savedCount), rejected: String(failed.length), detail: names.join(' | ') }));
      } else {
        setNotice(t('attendanceSavedDaily', { count: String(savedCount), date: calendarDateText(date, calendar, lang) }));
      }
      await loadDay();
    } catch (e) {
      setError(errMsg(e, t('attendanceFailedSave')));
    } finally {
      setSaving(false);
    }
  };

  const voidRecord = async () => {
    if (!voidTarget || !voidReason.trim()) return;
    setVoiding(true);
    setError(null);
    try {
      await api.post(`/attendance/${voidTarget.recordId}/void`, { reason: voidReason.trim() });
      setVoidTarget(null);
      setVoidReason('');
      setNotice(t('attendanceVoidedNotice'));
      await loadDay();
    } catch (e) {
      setError(errMsg(e, t('attendanceFailedVoid')));
    } finally {
      setVoiding(false);
    }
  };

  // ── Monthly hours handlers ───────────────────────────────────────
  const setSheetDraft = (key: string, patch: Partial<{ normalHours: string; sundayHours: string; otHours: string; notes: string }>) => {
    setSheetDrafts((prev) => ({
      ...prev,
      [key]: { ...(prev[key] || { normalHours: '', sundayHours: '', otHours: '', notes: '', touched: false }), ...patch, touched: true },
    }));
  };

  const validateSheetDraft = (value: string): string => {
    if (value === '') return '';
    const h = Number(value);
    if (!Number.isFinite(h)) return t('attendanceNotANumber');
    if (h < 0) return t('attendanceNegativeNotAllowed');
    if (Math.round(h * 100) / 100 !== h) return t('attendanceMax2Decimals');
    return '';
  };

  const sheetDirty = Object.values(sheetDrafts).some((d) => d.touched);

  /** Rows whose saved hours were emptied are removed, but only after a clear yes. */
  const saveMonthlySheet = async (removalConfirmed = false) => {
    if (!sheet) return;
    const errors: Record<string, string> = {};
    const emptied: MonthlySheetRow[] = [];
    const entries: { guardId: string; siteId: string; normalHours: number; sundayHours: number; otHours: number; notes?: string; remove?: boolean }[] = [];
    for (const row of sheet.rows) {
      const key = rowKey(row.guard._id, row.site._id);
      const draft = sheetDrafts[key];
      if (!draft || !draft.touched) continue;
      // A guard who is not primary at this site only works extra OT here, so the
      // normal input is locked and always saved as 0.
      const otOnly = !row.assignment.isPrimary;
      const rowErrs = HOURS_SECTIONS
        .filter((s) => !(s.primaryOnly && otOnly))
        .map((s) => ({ key: s.key, msg: validateSheetDraft(draft[s.key]) }))
        .filter((x) => x.msg);
      if (rowErrs.length > 0) { errors[key] = rowErrs[0].msg; continue; }
      const normal = otOnly || draft.normalHours === '' ? 0 : Number(draft.normalHours);
      const sunday = draft.sundayHours === '' ? 0 : Number(draft.sundayHours);
      const ot = draft.otHours === '' ? 0 : Number(draft.otHours);
      const existing = row.sheet;
      const unchanged =
        existing &&
        existing.normalHours === normal &&
        existing.sundayHours === sunday &&
        (existing.otHours || 0) === ot &&
        (draft.notes || '') === (existing.notes || '');
      if (unchanged) continue;
      if (normal + sunday + ot <= 0) {
        if (existing) {
          emptied.push(row);
          entries.push({ guardId: row.guard._id, siteId: row.site._id, normalHours: 0, sundayHours: 0, otHours: 0, remove: true });
        } else if (draft.notes.trim()) {
          errors[key] = t('attendanceEnterAtLeastOneSection');
        } // else typed by mistake and cleared again before saving: nothing to save
        continue;
      }
      entries.push({ guardId: row.guard._id, siteId: row.site._id, normalHours: normal, sundayHours: sunday, otHours: ot, notes: draft.notes || undefined });
    }
    setSheetRowErrors(errors);
    if (Object.keys(errors).length > 0) {
      setError(t('attendanceFixRowsBeforeSave'));
      return;
    }
    if (entries.length === 0) { setError(t('attendanceNoMonthlyChanges')); return; }
    if (emptied.length > 0 && !removalConfirmed) { setError(null); setRemovalRows(emptied); return; }

    setSheetSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.post('/attendance/monthly-sheet', { year, month, entries });
      const failed: { guardId: string; siteId?: string; message: string }[] = res.data.data?.failed || [];
      const savedCount: number = (res.data.data?.saved || []).length;
      const removedCount: number = (res.data.data?.removed || []).length;
      const done = [
        savedCount > 0 ? t('attendanceSavedMonthly', { count: String(savedCount), period: periodLabel }) : '',
        removedCount > 0 ? t('attendanceRemovedMonthly', { count: String(removedCount), period: periodLabel }) : '',
      ].filter(Boolean).join(' ');
      if (failed.length > 0) {
        const names = failed.map((f) => {
          const r = sheet.rows.find((x) => x.guard._id === f.guardId && x.site._id === f.siteId);
          const name = r ? fullName(r.guard) : f.guardId;
          return `${name}: ${f.message}`;
        });
        setError(t('attendanceSavedWithRejected', { saved: String(savedCount + removedCount), rejected: String(failed.length), detail: names.join(' | ') }));
      } else {
        setNotice(done);
      }
      const feedback = failed.length > 0 ? null : done;
      const saveError = failed.length > 0 ? t('attendanceSavedWithRejected', { saved: String(savedCount + removedCount), rejected: String(failed.length), detail: failed.map(f => f.message).join(' | ') }) : null;
      await loadSheet();
      setNotice(feedback);
      setError(saveError);
    } catch (e) {
      setError(errMsg(e, t('attendanceFailedSave')));
    } finally {
      setSheetSaving(false);
      setRemovalRows([]);
    }
  };

  const shiftMonth = (delta: number) => {
    const d = new Date(year, month - 1 + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth() + 1);
  };

  const dirty = roster
    ? roster.rows.some((row) => {
        const d = drafts[row.guard._id];
        if (!d || !d.touched) return false;
        const rec = row.record;
        if (d.hours === '') return false;
        return !rec || String(rec.hoursWorked) !== d.hours;
      })
    : false;

  const summary = useMemo(() => {
    if (!roster) return { present: 0, hours: 0, records: 0 };
    let present = 0, hours = 0, records = 0;
    for (const row of roster.rows) {
      const rec = row.record;
      const draft = drafts[row.guard._id];
      const h = draft && draft.hours !== '' ? Number(draft.hours) : rec ? rec.hoursWorked : 0;
      if (h > 0) { present += 1; records += 1; hours += h; }
    }
    return { present, hours: Math.round(hours * 100) / 100, records };
  }, [roster, drafts]);

  /** Hours follow the payroll that pays the guard, so the lock is per row and not per month. */
  const rowLocked = (row: { payrollLock?: PayrollLock | null }) =>
    row.payrollLock === undefined ? !!periodLock?.locked : !!row.payrollLock;
  const lockSummary = (rows: { payrollLock?: PayrollLock | null }[]) => {
    const lockedRows = rows.filter(rowLocked);
    const names = [...new Set(lockedRows.map((r) => r.payrollLock?.siteName).filter(Boolean))] as string[];
    return {
      count: lockedRows.length,
      total: rows.length,
      all: rows.length > 0 ? lockedRows.length === rows.length : !!periodLock?.locked,
      sites: names.slice(0, 3).join(', ') + (names.length > 3 ? ` +${names.length - 3}` : ''),
    };
  };
  const dayLock = lockSummary(roster?.rows ?? []);
  const locked = roster ? !roster.editable || dayLock.all : false;
  const sheetLock = lockSummary((sheet?.rows ?? []).filter((r) => !siteFilter || r.site._id === siteFilter));
  const sheetLocked = sheetLock.all;
  const totalsLocked = !!periodLock?.locked || (!!siteFilter && !!periodLock?.lockedSites.some((s) => s.siteId === siteFilter));
  const lockBadge = (all: boolean, some: boolean, open: 'info' | 'success' = 'info') => (
    <Badge variant={all ? 'danger' : some ? 'warning' : open}>{all ? 'LOCKED' : some ? 'PARTLY LOCKED' : 'OPEN'}</Badge>
  );
  const rowLockMark = (row: { payrollLock?: PayrollLock | null }) => rowLocked(row) && (
    <span
      className="inline-flex items-center gap-1 text-[10px] font-semibold text-danger"
      title={t('attendanceRowLockedHint', { site: row.payrollLock?.siteName || '—', status: row.payrollLock?.status || '' })}
    >
      <Lock size={11} /> {t('attendanceRowLocked')}
    </span>
  );

  const visibleSheetRows = useMemo(() => {
    if (!sheet) return [];
    return sheet.rows.filter((r) => (!siteFilter || r.site._id === siteFilter) && (!sheetOnly || r.sheet));
  }, [sheet, sheetOnly, siteFilter]);

  // Sheets saved among the rows on screen (a guard's other sites stay visible).
  const savedSheetsShown = useMemo(() => {
    if (!sheet) return 0;
    if (!siteFilter) return sheet.stats.savedSheets;
    return sheet.rows.filter((r) => r.site._id === siteFilter && r.sheet).length;
  }, [sheet, siteFilter]);

  const sheetNumber = (value: string) => (value === '' ? 0 : Number(value) || 0);

  /** One group per guard: every site he is assigned to in the month, primary first. */
  const guardGroups = useMemo<GuardGroup[]>(() => {
    if (!sheet) return [];
    const byGuard = new Map<string, MonthlySheetRow[]>();
    for (const row of sheet.rows) {
      const list = byGuard.get(row.guard._id) || [];
      list.push(row);
      byGuard.set(row.guard._id, list);
    }
    const groups: GuardGroup[] = [];
    for (const rows of byGuard.values()) {
      const sites = [...rows].sort((a, b) =>
        Number(b.assignment.isPrimary) - Number(a.assignment.isPrimary) ||
        a.site.siteName.localeCompare(b.site.siteName)
      );
      let total = 0;
      let changed = false;
      let hasError = false;
      for (const row of sites) {
        const key = rowKey(row.guard._id, row.site._id);
        const draft = sheetDrafts[key];
        if (draft) {
          total += sheetNumber(draft.normalHours) + sheetNumber(draft.sundayHours) + sheetNumber(draft.otHours);
          if (draft.touched) changed = true;
        } else if (row.sheet) {
          total += row.sheet.normalHours + row.sheet.sundayHours + (row.sheet.otHours || 0);
        }
        if (sheetRowErrors[key]) hasError = true;
      }
      groups.push({
        guard: sites[0].guard,
        sites,
        primary: sites.find((r) => r.assignment.isPrimary) || null,
        savedRows: sites.filter((r) => r.sheet).length,
        total: Math.round(total * 100) / 100,
        changed,
        hasError,
        hasWarnings: sites.some((r) => r.warnings.length > 0),
      });
    }
    return groups.sort((a, b) =>
      String(a.guard.employeeCode || '').localeCompare(String(b.guard.employeeCode || ''))
    );
  }, [sheet, sheetDrafts, sheetRowErrors]);

  const visibleGuardGroups = useMemo(() => {
    const q = guardQuery.trim().toLowerCase();
    return guardGroups.filter((g) => {
      if (q && !`${fullName(g.guard)} ${g.guard.employeeCode}`.toLowerCase().includes(q)) return false;
      if (siteFilter && !g.sites.some((r) => r.site._id === siteFilter)) return false;
      if (sheetOnly && g.savedRows === 0) return false;
      return true;
    });
  }, [guardGroups, guardQuery, siteFilter, sheetOnly]);

  const changedGuards = useMemo(() => guardGroups.filter((g) => g.changed).length, [guardGroups]);

  const groupTotal = useMemo(
    () => Math.round(visibleGuardGroups.reduce((sum, g) => sum + g.total, 0) * 100) / 100,
    [visibleGuardGroups]
  );

  const toggleGuard = (guardId: string) => {
    setExpandedGuards((prev) => {
      const next = { ...prev };
      if (next[guardId]) delete next[guardId];
      else next[guardId] = true;
      return next;
    });
    setExpandSeq((prev) => [...prev.filter((id) => id !== guardId), guardId]);
  };

  const previousGuardIdFor = (guardId: string) => {
    const i = expandSeq.indexOf(guardId);
    return i > 0 ? expandSeq[i - 1] : null;
  };

  /** Every worksheet row by `${guardId}:${siteId}`, for the copy-previous shortcut. */
  const sheetRowIndex = useMemo(() => {
    const index = new Map<string, MonthlySheetRow>();
    for (const row of sheet?.rows ?? []) index.set(rowKey(row.guard._id, row.site._id), row);
    return index;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheet]);

  /**
   * The row this one would copy from: the guard expanded just before, at the same site and
   * in the same role there. Like for like only — an extra-site row has no normal hours, so
   * copying it onto the other guard's primary site would wipe the hours he must report.
   */
  const copySourceFor = (group: GuardGroup, row: MonthlySheetRow) => {
    const sourceGuardId = previousGuardIdFor(group.guard._id);
    if (!sourceGuardId) return null;
    const source = sheetRowIndex.get(rowKey(sourceGuardId, row.site._id));
    if (!source || source.assignment.isPrimary !== row.assignment.isPrimary) return null;
    return source;
  };

  /** This guard's rows paired with the row each would copy from. */
  const copyablePairs = (group: GuardGroup) =>
    group.sites.flatMap((row) => {
      if (rowLocked(row)) return [];
      const source = copySourceFor(group, row);
      return source ? [{ row, source }] : [];
    });

  /** Copy the hours of the guard expanded just before this one — most guards share the same hours. */
  const copyPreviousGuard = (group: GuardGroup) => {
    const next = { ...sheetDrafts };
    let copied = 0;
    for (const { row, source } of copyablePairs(group)) {
      const sourceDraft = sheetDrafts[rowKey(source.guard._id, source.site._id)];
      if (!sourceDraft) continue;
      const targetKey = rowKey(row.guard._id, row.site._id);
      const target = sheetDrafts[targetKey] || { normalHours: '', sundayHours: '', otHours: '', notes: '', touched: false };
      // Hours only — a note written for the other guard does not belong to this one.
      next[targetKey] = {
        ...target,
        normalHours: sourceDraft.normalHours,
        sundayHours: sourceDraft.sundayHours,
        otHours: sourceDraft.otHours,
        touched: true,
      };
      copied += 1;
    }
    if (copied > 0) setSheetDrafts(next);
  };

  // Footer totals follow the columns as they are displayed: a guard's extra site is
  // OT-only, so hours saved there as normal before that rule are shown and counted
  // as OT (payroll already pays an extra site at its OT rate).
  const sheetTotals = useMemo(() => {
    const r2 = (v: number) => Math.round(v * 100) / 100;
    if (!sheet) return { normal: 0, sunday: 0, ot: 0, total: 0, sheets: 0 };
    let normal = 0;
    let sunday = 0;
    let ot = 0;
    let sheets = 0;
    for (const row of sheet.rows) {
      const s = row.sheet;
      if (!s) continue;
      sheets += 1;
      if (row.assignment.isPrimary) {
        normal += s.normalHours || 0;
        sunday += s.sundayHours || 0;
        ot += s.otHours || 0;
      } else {
        ot += (s.sundayHours || 0) + (s.otHours || 0) + (s.normalHours || 0);
      }
    }
    return { normal: r2(normal), sunday: r2(sunday), ot: r2(ot), total: r2(normal + sunday + ot), sheets };
  }, [sheet]);

  return (
    <div className="p-6 space-y-5">
      <div className="border-b border-line flex items-center justify-between" data-tour="att-tabs">
        <Tabs
          tabs={[
            { key: 'daily', label: t('attendanceTabDaily') },
            { key: 'hours', label: t('attendanceTabMonthlyHours') },
            { key: 'monthly', label: t('attendanceTabMonthlyTotals') },
          ]}
          active={tab}
          onChange={(k) => setTab(k as 'daily' | 'monthly' | 'hours')}
        />
        <div className="pr-2 pb-2">
          <InfoTooltip position="left" content={t('attendanceSubtitle')} />
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-danger-line bg-danger-subtle px-4 py-3 text-sm text-danger">
          <AlertTriangle size={16} className="mt-0.5 flex-shrink-0" />
          <span className="flex-1">{error}</span>
          <button onClick={() => setError(null)} className="text-danger opacity-60 hover:opacity-100"><X size={14} /></button>
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-2 rounded-lg border border-success-line bg-success-subtle px-4 py-3 text-sm text-success">
          <CheckCircle2 size={16} />
          <span className="flex-1">{notice}</span>
          <button onClick={() => setNotice(null)} className="text-success opacity-60 hover:opacity-100"><X size={14} /></button>
        </div>
      )}

      {/* ───────────────────────── DAILY ENTRY ───────────────────────── */}
      {tab === 'daily' && (
        <div className="space-y-4">
          <Card>
            <div className="flex flex-wrap items-end gap-4">
              <div className="min-w-[240px] flex-1">
                <Select label={t('attendanceSite')} value={siteId} onChange={(e) => setSiteId(e.target.value)} placeholder={t('attendanceSelectSite')}>
                  {sites.map((s) => (
                    <option key={s._id} value={s._id}>{s.siteName}{s.siteCode ? ` (${s.siteCode})` : ''}</option>
                  ))}
                </Select>
              </div>
              <div className="w-72">
                <DateInput
                  label={t('attendanceDate')}
                  value={date}
                  max={canFuture ? undefined : todayYmd()}
                  onChange={(v) => setDate(v)}
                />
              </div>
              <div className="flex gap-2">
                <Button variant="secondary" size="md" onClick={() => setDate(toYmd(new Date()))}>{t('attendanceToday')}</Button>
                <Button variant="secondary" size="md" onClick={() => setDate(toYmd(new Date(Date.now() - 86400000)))}>{t('attendanceYesterday')}</Button>
              </div>
              {roster && (
                <div className="ml-auto flex items-center gap-4 text-sm text-muted">
                  <span><b className="text-ink">{summary.present}</b> {t('attendanceGuards')}</span>
                  <span><b className="text-ink">{summary.hours}</b> {t('attendanceTotalHours')}</span>
                </div>
              )}
            </div>
            {roster && (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
                <Badge variant={locked ? 'danger' : dayLock.count > 0 ? 'warning' : 'success'}>
                  {t('attendancePayrollPeriodLabel', { period: dayPeriodLabel(roster.date), status: locked ? 'LOCKED' : dayLock.count > 0 ? 'PARTLY LOCKED' : 'OPEN' })}
                </Badge>
                <span>{t('attendanceDailyLimits', { expected: String(roster.config.expectedDailyHours), max: String(roster.config.maxDailyHours) })}</span>
                {roster.futureDate && <Badge variant="warning">{t('attendanceFutureDate')}</Badge>}
              </div>
            )}
          </Card>

          {locked && roster && (
            <div className="rounded-lg border border-danger-line bg-danger-subtle px-4 py-3 text-sm text-danger">
              {t('attendancePeriodLockedDaily', { period: dayPeriodLabel(roster.date) })}
            </div>
          )}
          {!locked && dayLock.count > 0 && roster && (
            <div className="rounded-lg border border-warning-line bg-warning-subtle px-4 py-3 text-sm text-ink">
              {t('attendanceSomeLocked', { count: String(dayLock.count), total: String(dayLock.total), period: dayPeriodLabel(roster.date), sites: dayLock.sites })}
            </div>
          )}

          {loading && <LoadingSpinner text={t('attendanceLoadingRoster')} />}

          {!loading && roster && roster.rows.length === 0 && (
            <Card>
              <EmptyState
                icon={<CalendarDays size={40} />}
                title={t('attendanceNoGuardsAssigned')}
                description={t('attendanceAssignGuardsHint')}
              />
            </Card>
          )}

          {!loading && roster && roster.rows.length > 0 && (
            <Card padding={false} className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line bg-subtle text-left text-xs font-semibold uppercase tracking-wide text-muted">
                    <th className="px-4 py-3">{t('attendanceGuard')}</th>
                    <th className="px-4 py-3">{t('attendanceRole')}</th>
                    <th className="px-4 py-3 text-right">{t('attendanceOtherSitesToday')}</th>
                    <th className="px-4 py-3 w-40">{t('attendanceHoursWorked')}</th>
                    <th className="px-4 py-3 text-right">{t('status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {roster.rows.map((row) => {
                    const draft = drafts[row.guard._id] || { hours: '', touched: false };
                    const rowErr = rowErrors[row.guard._id];
                    const h = draft.hours === '' ? null : Number(draft.hours);
                    const warn = h !== null && Number.isFinite(h) && h > roster.config.expectedDailyHours && !rowErr;
                    const changed = row.record ? String(row.record.hoursWorked) !== draft.hours : false;
                    const totalToday = (h && Number.isFinite(h) ? h : 0) + row.otherSiteHours;
                    return (
                      <tr key={row.guard._id} className={`transition-colors ${rowErr ? 'bg-danger-subtle/60' : changed ? 'bg-info-subtle/40' : 'hover:bg-subtle/60'}`}>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-ink">{fullName(row.guard)}</span>
                            <span className="text-xs text-subtext font-mono">{row.guard.employeeCode}</span>
                            {row.assignment.isPrimary && <Badge variant="info">{t('attendancePrimary')}</Badge>}
                            {rowLockMark(row)}
                          </div>
                          {!row.attendable && (
                            <span className="text-xs text-danger">{t('attendanceNotAttendable', { status: row.guard.status })}</span>
                          )}
                          {rowErr && <span className="text-xs text-danger">{rowErr}</span>}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${row.assignment.role === 'SUPERVISOR' ? 'bg-warning-subtle text-warning' : 'bg-subtle text-muted'}`}>
                            {row.assignment.role}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {row.otherSiteHours > 0 ? (
                            <span className={totalToday > roster.config.maxDailyHours ? 'text-danger font-semibold' : 'text-muted'}>
                              {row.otherSiteHours}h
                              <span className="block text-[10px] text-subtext">
                                {row.otherSiteDetail.map((d) => d.siteName).join(', ')}
                              </span>
                            </span>
                          ) : (
                            <span className="text-subtext opacity-50">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="relative">
                            <input
                              type="number"
                              min={0}
                              step="0.25"
                              disabled={locked || rowLocked(row) || !canManage || !row.attendable}
                              value={draft.hours}
                              onChange={(e) => setDraft(row.guard._id, { hours: e.target.value })}
                              placeholder="0"
                              className={`v-input disabled:opacity-50 ${
                                rowErr ? 'border-danger-line focus:ring-danger/30' : warn ? 'border-warning-line focus:ring-warning/30' : ''
                              }`}
                            />
                            {warn && (
                              <span className="absolute -top-5 right-0 text-[10px] font-medium text-warning">
                                {t('attendanceAboveExpected', { expected: String(roster.config.expectedDailyHours) })}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {row.record && (
                              <>
                                <Badge variant="success">
                                  {row.record.hoursWorked}h
                                </Badge>
                                {canVoid && !locked && !rowLocked(row) && (
                                  <button
                                    onClick={() => setVoidTarget({ recordId: row.record!._id, guardName: fullName(row.guard), hours: row.record!.hoursWorked })}
                                    className="text-xs text-danger hover:underline"
                                  >
                                    {t('attendanceVoid')}
                                  </button>
                                )}
                              </>
                            )}
                            {!row.record && <span className="text-xs text-subtext">{t('attendanceNoEntry')}</span>}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Card>
          )}

          {!loading && roster && roster.rows.length > 0 && canManage && (
            <div className="flex justify-end" data-tour="att-save-daily">
              <Button onClick={saveDay} disabled={saving || locked || !dirty}>
                {saving ? t('attendanceSaving') : t('attendanceSaveAttendance')}
              </Button>
            </div>
          )}
        </div>
      )}

      {/* ─────────────────────── MONTHLY HOURS (NEW) ─────────────────────── */}
      {tab === 'hours' && (
        <div className="space-y-4">
          <Card>
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => shiftMonth(-1)}><ChevronLeft size={16} /></Button>
                <div className="flex min-w-[150px] flex-col items-center">
                  <span className="text-center text-sm font-semibold text-ink">{monthName(month)} {year}</span>
                  <PeriodRangeHint year={year} month={month} />
                </div>
                <Button variant="secondary" size="sm" onClick={() => shiftMonth(1)}><ChevronRight size={16} /></Button>
              </div>
              <div className="w-56">
                <Select value={siteFilter} onChange={(e) => setSiteFilter(e.target.value)} placeholder={t('attendanceAllSites')}>
                  {sites.map((s) => (
                    <option key={s._id} value={s._id}>{s.siteName}</option>
                  ))}
                </Select>
              </div>
              <div className="flex rounded-lg border border-line p-0.5">
                <button
                  type="button"
                  onClick={() => setHoursView('guard')}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${hoursView === 'guard' ? 'bg-primary-600 text-white' : 'text-muted hover:text-ink'}`}
                >
                  {t('attendanceViewByGuard')}
                </button>
                <button
                  type="button"
                  onClick={() => setHoursView('site')}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${hoursView === 'site' ? 'bg-primary-600 text-white' : 'text-muted hover:text-ink'}`}
                >
                  {t('attendanceViewBySite')}
                </button>
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-sm text-muted">
                <input
                  type="checkbox"
                  checked={sheetOnly}
                  onChange={(e) => setSheetOnly(e.target.checked)}
                  className="h-4 w-4 rounded border-line text-primary-600 focus:ring-primary-500 bg-surface"
                />
                {t('attendanceOnlyWithSheets')}
              </label>
              {hoursView === 'guard' && (
                <>
                  <input
                    type="text"
                    value={guardQuery}
                    onChange={(e) => setGuardQuery(e.target.value)}
                    placeholder={t('attendanceSearchGuard')}
                    className="v-input max-w-xs"
                  />
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setExpandedGuards(Object.fromEntries(visibleGuardGroups.map((g) => [g.guard._id, true])))}
                  >
                    {t('attendanceExpandAll')}
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => setExpandedGuards({})}>
                    {t('attendanceCollapseAll')}
                  </Button>
                </>
              )}
              <Button variant="secondary" onClick={() => setReportOpen(true)}>
                <Printer size={15} /> {t('attendancePrintSheet')}
              </Button>
              {sheet && (
                <div className="ml-auto flex items-center gap-4 text-sm text-muted">
                  <span><b className="text-ink">{savedSheetsShown}</b> {t('attendanceSheetsSaved')}</span>
                  {lockBadge(sheetLocked, sheetLock.count > 0)}
                </div>
              )}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-info-line bg-info-subtle px-3 py-2 text-xs text-ink">
              <Info size={14} className="text-info flex-shrink-0" />
              <span className="text-muted">{t('attendanceMonthlyHoursHint')}</span>
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-primary-500" />{t('attendanceSectionNormal')}</span>
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-info" />{t('attendanceSectionSunday')}</span>
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-sky-500" />{t('attendanceSectionOt')}</span>
            </div>
          </Card>

          {sheetLocked && sheet && (
            <div className="rounded-lg border border-danger-line bg-danger-subtle px-4 py-3 text-sm text-danger">
              {t('attendancePeriodLockedMonthly', { period: periodLabel })}
            </div>
          )}
          {!sheetLocked && sheetLock.count > 0 && sheet && (
            <div className="rounded-lg border border-warning-line bg-warning-subtle px-4 py-3 text-sm text-ink">
              {t('attendanceSomeLocked', { count: String(sheetLock.count), total: String(sheetLock.total), period: periodLabel, sites: sheetLock.sites })}
            </div>
          )}

          {sheetLoading && <LoadingSpinner text={t('attendanceLoadingMonthlyHours')} />}

          {!sheetLoading && sheet && sheet.rows.length === 0 && (
            <Card>
              <EmptyState
                icon={<ClipboardList size={40} />}
                title={t('attendanceNoAssignedGuards')}
                description={t('attendanceAssignGuardsHint')}
              />
            </Card>
          )}

          {hoursView === 'site' && !sheetLoading && sheet && visibleSheetRows.length > 0 && (
            <Card padding={false} className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line bg-subtle text-left text-xs font-semibold uppercase tracking-wide text-muted">
                    <th className="px-4 py-3">{t('attendanceGuard')}</th>
                    <th className="px-4 py-3">{t('attendanceSite')}</th>
                    <th className="px-4 py-3 w-28 text-right bg-primary-500/5 text-primary-600" title={t('attendanceSectionNormal')}>{t('attendanceColNormalHours')}</th>
                    <th className="px-4 py-3 w-28 text-right bg-info/5 text-info" title={t('attendanceSectionSunday')}>{t('attendanceColSundayHours')}</th>
                    <th className="px-4 py-3 w-28 text-right bg-sky-500/5 text-sky-600" title={t('attendanceSectionOt')}>{t('attendanceColOtHours')}</th>
                    <th className="px-4 py-3 w-28 text-right">{t('attendanceColMonthlyTotal')}</th>
                    <th className="px-4 py-3 text-right">{t('attendanceColDailyRecords')}</th>
                    <th className="px-4 py-3">{t('attendanceNotes')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {visibleSheetRows.map((row) => {
                    const key = rowKey(row.guard._id, row.site._id);
                    const draft = sheetDrafts[key] || { normalHours: '', sundayHours: '', otHours: '', notes: '', touched: false };
                    const rowErr = sheetRowErrors[key];
                    const n = draft.normalHours === '' ? 0 : Number(draft.normalHours) || 0;
                    const s = draft.sundayHours === '' ? 0 : Number(draft.sundayHours) || 0;
                    const o = draft.otHours === '' ? 0 : Number(draft.otHours) || 0;
                    const total = Math.round((n + s + o) * 100) / 100;
                    const changed = !!draft.touched;
                    return (
                      <tr key={key} className={`transition-colors ${rowErr ? 'bg-danger-subtle/60' : changed ? 'bg-info-subtle/40' : 'hover:bg-subtle/60'}`}>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-ink">{fullName(row.guard)}</span>
                            <span className="text-xs text-subtext font-mono">{row.guard.employeeCode}</span>
                            {row.assignment.isPrimary && <Badge variant="info">{t('attendancePrimary')}</Badge>}
                            {rowLockMark(row)}
                          </div>
                          {rowErr && <span className="text-xs text-danger">{rowErr}</span>}
                        </td>
                        <td className="px-4 py-3">
                          <span className="text-ink">{row.site.siteName}</span>
                          {row.site.siteCode && <span className="ml-1.5 text-xs text-subtext font-mono">{row.site.siteCode}</span>}
                          {!row.assignment.isPrimary && (
                            <Badge variant="warning" >{t('attendanceOtOnly')}</Badge>
                          )}
                        </td>
                        {HOURS_SECTIONS.map((section) => {
                          const extraSiteLock = section.primaryOnly && !row.assignment.isPrimary;
                          return (
                            <td key={section.key} className="px-4 py-3">
                              <input
                                type="number"
                                min={0}
                                step="0.25"
                                disabled={rowLocked(row) || !canMonthly || extraSiteLock}
                                title={extraSiteLock ? t('attendanceOtOnlyHint') : undefined}
                                value={extraSiteLock ? '' : draft[section.key]}
                                onChange={(e) => setSheetDraft(key, { [section.key]: e.target.value })}
                                placeholder={extraSiteLock ? '—' : '0'}
                                className={`v-input text-right disabled:opacity-50 ${section.inputCls} ${rowErr ? 'border-danger-line' : ''}`}
                              />
                            </td>
                          );
                        })}
                        <td className="px-4 py-3 text-right font-semibold text-ink">{total || '—'}</td>
                        <td className="px-4 py-3 text-right">
                          {row.daily ? (
                            <span className={row.warnings.length > 0 ? 'font-semibold text-warning' : 'text-muted'}>
                              {row.daily.totalHours}h
                            </span>
                          ) : (
                            <span className="text-subtext opacity-50">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <input
                            type="text"
                            disabled={rowLocked(row) || !canMonthly}
                            value={draft.notes}
                            onChange={(e) => setSheetDraft(key, { notes: e.target.value })}
                            className="v-input text-xs disabled:opacity-50"
                          />
                        </td>
                      </tr>
                    );
                  })}
                  {visibleSheetRows.length === 0 && (
                    <tr>
                                              <td colSpan={8} className="px-4 py-10 text-center text-subtext">
                        {t('attendanceNoSheetsForPeriod', { period: periodLabel })}
                      </td>
                    </tr>
                  )}
                </tbody>
                {sheetTotals.sheets > 0 && (
                  <tfoot>
                    <tr className="border-t-2 border-line bg-subtle text-sm font-semibold text-ink">
                      <td className="px-4 py-3" colSpan={2}>{t('attendanceTotalsAllSheets')}</td>
                      <td className="px-4 py-3 text-right text-primary-600">{sheetTotals.normal}</td>
                      <td className="px-4 py-3 text-right text-info">{sheetTotals.sunday}</td>
                      <td className="px-4 py-3 text-right text-sky-600">{sheetTotals.ot}</td>
                      <td className="px-4 py-3 text-right">{sheetTotals.total}</td>
                      <td colSpan={2} />
                    </tr>
                  </tfoot>
                )}
              </table>
            </Card>
          )}

          {hoursView === 'guard' && !sheetLoading && sheet && guardGroups.length > 0 && (
            <Card padding={false} className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line bg-subtle text-left text-xs font-semibold uppercase tracking-wide text-muted">
                    <th className="w-8 px-2 py-3" />
                    <th className="px-4 py-3">{t('attendanceGuard')}</th>
                    <th className="px-4 py-3">{t('attendanceGuardSites')}</th>
                    <th className="w-28 px-4 py-3 text-right">{t('attendanceTotalHours')}</th>
                    <th className="w-36 px-4 py-3">{t('attendanceGroupStatus')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {visibleGuardGroups.map((group) => {
                    const open = !!expandedGuards[group.guard._id];
                    const hasPrevious = copyablePairs(group).length > 0;
                    return (
                      <Fragment key={group.guard._id}>
                        <tr
                          className={`cursor-pointer transition-colors ${group.hasError ? 'bg-danger-subtle/60' : group.changed ? 'bg-info-subtle/40' : 'hover:bg-subtle/60'}`}
                          onClick={() => toggleGuard(group.guard._id)}
                        >
                          <td className="px-2 py-3 text-subtext">{open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}</td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-ink">{fullName(group.guard)}</span>
                              <span className="font-mono text-xs text-subtext">{group.guard.employeeCode}</span>
                              {group.primary && <Badge variant="info">{t('attendancePrimary')}: {group.primary.site.siteName}</Badge>}
                              {group.hasWarnings && <AlertTriangle size={14} className="text-warning" />}
                              {rowLockMark(group.sites.find(rowLocked) || { payrollLock: null })}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-1.5">
                              {group.sites.map((row) => (
                                <span
                                  key={row.site._id}
                                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs text-ink ${row.assignment.isPrimary ? 'border-info-line bg-info-subtle' : 'border-line bg-surface'}`}
                                >
                                  {row.site.siteName}
                                  {!row.assignment.isPrimary && (
                                    <span className="text-[10px] font-semibold uppercase text-warning">{t('attendanceOtOnly')}</span>
                                  )}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right font-semibold tabular-nums text-ink">
                            {group.total > 0 ? group.total : '—'}
                          </td>
                          <td className="px-4 py-3">
                            {group.hasError ? (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-danger">
                                <AlertTriangle size={13} /> {t('attendanceStatusChanged')}
                              </span>
                            ) : group.changed ? (
                              <Badge variant="warning">{t('attendanceStatusChanged')}</Badge>
                            ) : group.savedRows === group.sites.length ? (
                              <Badge variant="success">{t('attendanceStatusSaved')}</Badge>
                            ) : group.savedRows > 0 ? (
                              <Badge variant="info">{t('attendanceStatusPartial')}</Badge>
                            ) : (
                              <Badge variant="default">{t('attendanceNotEntered')}</Badge>
                            )}
                          </td>
                        </tr>
                        {open && (
                          <tr>
                            <td colSpan={5} className="bg-subtle/40 px-4 py-3">
                              <div className="overflow-x-auto">
                                <table className="w-full text-xs">
                                  <thead>
                                    <tr className="text-left uppercase tracking-wide text-subtext">
                                      <th className="py-1.5 pr-3 font-semibold">{t('attendanceSite')}</th>
                                      <th className="w-24 px-2 py-1.5 text-right font-semibold text-primary-600">{t('attendanceColNormalHours')}</th>
                                      <th className="w-24 px-2 py-1.5 text-right font-semibold text-info">{t('attendanceColSundayHours')}</th>
                                      <th className="w-24 px-2 py-1.5 text-right font-semibold text-sky-600">{t('attendanceColOtHours')}</th>
                                      <th className="w-20 px-2 py-1.5 text-right font-semibold">{t('attendanceColMonthlyTotal')}</th>
                                      <th className="px-2 py-1.5 font-semibold">{t('attendanceNotes')}</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {group.sites.map((row) => {
                                      const key = rowKey(row.guard._id, row.site._id);
                                      const draft = sheetDrafts[key] || { normalHours: '', sundayHours: '', otHours: '', notes: '', touched: false };
                                      const rowErr = sheetRowErrors[key];
                                      const n = sheetNumber(draft.normalHours);
                                      const s = sheetNumber(draft.sundayHours);
                                      const o = sheetNumber(draft.otHours);
                                      const rowTotal = Math.round((n + s + o) * 100) / 100;
                                      const extraSiteLock = !row.assignment.isPrimary;
                                      return (
                                        <tr key={key} className={`border-t border-line/60 ${rowErr ? 'bg-danger-subtle/50' : ''}`}>
                                          <td className="py-1.5 pr-3">
                                            <span className="font-medium text-ink">{row.site.siteName}</span>
                                            {row.site.siteCode && <span className="ml-1.5 font-mono text-[10px] text-subtext">{row.site.siteCode}</span>}
                                            {extraSiteLock && <Badge variant="warning">{t('attendanceOtOnly')}</Badge>}
                                            {rowErr && <span className="block text-[10px] text-danger">{rowErr}</span>}
                                          </td>
                                          {HOURS_SECTIONS.map((section) => {
                                            const locked = section.primaryOnly && extraSiteLock;
                                            return (
                                              <td key={section.key} className="px-2 py-1.5">
                                                <input
                                                  type="number"
                                                  min={0}
                                                  step="0.25"
                                                  disabled={rowLocked(row) || !canMonthly || locked}
                                                  title={locked ? t('attendanceOtOnlyHint') : undefined}
                                                  value={locked ? '' : draft[section.key]}
                                                  onChange={(e) => setSheetDraft(key, { [section.key]: e.target.value })}
                                                  placeholder={locked ? '—' : '0'}
                                                  className={`v-input text-right text-sm disabled:opacity-50 ${section.inputCls} ${rowErr ? 'border-danger-line' : ''}`}
                                                />
                                              </td>
                                            );
                                          })}
                                          <td className="px-2 py-1.5 text-right font-semibold tabular-nums text-ink">{rowTotal > 0 ? rowTotal : '—'}</td>
                                          <td className="px-2 py-1.5">
                                            <input
                                              type="text"
                                              disabled={rowLocked(row) || !canMonthly}
                                              value={draft.notes}
                                              onChange={(e) => setSheetDraft(key, { notes: e.target.value })}
                                              className="v-input text-xs disabled:opacity-50"
                                            />
                                          </td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </div>
                              <div className="mt-2 flex justify-end">
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  disabled={!hasPrevious || !canMonthly}
                                  onClick={(e) => { e.stopPropagation(); copyPreviousGuard(group); }}
                                >
                                  {t('attendanceCopyPreviousGuard')}
                                </Button>
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                  {visibleGuardGroups.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-subtext">
                        {t('attendanceNoSheetsForPeriod', { period: periodLabel })}
                      </td>
                    </tr>
                  )}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-line bg-subtle text-sm font-semibold text-ink">
                    <td className="px-2 py-3" />
                    <td className="px-4 py-3" colSpan={2}>{t('attendanceReportTotals')}</td>
                    <td className="px-4 py-3 text-right">{groupTotal || '—'}</td>
                    <td className="px-4 py-3" />
                  </tr>
                </tfoot>
              </table>
            </Card>
          )}

          {!sheetLoading && sheet && sheet.rows.length > 0 && (
            <div className="flex items-center justify-end gap-3">
              {hoursView === 'guard' && changedGuards > 0 && (
                <span className="text-sm text-muted">
                  {t(changedGuards === 1 ? 'attendanceGuardChanged' : 'attendanceGuardsChanged', { count: String(changedGuards) })}
                </span>
              )}
              {canMonthly && <Button onClick={() => void saveMonthlySheet()} disabled={sheetSaving || !sheetDirty}>
                {sheetSaving ? t('attendanceSaving') : t('attendanceSaveMonthlyHours')}
              </Button>}
            </div>
          )}

          {!sheetLoading && sheet && sheet.rows.some((r) => r.warnings.length > 0) && (
            <Card>
              <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink">
                <AlertTriangle size={15} className="text-warning" />
                {t('attendanceDifferencesTitle')}
              </p>
              <ul className="space-y-1.5 text-sm text-muted">
                {sheet.rows.filter((r) => r.warnings.length > 0).flatMap((r) =>
                  r.warnings.map((w, i) => (
                    <li key={`${r.guard._id}-${r.site._id}-${i}`} className="flex items-start gap-2">
                      <AlertTriangle size={13} className="mt-1 flex-shrink-0 text-warning" />
                      <span>
                        <b className="text-ink">{r.guard.employeeCode} {fullName(r.guard)}</b> · {r.site.siteName}: {w}
                      </span>
                    </li>
                  ))
                )}
              </ul>
            </Card>
          )}
        </div>
      )}

      {/* ───────────────────────── MONTHLY TOTALS ───────────────────────── */}
      {tab === 'monthly' && (
        <div className="space-y-4">
          <Card>
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => shiftMonth(-1)}><ChevronLeft size={16} /></Button>
                <div className="flex min-w-[150px] flex-col items-center">
                  <span className="text-center text-sm font-semibold text-ink">{monthName(month)} {year}</span>
                  <PeriodRangeHint year={year} month={month} />
                </div>
                <Button variant="secondary" size="sm" onClick={() => shiftMonth(1)}><ChevronRight size={16} /></Button>
              </div>
              <div className="w-56">
                <Select value={siteFilter} onChange={(e) => setSiteFilter(e.target.value)} placeholder={t('attendanceAllSites')}>
                  {sites.map((s) => (
                    <option key={s._id} value={s._id}>{s.siteName}</option>
                  ))}
                </Select>
              </div>
              {totals && (
                <div className="ml-auto flex items-center gap-4 text-sm text-muted">
                  <span><b className="text-ink">{totals.rows.length}</b> {t('attendanceGuards')}</span>
                  <span><b className="text-ink">{totals.grandTotal}</b> {t('attendanceTotalHours')}</span>
                  {lockBadge(totalsLocked, !siteFilter && !!periodLock?.lockedSites.length)}
                </div>
              )}
              {readiness && (
                <Badge variant={readiness.ready ? 'success' : 'warning'}>
                  {readiness.ready ? t('attendancePayrollReady') : t('attendanceIssuesCount', { count: String(readiness.issues.length) })}
                </Badge>
              )}
            </div>
          </Card>

          {monthlyLoading && <LoadingSpinner text={t('attendanceLoadingMonthly')} />}

          {!monthlyLoading && totals && (
            <>
              <Card className="p-3 flex flex-wrap gap-3">
                <input aria-label="Search attendance guard" placeholder="Guard name or identifier" className="v-input max-w-xs" value={guardSearch} onChange={(e) => setGuardSearch(e.target.value)} />
                <select aria-label="Primary site filter" className="v-input max-w-xs" value={primaryFilter} onChange={(e) => setPrimaryFilter(e.target.value)}><option value="">All primary sites</option>{sites.map((s) => <option key={s._id} value={s._id}>{s.siteName}</option>)}</select>
                <select aria-label="Additional site filter" className="v-input max-w-xs" value={additionalFilter} onChange={(e) => setAdditionalFilter(e.target.value)}><option value="">All additional sites</option>{sites.map((s) => <option key={s._id} value={s._id}>{s.siteName}</option>)}</select>
                <select aria-label="Attendance status filter" className="v-input max-w-xs" value={attendanceStatus} onChange={(e) => setAttendanceStatus(e.target.value)}><option value="">All attendance statuses</option><option value="recorded">Recorded attendance</option><option value="missing">Missing attendance</option></select>
                <p className="w-full text-xs text-muted">Canonical payroll hours: each site’s monthly sheet overrides only that site’s daily records. Guard/site filters retain all relevant additional-site hours.</p>
              </Card>
              <Card padding={false} className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-line bg-subtle text-left text-xs font-semibold uppercase tracking-wide text-muted">
                      <th className="px-4 py-3">{t('attendanceGuard')}</th>
                      <th className="px-4 py-3">{t('attendanceSite')}</th>
                      <th className="px-4 py-3 text-right">Normal / OT hours</th>
                      <th className="px-4 py-3 text-right">{t('attendanceTotalHours')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {totals.rows.filter((row) => `${fullName(row.guard)} ${row.guard.employeeCode}`.toLowerCase().includes(guardSearch.toLowerCase()) &&
                      (!primaryFilter || row.primarySiteId === primaryFilter) &&
                      (!additionalFilter || row.sites.some((s) => !s.isPrimary && s.siteId === additionalFilter)) &&
                      (!attendanceStatus || (attendanceStatus === 'missing' ? row.totalHours === 0 : row.totalHours > 0))).map((row) =>
                      (row.sites.length ? row.sites : [{ siteId: 'missing', siteName: row.primarySiteName || 'Unresolved primary', siteCode: '', isPrimary: true, normalHours: 0, sundayHours: 0, totalHours: 0, dayCount: 0, source: 'NO ATTENDANCE' }]).map((s, idx) => (
                        <tr key={`${row.guard._id}-${s.siteId}`} className="hover:bg-subtle/60">
                          <td className="px-4 py-3 align-top">
                            {idx === 0 && (
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-ink">{fullName(row.guard)}</span>
                                <span className="text-xs text-subtext font-mono">{row.guard.employeeCode}</span>
                                <span className="text-xs text-muted">Primary: {row.primarySiteName || 'Unresolved'} · Overall {row.totalHours}h {row.warnings?.join(' ')}</span>
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <span className="text-ink">{s.siteName}</span>
                              {s.isPrimary && <Badge variant="info">{t('attendancePrimary')}</Badge>}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right text-muted tabular-nums">{s.normalHours} / {s.sundayHours}<small className="block">{s.source}</small></td>
                          <td className="px-4 py-3 text-right font-semibold text-ink">{s.totalHours}</td>
                        </tr>
                      ))
                    )}
                    {totals.rows.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-4 py-10 text-center text-subtext">
                          {t('attendanceNoAttendanceForPeriod', { period: periodLabel })}
                        </td>
                      </tr>
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-line bg-subtle text-sm font-semibold text-ink">
                      <td className="px-4 py-3" colSpan={4}>All loaded guards — filters above do not change this total</td>
                      <td className="px-4 py-3 text-right">{totals.grandTotal}</td>
                    </tr>
                  </tfoot>
                </table>
              </Card>

              {totals.missingAttendance.length > 0 && (
                <Card>
                  <div className="flex items-start gap-2 text-sm text-warning">
                    <AlertTriangle size={16} className="mt-0.5" />
                    <div>
                      <span className="font-semibold">{t('attendanceNoAttendanceThisPeriod')}</span>{' '}
                      {totals.missingAttendance.map((g) => `${g.employeeCode} ${fullName(g)}`).join(', ')}
                    </div>
                  </div>
                </Card>
              )}

              {readiness && readiness.issues.length > 0 && (
                <Card>
                  <p className="mb-2 text-sm font-semibold text-ink">{t('attendancePayrollReadiness')}</p>
                  <ul className="space-y-1 text-sm text-muted">
                    {readiness.issues.slice(0, 20).map((issue, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <AlertTriangle size={14} className="mt-1 flex-shrink-0 text-warning" />
                        <span>
                          {issue.guard.employeeCode ? `${issue.guard.employeeCode} ${fullName(issue.guard)}: ` : ''}
                          {issue.message}
                        </span>
                      </li>
                    ))}
                    {readiness.issues.length > 20 && (
                      <li className="text-xs text-subtext">{t('attendanceAndMore', { count: String(readiness.issues.length - 20) })}</li>
                    )}
                  </ul>
                </Card>
              )}
            </>
          )}
        </div>
      )}

      <MonthlyHoursReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        year={year}
        month={month}
        siteId={siteFilter || undefined}
        periodLabel={periodLabel}
      />

      <Modal open={removalRows.length > 0} onClose={() => { if (!sheetSaving) setRemovalRows([]); }} title={t('attendanceRemoveHoursTitle')}>
        <div className="space-y-4">
          <p className="text-sm text-muted">{t('attendanceRemoveHoursBody', { period: periodLabel })}</p>
          <ul className="max-h-64 space-y-2 overflow-y-auto text-sm text-ink">
            {removalRows.map((row) => (
              <li key={rowKey(row.guard._id, row.site._id)}>
                <b>{row.guard.employeeCode} {fullName(row.guard)}</b> · {row.site.siteName}
                <span className="block text-xs text-muted">
                  {HOURS_SECTIONS.filter((s) => row.sheet?.[s.key]).map((s) => `${t(s.labelKey)} ${row.sheet?.[s.key]}`).join(' · ')}
                </span>
                {row.daily && <span className="block text-xs text-warning-text">{t('attendanceRemoveHoursDaily', { hours: String(row.daily.totalHours) })}</span>}
              </li>
            ))}
          </ul>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" disabled={sheetSaving} onClick={() => setRemovalRows([])}>{t('cancel')}</Button>
            <Button variant="danger" disabled={sheetSaving} onClick={() => void saveMonthlySheet(true)}>
              {sheetSaving ? t('attendanceSaving') : t('attendanceRemoveHoursConfirm')}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal open={!!voidTarget} onClose={() => { setVoidTarget(null); setVoidReason(''); }} title={t('attendanceVoidEntryTitle')}>
        <div className="space-y-4">
          <p className="text-sm text-muted">
            {t('attendanceVoidEntryBody', {
              guard: voidTarget?.guardName || '',
              hours: String(voidTarget?.hours ?? ''),
              date: roster ? calendarDateText(roster.date, calendar, lang) : '',
            })}
          </p>
          <FormField
            label={t('attendanceReason')}
            value={voidReason}
            onChange={(e) => setVoidReason(e.target.value)}
            placeholder={t('attendanceVoidReasonPlaceholder')}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => { setVoidTarget(null); setVoidReason(''); }}>{t('cancel')}</Button>
            <Button variant="danger" onClick={voidRecord} disabled={voiding || !voidReason.trim()}>
              {voiding ? t('attendanceVoiding') : t('attendanceVoidEntry')}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

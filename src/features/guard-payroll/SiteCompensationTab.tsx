import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { History, Lock, Pencil, Plus, Save } from 'lucide-react';
import api from '../../lib/api';
import { Badge, Button, Card, DateInput, FormField, LoadingSpinner, Select, InfoTooltip, calendarDateText } from '../../components/ui';
import { can, useAuthStore } from '../../stores/authStore';
import { useUIStore } from '../../stores/uiStore';
import { useLang, useT } from '../../i18n';

/** Five rate tiers per site: the guard post splits by gender, then the three leader posts. */
type Role = 'GUARD_MALE' | 'GUARD_FEMALE' | 'SITE_LEADER' | 'SHIFT_LEADER' | 'SUPERVISOR';
const ROLES: Role[] = ['GUARD_MALE', 'GUARD_FEMALE', 'SITE_LEADER', 'SHIFT_LEADER', 'SUPERVISOR'];

/** FORMULA derives every price from the agreed amount; MANUAL uses the prices as typed. */
type RateMode = 'FORMULA' | 'MANUAL';
/** CALCULATED pays transport per normal hour; FIXED pays one monthly amount. */
type TransportMode = 'CALCULATED' | 'FIXED';

interface SiteOption { _id: string; siteName: string; siteCode?: string }

interface SiteFormula {
  transportMultiplier?: number | null;
  transportPercent?: number | null;
  standardMonthlyHours?: number | null;
  sundayStructuralHours?: number | null;
  basicHourlyDivisor?: number | null;
}

interface EnteredRates {
  basicHourlyRate?: number | null;
  otRate?: number | null;
}

interface CompensationRow {
  _id: string;
  siteId: SiteOption | string;
  /** Which post this agreed amount prices; legacy rows are the guard tier. */
  role?: Role;
  compensationAmount: number;
  /** How this post is priced. Rows written before rate modes existed are FORMULA. */
  rateMode?: RateMode;
  /** Prices the payroll officer typed — only read when rateMode is MANUAL. */
  rates?: EnteredRates | null;
  /** Transport: calculated per normal hour, or one fixed monthly amount. */
  transportMode?: TransportMode;
  transportFixedAmount?: number | null;
  effectiveFrom: string;
  effectiveTo?: string | null;
  isCurrent: boolean;
  notes?: string;
  /** Effective values for display; formulaOverrides contains only saved site settings. */
  formula?: SiteFormula;
  formulaOverrides?: SiteFormula | null;
  changeHistory?: { previousAmount: number; newAmount: number; reason?: string; changedAt: string }[];
  /** Months whose payroll already left the editable states — this row can no longer be corrected. */
  lockedPeriods?: string[];
}

interface EngineConfig {
  transportMultiplier: number;
  standardMonthlyHours: number;
  sundayStructuralHours: number;
  basicHourlyDivisor: number;
}

const DEFAULT_CONFIG: EngineConfig = {
  transportMultiplier: 0.25,
  standardMonthlyHours: 240,
  sundayStructuralHours: 32,
  basicHourlyDivisor: 208,
};

/** Text state for the two entered prices ('' = not supplied). */
interface RateInputs {
  basicHourlyRate: string;
  otRate: string;
}
const BLANK_RATES: RateInputs = { basicHourlyRate: '', otRate: '' };

/** Text state for the optional per-rate formula overrides ('' = use global). */
interface FormulaInputs {
  transportMultiplier: string;
  standardMonthlyHours: string;
  sundayStructuralHours: string;
  basicHourlyDivisor: string;
}
const BLANK_FORMULA: FormulaInputs = { transportMultiplier: '', standardMonthlyHours: '', sundayStructuralHours: '', basicHourlyDivisor: '' };


const fmtMoney = (n?: number | null) =>
  n === undefined || n === null || !Number.isFinite(n)
    ? '—'
    : n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const siteIdOf = (row: CompensationRow) => (typeof row.siteId === 'object' ? row.siteId?._id : row.siteId);
/** Stored role → tier. Old 'GUARD' rows price the male-guard post. */
const roleOf = (row: CompensationRow): Role => {
  const r = row.role as string | undefined;
  if (r && (ROLES as string[]).includes(r)) return r as Role;
  return 'GUARD_MALE';
};
const modeOf = (row: CompensationRow): RateMode => (row.rateMode === 'MANUAL' ? 'MANUAL' : 'FORMULA');
const transportOf = (row: CompensationRow): { mode: TransportMode; fixed: number | null } =>
  row.transportMode === 'FIXED'
    ? { mode: 'FIXED', fixed: row.transportFixedAmount ?? 0 }
    : { mode: 'CALCULATED', fixed: null };
const tierKey = (siteId: string, role: Role) => `${siteId}:${role}`;

/** Rates a row actually prices at, whether they were entered or derived. */
function ratesOf(row: CompensationRow, config: EngineConfig) {
  const d = {
    transportMultiplier: row.formula?.transportMultiplier ?? config.transportMultiplier,
    standardMonthlyHours: row.formula?.standardMonthlyHours ?? config.standardMonthlyHours,
    sundayStructuralHours: row.formula?.sundayStructuralHours ?? config.sundayStructuralHours,
    basicHourlyDivisor: row.formula?.basicHourlyDivisor ?? config.basicHourlyDivisor,
  };
  if (modeOf(row) === 'MANUAL' && row.rates) {
    const basicHourlyRate = row.rates.basicHourlyRate ?? 0;
    return {
      otRate: row.rates.otRate ?? row.compensationAmount / d.standardMonthlyHours,
      basicHourlyRate,
      transport: basicHourlyRate * d.transportMultiplier,
    };
  }
  const otRate = row.compensationAmount / d.standardMonthlyHours;
  const basic = row.compensationAmount - otRate * d.sundayStructuralHours;
  const basicHourlyRate = basic / d.basicHourlyDivisor;
  return { otRate, basicHourlyRate, transport: basicHourlyRate * d.transportMultiplier };
}

/**
 * SITE COMPENSATION — the payroll rate source of truth, effective-dated.
 *
 * Every site carries one row per POST: the normal guard rate and the site-leader
 * rate. Each row is priced one of two ways:
 *   FORMULA — the officer enters the agreed monthly compensation and the engine
 *             derives OT rate, Sunday structural, transport and basic hourly.
 *   MANUAL  — the officer enters the normal hour rate, the OT rate and the
 *             transport amount directly; payroll uses them exactly as typed and
 *             the monthly compensation is a calculated reference figure.
 *
 * Finance edits by recording a NEW amount for a tier: the previous current row
 * is retired the day before the new one starts and stays visible as history,
 * so past payroll records always trace back to the rate that was in force.
 */
export function SiteCompensationTab({ onError }: { onError: (msg: string | null) => void }) {
  const t = useT();
  const lang = useLang();
  const calendar = useUIStore((s) => s.calendar);
  const fmtDate = (d?: string | null) => calendarDateText(d, calendar, lang);
  const { user } = useAuthStore();
  const canEdit = can(user?.permissions, 'guard-payroll.site-rates');

  const [sites, setSites] = useState<SiteOption[]>([]);
  const [rows, setRows] = useState<CompensationRow[]>([]);
  const [config, setConfig] = useState<EngineConfig>(DEFAULT_CONFIG);
  const [loading, setLoading] = useState(true);
  const [siteFilter, setSiteFilter] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);

  // Update (edit) form — pre-filled from the current row of one (site, role) tier.
  const [editKey, setEditKey] = useState<string | null>(null);
  /** Row being corrected in place; null = the tier has no rate yet, so saving adds one. */
  const [editRowId, setEditRowId] = useState<string | null>(null);
  const [editLocked, setEditLocked] = useState<string[]>([]);
  const [editSite, setEditSite] = useState<string | null>(null);
  const [editRole, setEditRole] = useState<Role>('GUARD_MALE');
  const [editMode, setEditMode] = useState<RateMode>('FORMULA');
  const [editTransportMode, setEditTransportMode] = useState<TransportMode>('CALCULATED');
  const [editFixed, setEditFixed] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editRates, setEditRates] = useState<RateInputs>(BLANK_RATES);
  const [editFrom, setEditFrom] = useState('');
  const [editNotes, setEditNotes] = useState('');
  // Optional per-tier formula overrides ('' = use the global default).
  const [editFormula, setEditFormula] = useState<FormulaInputs>(BLANK_FORMULA);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [newSite, setNewSite] = useState('');
  const [newRole, setNewRole] = useState<Role>('GUARD_MALE');
  const [newMode, setNewMode] = useState<RateMode>('FORMULA');
  const [newTransportMode, setNewTransportMode] = useState<TransportMode>('CALCULATED');
  const [newFixed, setNewFixed] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [newRates, setNewRates] = useState<RateInputs>(BLANK_RATES);
  const [newFormula, setNewFormula] = useState<FormulaInputs>(BLANK_FORMULA);
  const [newFrom, setNewFrom] = useState('');
  const [notice, setNotice] = useState('');

  const roleLabel = (role: Role) => {
    switch (role) {
      case 'GUARD_FEMALE': return t('gpRoleGuardFemale');
      case 'SITE_LEADER': return t('gpRoleSiteLeader');
      case 'SHIFT_LEADER': return t('gpRoleShiftLeader');
      case 'SUPERVISOR': return t('gpRoleSupervisor');
      default: return t('gpRoleGuardMale');
    }
  };
  const errMsg = (e: any) => e?.response?.data?.message || e?.message || 'Request failed';

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [sitesRes, compRes, configRes] = await Promise.all([
        api.get('/sites', { params: { limit: 1000 } }),
        api.get('/guard-payroll/compensations'),
        api.get('/guard-payroll/config'),
      ]);
      setSites(sitesRes.data.data || []);
      setRows(compRes.data.data || []);
      const cfg = configRes.data.data;
      if (cfg) {
        setConfig({
          transportMultiplier: cfg.transportMultiplier ?? DEFAULT_CONFIG.transportMultiplier,
          standardMonthlyHours: cfg.standardMonthlyHours ?? DEFAULT_CONFIG.standardMonthlyHours,
          sundayStructuralHours: cfg.sundayStructuralHours ?? DEFAULT_CONFIG.sundayStructuralHours,
          basicHourlyDivisor: cfg.basicHourlyDivisor ?? DEFAULT_CONFIG.basicHourlyDivisor,
        });
      }
      onError(null);
    } catch (e) {
      onError(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, [onError]);

  useEffect(() => {
    load();
  }, [load]);

  /** Rows grouped per (site, role) tier. */
  const rowsByTier = useMemo(() => {
    const map = new Map<string, CompensationRow[]>();
    for (const row of rows) {
      const sid = siteIdOf(row);
      if (!sid) continue;
      const key = tierKey(sid, roleOf(row));
      map.set(key, [...(map.get(key) || []), row]);
    }
    return map;
  }, [rows]);

  const currentOf = (siteId: string, role: Role) =>
    (rowsByTier.get(tierKey(siteId, role)) || []).find((r) => r.isCurrent) || null;

  const historyFor = (siteId: string, role: Role) =>
    (rowsByTier.get(tierKey(siteId, role)) || [])
      .filter((r) => !r.isCurrent)
      .sort((a, b) => new Date(b.effectiveFrom).getTime() - new Date(a.effectiveFrom).getTime());

  const tiers = useMemo(() => {
    const visible = siteFilter ? sites.filter((s) => s._id === siteFilter) : sites;
    return visible.flatMap((site) => ROLES.map((role) => ({ site, role })));
  }, [sites, siteFilter]);

  const formulaPayload = (form: FormulaInputs) => {
    const f: SiteFormula = {};
    const asNumber = (v: string) => (v.trim() === '' ? undefined : Number(v));
    if (form.transportMultiplier.trim() !== '') f.transportMultiplier = asNumber(form.transportMultiplier);
    if (form.standardMonthlyHours.trim() !== '') f.standardMonthlyHours = asNumber(form.standardMonthlyHours);
    if (form.sundayStructuralHours.trim() !== '') f.sundayStructuralHours = asNumber(form.sundayStructuralHours);
    if (form.basicHourlyDivisor.trim() !== '') f.basicHourlyDivisor = asNumber(form.basicHourlyDivisor);
    return Object.keys(f).length ? f : undefined;
  };

  /** Formula numbers the form will save: typed value, else the global default. */
  const formulaNumbers = (form: FormulaInputs) => ({
    transportMultiplier: form.transportMultiplier.trim() !== '' ? Number(form.transportMultiplier) : config.transportMultiplier,
    standardMonthlyHours: form.standardMonthlyHours.trim() !== '' ? Number(form.standardMonthlyHours) : config.standardMonthlyHours,
    sundayStructuralHours: form.sundayStructuralHours.trim() !== '' ? Number(form.sundayStructuralHours) : config.sundayStructuralHours,
    basicHourlyDivisor: form.basicHourlyDivisor.trim() !== '' ? Number(form.basicHourlyDivisor) : config.basicHourlyDivisor,
  });

  /** Both prices must be supplied together — payroll never falls back silently. */
  const rateInputsValid = (r: RateInputs) =>
    Number(r.basicHourlyRate) > 0 && Number(r.otRate) > 0;

  const ratePayload = (r: RateInputs) => ({
    basicHourlyRate: Number(r.basicHourlyRate),
    otRate: Number(r.otRate),
  });

  /** Monthly value of the typed prices — shown for reference only, never sent. */
  const monthlyPreview = (r: RateInputs, transportMode: TransportMode, fixed: string, form: FormulaInputs) => {
    const basic = Number(r.basicHourlyRate);
    const ot = Number(r.otRate);
    if (!(basic > 0) || !(ot > 0)) return '—';
    const nums = formulaNumbers(form);
    const monthly = basic * nums.basicHourlyDivisor + ot * nums.sundayStructuralHours;
    const transportText = transportMode === 'FIXED'
      ? `${t('gpTransportFixed')}: ${fmtMoney(Number(fixed) || 0)}`
      : `transport ${fmtMoney(basic * nums.transportMultiplier)}/normal hour`;
    return `${fmtMoney(monthly)} + ${transportText}`;
  };

  /** Optional formula inputs shared by the add and edit forms (both rate modes). */
  const formulaFields = (value: FormulaInputs, onChange: (next: FormulaInputs) => void) => (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
      <FormField label={t('gpTransportPercent')}>
        <input className="v-input w-full" type="number" min="0" max="10" step="0.01" value={value.transportMultiplier} onChange={(e) => onChange({ ...value, transportMultiplier: e.target.value })} />
      </FormField>
      <FormField label="Standard monthly hours">
        <input className="v-input w-full" type="number" min="1" value={value.standardMonthlyHours} onChange={(e) => onChange({ ...value, standardMonthlyHours: e.target.value })} />
      </FormField>
      <FormField label="Sunday structural hours">
        <input className="v-input w-full" type="number" min="0" value={value.sundayStructuralHours} onChange={(e) => onChange({ ...value, sundayStructuralHours: e.target.value })} />
      </FormField>
      <FormField label="Basic hourly divisor">
        <input className="v-input w-full" type="number" min="1" value={value.basicHourlyDivisor} onChange={(e) => onChange({ ...value, basicHourlyDivisor: e.target.value })} />
      </FormField>
    </div>
  );

  /** Fill in the tiers that no site has yet: five rates for each active site. */
  const seedTiers = async () => {
    setSaving(true);
    setSeeding(true);
    setNotice('');
    try {
      const res = await api.post('/guard-payroll/compensations/seed-tiers');
      const data = res.data?.data || {};
      await load();
      setNotice(`Rate tiers ready: ${data.created?.length ?? 0} created, ${data.skipped?.length ?? 0} already set${data.missingTemplate?.length ? `, ${data.missingTemplate.length} site(s) have no guard rate yet` : ''}.`);
    } catch (e) { onError(errMsg(e)); }
    finally { setSaving(false); setSeeding(false); }
  };

  const addCompensation = async () => {
    setSaving(true);
    setNotice('');
    try {
      const body: Record<string, unknown> = {
        siteId: newSite,
        role: newRole,
        effectiveFrom: newFrom,
        notes: `Initial ${roleLabel(newRole)} ${newMode === 'MANUAL' ? 'rates' : 'compensation'}`,
        transportMode: newTransportMode,
      };
      if (newTransportMode === 'FIXED') body.transportFixedAmount = Number(newFixed);
      if (newMode === 'MANUAL') {
        body.rateMode = 'MANUAL';
        body.rates = ratePayload(newRates);
      } else {
        body.compensationAmount = Number(newAmount);
      }
      const formula = formulaPayload(newFormula);
      if (formula) body.formula = formula;
      await api.post('/guard-payroll/compensations', body);
      setNewSite(''); setNewAmount(''); setNewFrom(''); setNewRates(BLANK_RATES); setNewFormula(BLANK_FORMULA); setNewMode('FORMULA');
      setNewTransportMode('CALCULATED'); setNewFixed('');
      await load();
      setNotice('Site rate saved. Review attendance and recalculate any editable payroll to apply it.');
    } catch (e) { onError(errMsg(e)); }
    finally { setSaving(false); }
  };

  const startEdit = (siteId: string, role: Role, row: CompensationRow | null) => {
    setEditKey(tierKey(siteId, role));
    setEditRowId(row?._id ?? null);
    setEditLocked(row?.lockedPeriods || []);
    setEditSite(siteId);
    setEditRole(role);
    setEditMode(row ? modeOf(row) : 'FORMULA');
    const transport = row ? transportOf(row) : { mode: 'CALCULATED' as TransportMode, fixed: null };
    setEditTransportMode(transport.mode);
    setEditFixed(transport.fixed != null ? String(transport.fixed) : '');
    setEditAmount(row ? String(row.compensationAmount) : '');
    setEditRates(row?.rates
      ? {
          basicHourlyRate: row.rates.basicHourlyRate != null ? String(row.rates.basicHourlyRate) : '',
          otRate: row.rates.otRate != null ? String(row.rates.otRate) : '',
        }
      : BLANK_RATES);
    // Prefill the row's OWN date: saving an untouched form must be a no-op, not a new version.
    setEditFrom(row ? row.effectiveFrom.slice(0, 10) : new Date().toISOString().slice(0, 10));
    setEditNotes(row?.notes || '');
    const savedFormula = row?.formulaOverrides !== undefined ? row.formulaOverrides : row?.formula;
    setEditFormula({
      transportMultiplier: savedFormula?.transportMultiplier != null ? String(savedFormula.transportMultiplier) : '',
      standardMonthlyHours: savedFormula?.standardMonthlyHours != null ? String(savedFormula.standardMonthlyHours) : '',
      sundayStructuralHours: savedFormula?.sundayStructuralHours != null ? String(savedFormula.sundayStructuralHours) : '',
      basicHourlyDivisor: savedFormula?.basicHourlyDivisor != null ? String(savedFormula.basicHourlyDivisor) : '',
    });
    setExpanded(null);
  };

  const saveEdit = async () => {
    if (!editSite || !editFrom) return;
    if (editMode === 'FORMULA' ? !editAmount : !rateInputsValid(editRates)) return;
    if (editTransportMode === 'FIXED' && !(Number(editFixed) > 0)) return;
    if (editLocked.length) {
      onError(`${t('gpRateLockedTooltip')} (${editLocked.join(', ')})`);
      return;
    }
    const correctingRow = !!editRowId;
    setSaving(true);
    try {
      const body: Record<string, unknown> = {
        effectiveFrom: editFrom,
        notes: editNotes,
        reason: editNotes || `${roleLabel(editRole)} ${correctingRow ? 'correction' : 'setup'}`,
        transportMode: editTransportMode,
      };
      if (editTransportMode === 'FIXED') body.transportFixedAmount = Number(editFixed);
      if (editMode === 'MANUAL') {
        // Prices are the source; the formula overrides still set the site's
        // hour divisor (pension base) and transport factor.
        body.rateMode = 'MANUAL';
        body.rates = ratePayload(editRates);
        body.formula = formulaPayload(editFormula) ?? null;
      } else {
        body.rateMode = 'FORMULA';
        body.rates = null;
        body.compensationAmount = Number(editAmount);
        body.formula = formulaPayload(editFormula) ?? null;
      }
      if (editRowId) {
        // Correct the row the user already saved, in place — no new history version.
        await api.patch(`/guard-payroll/compensations/${editRowId}`, body);
      } else {
        await api.post('/guard-payroll/compensations', { siteId: editSite, role: editRole, ...body });
      }
      setEditKey(null);
      setEditRowId(null);
      setEditLocked([]);
      onError(null);
      await load();
      setNotice(correctingRow
        ? t('gpRateUpdatedNotice')
        : 'Site rate saved. Review attendance and recalculate any editable payroll to apply it.');
    } catch (e) {
      onError(errMsg(e));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    try {
      await api.delete(`/guard-payroll/compensations/${id}`);
      await load();
    } catch (e) {
      onError(errMsg(e));
    }
  };

  if (loading) return <LoadingSpinner />;

  const addableSites = sites.filter((s) => !currentOf(s._id, newRole));

  return (
    <div className="space-y-4">
      {notice && <p role="status" className="rounded-lg border border-success-line bg-success-subtle p-3 text-sm text-success-text">{notice}</p>}
      {canEdit && <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
          <h3 className="text-sm font-semibold text-ink">Add site rate</h3>
          <Button variant="secondary" onClick={seedTiers} disabled={saving || seeding} className="flex items-center gap-1.5">
            <Plus size={13} />
            {seeding ? 'Creating…' : t('gpSeedTiers')}
          </Button>
        </div>
        <p className="text-xs text-muted mb-3">Rates for ONE post (male guard, female guard, site leader, shift leader or supervisor), not client billing or contract wage. Use the first day of a payroll month; mid-month rate changes require segmented payroll. {t('gpSeedTiersHint')}</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <Select aria-label="Post priced by this rate" label="Post priced" value={newRole} onChange={(e) => { setNewRole(e.target.value as Role); setNewSite(''); }}>
            {ROLES.map((r) => <option key={r} value={r}>{roleLabel(r)}</option>)}
          </Select>
          <Select aria-label="Site to configure" label="Site to configure" value={newSite} onChange={(e) => setNewSite(e.target.value)}><option value="">Select a site</option>{addableSites.map(s => <option key={s._id} value={s._id}>{s.siteName}</option>)}</Select>
          <Select aria-label={t('gpRateMode')} label={t('gpRateMode')} value={newMode} onChange={(e) => setNewMode(e.target.value as RateMode)}>
            <option value="FORMULA">{t('gpRateModeFormula')}</option>
            <option value="MANUAL">{t('gpRateModeManual')}</option>
          </Select>
          {newMode === 'FORMULA' ? (
            <FormField label="Agreed compensation (ETB)"><input aria-label="Agreed compensation (ETB)" className="v-input" type="number" min="0.01" step="0.01" value={newAmount} onChange={e => setNewAmount(e.target.value)} /></FormField>
          ) : (
            <>
              <FormField label={t('gpRateNormalRate')}><input aria-label={t('gpRateNormalRate')} className="v-input" type="number" min="0.0001" step="0.0001" value={newRates.basicHourlyRate} onChange={e => setNewRates({ ...newRates, basicHourlyRate: e.target.value })} /></FormField>
              <FormField label={t('gpRateOtRate')}><input aria-label={t('gpRateOtRate')} className="v-input" type="number" min="0.0001" step="0.0001" value={newRates.otRate} onChange={e => setNewRates({ ...newRates, otRate: e.target.value })} /></FormField>
            </>
          )}
          <Select aria-label={t('gpTransportMode')} label={t('gpTransportMode')} value={newTransportMode} onChange={(e) => setNewTransportMode(e.target.value as TransportMode)}>
            <option value="CALCULATED">{t('gpTransportModeCalculated')}</option>
            <option value="FIXED">{t('gpTransportModeFixed')}</option>
          </Select>
          {newTransportMode === 'FIXED' && (
            <FormField label={t('gpTransportFixedAmount')}><input aria-label={t('gpTransportFixedAmount')} className="v-input" type="number" min="0.01" step="0.01" value={newFixed} onChange={e => setNewFixed(e.target.value)} /></FormField>
          )}
          <FormField label="Effective start date"><DateInput ariaLabel="Effective start date" value={newFrom} onChange={setNewFrom} /></FormField>
          <Button
            onClick={addCompensation}
            disabled={saving || !newSite || !newFrom || (newMode === 'FORMULA' ? !(Number(newAmount) > 0) : !rateInputsValid(newRates)) || (newTransportMode === 'FIXED' && !(Number(newFixed) > 0))}
          >
            {saving ? 'Saving…' : 'Save rate'}
          </Button>
        </div>
        <div className="mt-3">
          <p className="text-[11px] text-subtext mb-1">
            Optional formula for this rate only — leave a field empty to use the global default. Basic hourly divisor is this site's normal hours per month (for example 208 or 192). It sets the monthly basic salary (hourly rate × divisor) used for the pension base.
          </p>
          {formulaFields(newFormula, setNewFormula)}
        </div>
        {newMode === 'MANUAL' && (
          <div className="mt-3 rounded-lg border border-line bg-subtle p-3 text-xs text-muted space-y-1">
            <p>{t('gpRateModeHint')}</p>
            <p>{t('gpRateMonthlyValue')}: <b className="text-ink">{monthlyPreview(newRates, newTransportMode, newFixed, newFormula)}</b></p>
          </div>
        )}
      </Card>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 max-w-xs w-full">
          <Select label={t('gpSite')} value={siteFilter} onChange={(e) => setSiteFilter(e.target.value)}>
            <option value="">{t('gpAllSites')}</option>
            {sites.map((s) => (
              <option key={s._id} value={s._id}>{s.siteName}</option>
            ))}
          </Select>
          <div className="mt-6">
            <InfoTooltip content="Five rates per site: male guard, female guard, site leader, shift leader, supervisor. Formula: OT rate = compensation ÷ 240 · Sunday structural = OT × 32 · basic salary = compensation − Sunday structural · basic hourly = basic ÷ 208 · transport per normal hour = basic hourly × 0.25. Payroll uses the assignment post, and the guard's gender for the guard post." />
          </div>
        </div>
        {!canEdit && (
          <p className="flex items-center gap-1.5 text-xs text-subtext">
            <Lock size={13} />
            {t('gpReadOnlyNotice')}
          </p>
        )}
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-subtext">
              <th className="px-4 py-3">{t('gpSite')}</th>
              <th className="px-4 py-3">{t('gpRole')}</th>
              <th className="px-4 py-3 text-right">{t('gpCompensation')}</th>
              <th className="px-4 py-3 text-right">{t('gpRateNormalShort')}</th>
              <th className="px-4 py-3 text-right">{t('gpOtRate')}</th>
              <th className="px-4 py-3 text-right">{t('gpTransportPerHour')}</th>
              <th className="px-4 py-3">{t('gpEffectiveFrom')}</th>
              <th className="px-4 py-3 text-center">{t('gpHistory')}</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {tiers.map(({ site, role }) => {
              const key = tierKey(site._id, role);
              const row = currentOf(site._id, role);
              const history = historyFor(site._id, role);
              const rates = row ? ratesOf(row, config) : null;
              return (
                <Fragment key={key}>
                  <tr className={`border-b border-line hover:bg-subtle/50 ${role !== 'GUARD_MALE' && role !== 'GUARD_FEMALE' ? 'bg-warning-subtle/20' : ''}`}>
                    <td className="px-4 py-3 font-medium text-ink">
                      {site.siteName}
                      {site.siteCode ? <span className="text-xs text-subtext ml-1.5">({site.siteCode})</span> : null}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={role !== 'GUARD_MALE' && role !== 'GUARD_FEMALE' ? 'warning' : 'default'}>{roleLabel(role)}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">
                      {row ? row.compensationAmount.toLocaleString() : <span className="text-danger-text text-xs">{t('gpNoRate')}</span>}
                      {row && modeOf(row) === 'MANUAL' && (
                        <span className="ml-2 inline-block align-middle">
                          <Badge variant="info">{t('gpRateEnteredBadge')}</Badge>
                        </span>
                      )}
                      {row && transportOf(row).mode === 'FIXED' && (
                        <span className="ml-2 inline-block align-middle">
                          <Badge variant="warning">{t('gpTransportModeFixed')}</Badge>
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right text-muted">{row && rates ? fmtMoney(rates.basicHourlyRate) : '—'}</td>
                    <td className="px-4 py-3 text-right text-muted">{row && rates ? fmtMoney(rates.otRate) : '—'}</td>
                    <td className="px-4 py-3 text-right text-muted">
                      {row && rates
                        ? (transportOf(row).mode === 'FIXED'
                          ? `${fmtMoney(transportOf(row).fixed)} ${t('gpTransportFixedShort')}`
                          : `${fmtMoney(rates.transport)}/h`)
                        : '—'}
                    </td>
                    <td className="px-4 py-3 text-muted">{row ? fmtDate(row.effectiveFrom) : '—'}</td>
                    <td className="px-4 py-3 text-center">
                      {history.length > 0 ? (
                        <Badge variant="info">{history.length}</Badge>
                      ) : (
                        <span className="text-subtext">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-1.5">
                        <Button
                          variant="secondary"
                          onClick={() => setExpanded(expanded === key ? null : key)}
                          className="flex items-center gap-1"
                        >
                          <History size={13} />
                          {t('gpHistory')}
                        </Button>
                        {canEdit && (
                          row?.lockedPeriods?.length ? (
                            <Button
                              variant="secondary"
                              disabled
                              title={`${t('gpRateLockedTooltip')} (${row.lockedPeriods.join(', ')})`}
                              className="flex items-center gap-1"
                            >
                              <Lock size={13} />
                              {t('edit')}
                            </Button>
                          ) : (
                            <Button onClick={() => startEdit(site._id, role, row)} className="flex items-center gap-1">
                              {row ? <Pencil size={13} /> : <Plus size={13} />}
                              {row ? t('edit') : t('gpAddCompensation')}
                            </Button>
                          )
                        )}
                      </div>
                    </td>
                  </tr>

                  {/* Inline edit form — recording a new version for THIS tier; the old row becomes history. */}
                  {canEdit && editKey === key && (
                    <tr className="bg-primary-500/5 border-b border-line">
                      <td colSpan={9} className="px-4 py-3">
                        <p className="text-xs font-medium text-ink mb-2">
                          {t('gpUpdateCompensationTitle')} — {site.siteName} · {roleLabel(role)}
                          {editRowId && <span className="ml-2 font-normal text-subtext">{fmtDate(editFrom)}</span>}
                        </p>
                        {editLocked.length > 0 && (
                          <p className="mb-2 rounded-md bg-subtle px-2 py-1 text-[11px] text-danger-text">
                            {t('gpRateLockedTooltip')} ({editLocked.join(', ')})
                          </p>
                        )}
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                          <Select label={t('gpRateMode')} value={editMode} onChange={(e) => setEditMode(e.target.value as RateMode)}>
                            <option value="FORMULA">{t('gpRateModeFormula')}</option>
                            <option value="MANUAL">{t('gpRateModeManual')}</option>
                          </Select>
                          <Select label={t('gpTransportMode')} value={editTransportMode} onChange={(e) => setEditTransportMode(e.target.value as TransportMode)}>
                            <option value="CALCULATED">{t('gpTransportModeCalculated')}</option>
                            <option value="FIXED">{t('gpTransportModeFixed')}</option>
                          </Select>
                          {editTransportMode === 'FIXED' && (
                            <FormField label={t('gpTransportFixedAmount')}>
                              <input className="v-input w-full" type="number" min="0.01" step="0.01" value={editFixed} onChange={(e) => setEditFixed(e.target.value)} />
                            </FormField>
                          )}
                          {editMode === 'FORMULA' ? (
                            <FormField label={t('gpCompensation')}>
                              <input className="v-input w-full" type="number" min="0" step="0.01" value={editAmount} onChange={(e) => setEditAmount(e.target.value)} />
                            </FormField>
                          ) : (
                            <>
                              <FormField label={t('gpRateNormalRate')}>
                                <input className="v-input w-full" type="number" min="0.0001" step="0.0001" value={editRates.basicHourlyRate} onChange={(e) => setEditRates({ ...editRates, basicHourlyRate: e.target.value })} />
                              </FormField>
                              <FormField label={t('gpRateOtRate')}>
                                <input className="v-input w-full" type="number" min="0.0001" step="0.0001" value={editRates.otRate} onChange={(e) => setEditRates({ ...editRates, otRate: e.target.value })} />
                              </FormField>
                            </>
                          )}
                          <FormField label={t('gpEffectiveFrom')}>
                            <DateInput value={editFrom} onChange={setEditFrom} />
                          </FormField>
                          <FormField label={t('gpLabel')}>
                            <input className="v-input w-full" value={editNotes} onChange={(e) => setEditNotes(e.target.value)} />
                          </FormField>
                          <div className="flex gap-2 justify-end">
                            <Button variant="secondary" onClick={() => setEditKey(null)}>{t('cancel')}</Button>
                            <Button
                              onClick={saveEdit}
                              disabled={saving || (editMode === 'FORMULA' ? !editAmount : !rateInputsValid(editRates)) || (editTransportMode === 'FIXED' && !(Number(editFixed) > 0)) || editLocked.length > 0}
                            >
                              <Save size={13} />
                              {t('save')}
                            </Button>
                          </div>
                        </div>
                        {editMode === 'MANUAL' && (
                          <div className="mt-3 rounded-lg border border-line bg-subtle p-3 text-xs text-muted space-y-1">
                            <p>{t('gpRateModeHint')}</p>
                            <p>{t('gpRateMonthlyValue')}: <b className="text-ink">{monthlyPreview(editRates, editTransportMode, editFixed, editFormula)}</b></p>
                          </div>
                        )}
                        <div className="mt-2">
                          <p className="text-[11px] text-subtext mb-1">
                            Optional formula for this rate only — leave a field empty to use the global default. Basic hourly divisor is this site's normal hours per month (for example 208 or 192). It sets the monthly basic salary (hourly rate × divisor) used for the pension base.
                          </p>
                          {formulaFields(editFormula, setEditFormula)}
                        </div>
                        <p className="mt-2 text-[11px] text-subtext">{t('gpUpdateCompensationHint')}</p>
                      </td>
                    </tr>
                  )}

                  {/* History panel — retired versions of this tier */}
                  {expanded === key && (
                    <tr className="bg-subtle/40">
                      <td colSpan={9} className="px-6 py-3">
                        <p className="text-xs font-semibold uppercase tracking-wide text-subtext mb-2">{t('gpHistory')} — {roleLabel(role)}</p>
                        {history.length === 0 ? (
                          <p className="text-xs text-muted">{t('noData')}</p>
                        ) : (
                          <ul className="space-y-1.5 text-xs">
                            {history.map((h) => {
                              const hRates = ratesOf(h, config);
                              return (
                                <li key={h._id} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-muted">
                                  <span className="font-medium text-ink">{h.compensationAmount.toLocaleString()}</span>
                                  <span>
                                    Normal {fmtMoney(hRates.basicHourlyRate)} · OT {fmtMoney(hRates.otRate)} · Transport{' '}
                                    {transportOf(h).mode === 'FIXED'
                                      ? `${fmtMoney(transportOf(h).fixed)} ${t('gpTransportFixedShort')}`
                                      : `${fmtMoney(hRates.transport)}/h`}
                                  </span>
                                  {modeOf(h) === 'MANUAL' && <Badge variant="info">{t('gpRateEnteredBadge')}</Badge>}
                                  <span>
                                    {fmtDate(h.effectiveFrom)} → {fmtDate(h.effectiveTo)}
                                  </span>
                                  {h.notes && <span className="italic">“{h.notes}”</span>}
                                  {canEdit && (
                                    h.lockedPeriods?.length ? (
                                      <span
                                        className="flex items-center gap-1 text-subtext"
                                        title={`${t('gpRateLockedTooltip')} (${h.lockedPeriods.join(', ')})`}
                                      >
                                        <Lock size={11} />
                                        {t('edit')}
                                      </span>
                                    ) : (
                                      <button
                                        onClick={() => startEdit(site._id, role, h)}
                                        className="text-primary-500 hover:underline"
                                      >
                                        {t('edit')}
                                      </button>
                                    )
                                  )}
                                  {!h.isCurrent && (
                                    <button
                                      onClick={() => remove(h._id)}
                                      className="text-danger-text hover:underline"
                                      title={t('delete')}
                                    >
                                      {t('delete')}
                                    </button>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
            {tiers.length === 0 && (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center text-muted">
                  <Plus size={16} className="inline mr-2" />
                  No sites to configure yet. Create a site before recording compensation.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

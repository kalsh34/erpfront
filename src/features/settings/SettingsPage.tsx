import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import api from '../../lib/api';
import { useCan } from '../../stores/authStore';
import { useUIStore } from '../../stores/uiStore';
import { Select, InfoTooltip } from '../../components/ui';
import { downloadCsv } from '../payroll-shared/export';
import { useLang, useT, type DictKey, type TParams } from '../../i18n';
import { calendarDateText } from '../../components/ui/CalendarDate';
import { AccountManagement } from './access/AccountManagement';
import { ROLE_LABEL_KEY } from './access/model';

type T = (key: DictKey, params?: TParams) => string;

/** Each tab opens with its own right; an account sees only the tabs it was given. */
const TAB_ITEMS: { key: string; labelKey: DictKey; needs: string }[] = [
  { key: 'accounts', labelKey: 'settingsTabUsers', needs: 'user.read' },
  { key: 'who', labelKey: 'settingsTabWho', needs: 'user.read' },
  { key: 'audit', labelKey: 'settingsTabAudit', needs: 'audit.read' },
  { key: 'system', labelKey: 'settingsTabSystem', needs: 'settings.read' },
  { key: 'integrations', labelKey: 'settingsTabIntegrations', needs: 'settings.read' },
];

function roleLabel(role: string, t: T): string {
  const key = ROLE_LABEL_KEY[role];
  return key ? t(key) : role;
}

export function SettingsPage() {
  const t = useT();
  const may = useCan();
  const tabs = TAB_ITEMS.filter((tab) => may(tab.needs));
  const [chosen, setChosen] = useState('');
  const activeTab = tabs.some((tab) => tab.key === chosen) ? chosen : tabs[0]?.key;
  // One account open on its own page: the tabs step aside until it is saved or closed.
  const [accountOpen, setAccountOpen] = useState(false);
  const onPage = useCallback((open: boolean) => setAccountOpen(open), []);

  return (
    <div className="p-4 sm:p-6 space-y-6">
      {!accountOpen && (
        <div className="flex flex-wrap items-center gap-1 border-b border-line pb-2">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setChosen(tab.key)}
              aria-current={activeTab === tab.key ? 'page' : undefined}
              className={`px-5 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-2.5 whitespace-nowrap ${
                activeTab === tab.key
                  ? 'border-primary-600 text-primary-600 dark:text-primary-400 bg-primary-500/5'
                  : 'border-transparent text-muted hover:text-ink hover:border-line'
              }`}
            >
              {t(tab.labelKey)}
            </button>
          ))}
        </div>
      )}

      {(activeTab === 'accounts' || activeTab === 'who') && <AccountManagement key={activeTab} view={activeTab} onPage={onPage} />}
      {activeTab === 'audit' && <AuditLogTab />}
      {activeTab === 'system' && <SystemSettingsTab />}
      {activeTab === 'integrations' && <IntegrationsTab />}
    </div>
  );
}

interface AuditRow {
  _id: string;
  userId?: { firstName?: string; lastName?: string; email?: string; role?: string };
  action: string;
  entity: string;
  entityId?: string;
  reason?: string;
  ipAddress?: string;
  userAgent?: string;
  oldValues?: Record<string, unknown>;
  newValues?: Record<string, unknown>;
  createdAt: string;
}

function fmtDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
}

function AuditLogTab() {
  const t = useT();
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [entity, setEntity] = useState('');
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    const params: Record<string, string | number> = { page, limit: 100 };
    if (entity) params.entity = entity;
    api
      .get('/audit-logs', { params })
      .then((res) => {
        setRows(res.data.data || []);
        setTotal(res.data.pagination?.total ?? 0);
        setTotalPages(Math.max(res.data.pagination?.totalPages ?? 1, 1));
      })
      .catch(() => setError(t('auditLoadError')))
      .finally(() => setLoading(false));
  }, [page, entity, t]);

  const entities = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((r) => set.add(r.entity));
    return [...set].sort();
  }, [rows]);

  const filtered = useMemo(() => {
    if (!search.trim()) return rows;
    const q = search.toLowerCase();
    return rows.filter(
      (r) =>
        r.action.toLowerCase().includes(q) ||
        r.entity.toLowerCase().includes(q) ||
        (r.reason || '').toLowerCase().includes(q) ||
        `${r.userId?.firstName || ''} ${r.userId?.lastName || ''}`.toLowerCase().includes(q),
    );
  }, [rows, search]);

  const exportCsv = () => {
    const header = ['Datetime', 'User', 'Role', 'Action', 'Entity', 'Reason', 'IP'];
    const body = filtered.map((r) => [
      fmtDateTime(r.createdAt),
      `${r.userId?.firstName || ''} ${r.userId?.lastName || ''}`.trim(),
      r.userId?.role || '',
      r.action,
      r.entity,
      r.reason || '',
      r.ipAddress || '',
    ]);
    downloadCsv(`audit-log-page${page}.csv`, [header, ...body]);
  };

  return (
    <div className="space-y-4">
      {/* stat + filter bar */}
      <div className="bg-surface rounded-xl border border-line px-5 py-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-ink">{t('auditRecordsTotal', { count: total })}</p>
          <p className="text-xs text-subtext mt-0.5">{t('auditRecordsHint')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="block text-[10px] font-bold text-subtext uppercase tracking-wider mb-1">{t('auditFilterEntity')}</label>
            <Select value={entity} onChange={(e) => { setPage(1); setEntity(e.target.value); }} className="w-44 !h-9 text-sm">
              <option value="">{t('auditAllEntities')}</option>
              {entities.map((ent) => <option key={ent} value={ent}>{ent}</option>)}
            </Select>
          </div>
          <div className="relative">
            <label className="block text-[10px] font-bold text-subtext uppercase tracking-wider mb-1">{t('auditFilterSearch')}</label>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('auditSearchPlaceholder')}
              className="v-input w-52 !h-9 text-sm"
            />
          </div>
          <button
            onClick={exportCsv}
            className="h-9 px-4 flex items-center gap-2 rounded-lg border border-line text-sm font-medium text-ink hover:bg-subtle transition-colors"
          >
            {t('auditExportCsv')}
          </button>
        </div>
      </div>

      {error && <div className="bg-danger-subtle border border-danger-line text-danger-text rounded-xl px-5 py-3.5 text-sm">{error}</div>}

      <div className="bg-surface rounded-xl border border-line overflow-hidden">
        {loading ? (
          <div className="py-16 flex items-center justify-center gap-2 text-muted">
            <div className="w-5 h-5 border-2 border-primary-200 border-t-primary-600 rounded-full animate-spin" />
            {t('auditLoading')}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center text-muted text-sm">{t('auditNoEntries')}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line">
                  <th className="text-left px-5 py-3 text-xs font-semibold text-subtext uppercase tracking-wider">{t('auditColTime')}</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-subtext uppercase tracking-wider">{t('auditColUser')}</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-subtext uppercase tracking-wider">{t('auditColAction')}</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-subtext uppercase tracking-wider">{t('auditColEntity')}</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-subtext uppercase tracking-wider">{t('auditColReason')}</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-subtext uppercase tracking-wider">{t('auditColIp')}</th>
                  <th className="px-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((r) => {
                  const isOpen = expanded === r._id;
                  const user = `${r.userId?.firstName || ''} ${r.userId?.lastName || ''}`.trim() || 'System';
                  const changed = (r.oldValues || r.newValues) ? Object.keys({ ...(r.oldValues || {}), ...(r.newValues || {}) }).slice(0, 6) : [];
                  return (
                    <Fragment key={r._id}>
                      <tr className={`hover:bg-subtle/40 transition-colors ${isOpen ? 'bg-subtle/40' : ''}`}>
                        <td className="px-5 py-3 text-xs text-subtext whitespace-nowrap font-mono">{fmtDateTime(r.createdAt)}</td>
                        <td className="px-5 py-3">
                          <span className="text-ink font-medium">{user}</span>
                          <span className="block text-[11px] text-muted">{roleLabel(r.userId?.role || '', t)}</span>
                        </td>
                        <td className="px-5 py-3">
                          <span className="inline-flex px-2 py-0.5 rounded-md bg-primary-500/10 text-primary-600 dark:text-primary-300 font-mono text-[11px] font-medium">
                            {r.action}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-muted text-xs">{r.entity}</td>
                        <td className="px-4 py-3 text-muted text-xs max-w-[220px] truncate" title={r.reason}>
                          {r.reason ? (r.reason.length > 48 ? `${r.reason.slice(0, 48)}…` : r.reason) : '—'}
                        </td>
                        <td className="px-4 py-3 text-muted text-xs font-mono">{r.ipAddress || '—'}</td>
                        <td className="px-2 py-3 text-right">
                          <button
                            onClick={() => setExpanded(isOpen ? null : r._id)}
                            className="p-1 text-muted hover:text-ink transition-colors"
                            aria-label={isOpen ? 'Collapse' : 'Expand'}
                          >
                            <ChevronDown size={16} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                          </button>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="bg-subtle/30">
                          <td colSpan={7} className="px-5 py-4">
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                              <div>
                                <p className="text-[10px] font-bold text-subtext uppercase tracking-wider mb-2">{t('auditDetailAction')}</p>
                                <ul className="text-xs space-y-1 text-ink">
                                  <li><span className="text-muted">{t('auditDetailEntity')}:</span> {r.entity}{r.entityId ? ` (${r.entityId})` : ''}</li>
                                  <li><span className="text-muted">{t('auditDetailIp')}:</span> {r.ipAddress || '—'}</li>
                                  <li className="min-w-0"><span className="text-muted">UA:</span> <span className="break-all">{r.userAgent ? r.userAgent.slice(0, 120) : '—'}</span></li>
                                </ul>
                                {changed.length > 0 && (
                                  <p className="mt-2 text-xs text-subtext">{t('auditChangedFields', { fields: changed.join(', ') })}</p>
                                )}
                              </div>
                              <div>
                                <p className="text-[10px] font-bold text-subtext uppercase tracking-wider mb-2">{t('auditDetailDiff')}</p>
                                <pre className="text-[11px] leading-relaxed bg-canvas border border-line rounded-lg p-3 overflow-auto max-h-56 whitespace-pre-wrap break-all">
{JSON.stringify({ old: r.oldValues, new: r.newValues }, null, 1).slice(0, 2400)}
                                </pre>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* pagination */}
        {!loading && total > 0 && (
          <div className="px-5 py-3 border-t border-line flex items-center justify-between text-sm">
            <p className="text-subtext text-xs">{t('auditPageInfo', { page, totalPages })}</p>
            <div className="flex gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="h-8 px-3 rounded-lg border border-line text-xs font-medium text-ink hover:bg-subtle disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {t('auditPrev')}
              </button>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="h-8 px-3 rounded-lg border border-line text-xs font-medium text-ink hover:bg-subtle disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {t('auditNext')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================
   SYSTEM SETTINGS TAB
   Data-backed system overview: live API health, data volume, and
   the currently active statutory payroll defaults (tax brackets,
   pension rules) the system applies today.
   ============================================================ */

function SystemSettingsTab() {
  const t = useT();
  const lang = useLang();
  const calendar = useUIStore((s) => s.calendar);
  const setCalendar = useUIStore((s) => s.setCalendar);
  const [health, setHealth] = useState<{ ok: boolean; serverTime?: string } | null>(null);
  const may = useCan();
  const seesUsers = may('user.read'), seesEmployees = may('employee.read'), seesAudit = may('audit.read'), seesTax = may('office-payroll.read', 'guard-payroll.read');
  const [stats, setStats] = useState<Record<'users' | 'employees' | 'audit', number | string>>({ users: '—', employees: '—', audit: '—' });
  const [tax, setTax] = useState<{ kind: string; name: string; effectiveFrom: string; brackets: { min: number | null; max: number | null; rate: number }[] }[]>([]);
  const [pension, setPension] = useState<{ kind: string; name: string; effectiveFrom: string; employeePercent: number; employerPercent: number }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    Promise.all([
      api.get('/health').catch(() => null),
      seesUsers ? api.get('/users?limit=1').catch(() => null) : null,
      seesEmployees ? api.get('/employees?limit=1').catch(() => null) : null,
      seesAudit ? api.get('/audit-logs?limit=1').catch(() => null) : null,
      seesTax ? api.get('/payroll-common/tax-brackets').catch(() => null) : null,
      seesTax ? api.get('/payroll-common/pension-rules').catch(() => null) : null,
    ]).then(([health_, users_, emp_, audit_, tax_, pens_]) => {
      if (!alive) return;
      const h = health_?.data as { success?: boolean; timestamp?: string } | null;
      setHealth({ ok: !!h?.success, serverTime: h?.timestamp });
      setStats({
        users: users_?.data?.pagination?.total ?? '—',
        employees: emp_?.data?.pagination?.total ?? '—',
        audit: audit_?.data?.pagination?.total ?? '—',
      });
      setTax(tax_?.data?.data || []);
      setPension(pens_?.data?.data || []);
      setLoading(false);
    });
    return () => { alive = false; };
  }, [seesUsers, seesEmployees, seesAudit, seesTax]);

  if (loading) {
    return (
      <div className="bg-surface rounded-xl border border-line py-16 flex items-center justify-center gap-2 text-muted">
        <div className="w-5 h-5 border-2 border-primary-200 border-t-primary-600 rounded-full animate-spin" />
        {t('systemLoading')}
      </div>
    );
  }

  const fmtDate = (iso?: string) => calendarDateText(iso, calendar, lang);

  return (
    <div className="space-y-5">
      {/* Calendar preference */}
      <div className="bg-surface rounded-xl border border-line p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-ink">{t('calendarPreferenceTitle')}</h3>
            <p className="text-xs text-subtext mt-1">{t('calendarPreferenceHint')}</p>
          </div>
          <div className="inline-flex items-center rounded-lg border border-line bg-surface p-0.5" role="group" aria-label={t('calendarLabel')}>
            <button
              type="button"
              onClick={() => setCalendar('gregorian')}
              aria-pressed={calendar === 'gregorian'}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${calendar === 'gregorian' ? 'bg-primary-600 text-white' : 'text-muted hover:text-ink'}`}
            >
              {t('calendarGregorian')}
            </button>
            <button
              type="button"
              onClick={() => setCalendar('ethiopian')}
              aria-pressed={calendar === 'ethiopian'}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${calendar === 'ethiopian' ? 'bg-primary-600 text-white' : 'text-muted hover:text-ink'}`}
            >
              {t('calendarEthiopian')}
            </button>
          </div>
        </div>
      </div>

      {/* System status */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-surface rounded-xl border border-line p-5">
          <p className="text-[10px] font-bold text-subtext uppercase tracking-wider mb-3">{t('systemApiStatus')}</p>
          <div className="flex items-center gap-2">
            <span className={`w-2.5 h-2.5 rounded-full ${health?.ok ? 'bg-success' : 'bg-destructive'}`} />
            <span className={`text-lg font-semibold ${health?.ok ? 'text-success-text' : 'text-danger-text'}`}>
              {health?.ok ? t('systemOnline') : t('systemOffline')}
            </span>
          </div>
          <p className="text-xs text-subtext mt-2">{health?.ok ? t('systemApiHint') : t('systemOfflineHint')}</p>
        </div>
        <div className="bg-surface rounded-xl border border-line p-5">
          <p className="text-[10px] font-bold text-subtext uppercase tracking-wider mb-3">{t('systemServerTime')}</p>
          <p className="text-sm text-ink font-mono">{health?.serverTime ? fmtDateTime(health.serverTime) : '—'}</p>
          <p className="text-[11px] text-subtext mt-2">{t('systemServerTimeHint')}</p>
        </div>
        <div className="bg-surface rounded-xl border border-line p-5">
          <p className="text-[10px] font-bold text-subtext uppercase tracking-wider mb-3">{t('systemDataVolume')}</p>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div><p className="text-lg font-bold text-ink">{stats.users}</p><p className="text-[10px] text-muted">{t('systemStatUsers')}</p></div>
            <div><p className="text-lg font-bold text-ink">{stats.employees}</p><p className="text-[10px] text-muted">{t('systemStatEmployees')}</p></div>
            <div><p className="text-lg font-bold text-ink">{stats.audit}</p><p className="text-[10px] text-muted">{t('systemStatAudit')}</p></div>
          </div>
        </div>
      </div>

      {/* Statutory payroll defaults */}
      {seesTax && <div className="bg-surface rounded-xl border border-line overflow-hidden">
        <div className="px-5 py-4 border-b border-line">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-semibold text-ink">{t('systemStatutoryTitle')}</h3>
            <InfoTooltip content={t('systemStatutoryHint')} />
          </div>
        </div>
        <div className="p-5 grid grid-cols-1 xl:grid-cols-2 gap-5">
          {tax.map((br) => (
            <div key={`${br.kind}-${br.name}-${br.effectiveFrom}`} className="rounded-xl border border-line bg-subtle p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-ink">{br.name}</p>
                  <p className="text-[11px] text-subtext mt-0.5">{t('systemEffectiveFrom')}: {fmtDate(br.effectiveFrom)}</p>
                </div>
                <span className="px-2 py-0.5 rounded-md bg-primary-500/10 text-primary-600 dark:text-primary-300 text-[10px] font-bold">{br.kind}</span>
              </div>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-line text-subtext">
                      <th className="text-left py-1.5 font-medium">{t('systemTaxableFrom')}</th>
                      <th className="text-left py-1.5 font-medium">{t('systemTaxableTo')}</th>
                      <th className="text-right py-1.5 font-medium">{t('systemRate')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {br.brackets.map((b, i) => (
                      <tr key={i} className={i < br.brackets.length - 1 ? 'border-b border-line/50' : ''}>
                        <td className="py-1 font-mono text-ink">{b.min === null ? '0' : b.min.toLocaleString()}</td>
                        <td className="py-1 font-mono text-ink">{b.max === null ? '∞' : b.max.toLocaleString()}</td>
                        <td className="py-1 text-right font-semibold text-ink">{b.rate}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
          {pension.map((p) => (
            <div key={`${p.kind}-${p.name}-${p.effectiveFrom}`} className="rounded-xl border border-line bg-subtle p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-ink">{p.name}</p>
                  <p className="text-[11px] text-subtext mt-0.5">{t('systemEffectiveFrom')}: {fmtDate(p.effectiveFrom)}</p>
                </div>
                <span className="px-2 py-0.5 rounded-md bg-success-500/10 text-success-600 dark:text-success-300 text-[10px] font-bold">{p.kind}</span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-center">
                <div className="bg-surface rounded-lg border border-line p-2">
                  <p className="text-lg font-bold text-ink">{p.employeePercent}%</p>
                  <p className="text-[10px] text-muted">{t('systemPensionEmployee')}</p>
                </div>
                <div className="bg-surface rounded-lg border border-line p-2">
                  <p className="text-lg font-bold text-ink">{p.employerPercent}%</p>
                  <p className="text-[10px] text-muted">{t('systemPensionEmployer')}</p>
                </div>
              </div>
            </div>
          ))}
          {tax.length === 0 && pension.length === 0 && (
            <p className="text-sm text-muted">{t('systemStatutoryNone')}</p>
          )}
        </div>
      </div>}

      {/* Editable statutory defaults pointer */}
      <div className="bg-info-subtle border border-info-line text-info-text rounded-xl px-5 py-3.5 text-sm">
        {t('systemStatutoryEditHint')}
      </div>
    </div>
  );
}

/* ============================================================
   INTEGRATIONS TAB
   Honest catalog of what the system actually connects to today
   and what is planned but not yet wired.
   ============================================================ */

const INTEGRATIONS: { status: 'ACTIVE' | 'PLANNED'; icon: string; labelKey: DictKey; descKey: DictKey }[] = [
  { status: 'ACTIVE', icon: '⬆', labelKey: 'intXlsxImportLbl', descKey: 'intXlsxImportDesc' },
  { status: 'ACTIVE', icon: '⭳', labelKey: 'intBankExportLbl', descKey: 'intBankExportDesc' },
  { status: 'ACTIVE', icon: '⌗', labelKey: 'intTaxExportLbl', descKey: 'intTaxExportDesc' },
  { status: 'ACTIVE', icon: '▦', labelKey: 'intPensionExportLbl', descKey: 'intPensionExportDesc' },
  { status: 'ACTIVE', icon: '⿻', labelKey: 'intQrPatrolLbl', descKey: 'intQrPatrolDesc' },
  { status: 'ACTIVE', icon: '🗎', labelKey: 'intFileStorageLbl', descKey: 'intFileStorageDesc' },
  { status: 'ACTIVE', icon: 'ⲫ', labelKey: 'intAuditLbl', descKey: 'intAuditDesc' },
  { status: 'PLANNED', icon: '✉', labelKey: 'intEmailLbl', descKey: 'intEmailDesc' },
  { status: 'PLANNED', icon: '🖰', labelKey: 'intBiometricLbl', descKey: 'intBiometricDesc' },
  { status: 'PLANNED', icon: '☎', labelKey: 'intSmsLbl', descKey: 'intSmsDesc' },
];

function IntegrationsTab() {
  const t = useT();
  const active = INTEGRATIONS.filter((i) => i.status === 'ACTIVE');
  const planned = INTEGRATIONS.filter((i) => i.status === 'PLANNED');
  const row = (i: (typeof INTEGRATIONS)[number]) => (
    <div key={i.labelKey} className="rounded-xl border border-line bg-subtle p-4 flex items-start gap-3">
      <span className="w-9 h-9 rounded-lg bg-surface border border-line flex items-center justify-center text-base flex-shrink-0" aria-hidden>
        {i.icon}
      </span>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-ink">{t(i.labelKey)}</p>
        <p className="text-xs text-subtext mt-1 leading-relaxed">{t(i.descKey)}</p>
      </div>
    </div>
  );
  return (
    <div className="space-y-5">
      <div className="bg-surface rounded-xl border border-line overflow-hidden">
        <div className="px-5 py-4 border-b border-line flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-success" />
          <h3 className="text-base font-semibold text-ink">{t('intActiveTitle')}</h3>
        </div>
        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">{active.map(row)}</div>
      </div>
      <div className="bg-surface rounded-xl border border-line overflow-hidden">
        <div className="px-5 py-4 border-b border-line flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-warning" />
          <h3 className="text-base font-semibold text-ink">{t('intPlannedTitle')}</h3>
          <InfoTooltip content={t('intPlannedHint')} />
        </div>
        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">{planned.map(row)}</div>
      </div>
    </div>
  );
}

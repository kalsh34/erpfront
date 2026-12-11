import { useCallback, useEffect, useState } from 'react';
import { Siren, Phone, MapPin, Clock, CheckCheck, RefreshCw, Volume2, VolumeX } from 'lucide-react';
import { Card, Badge, EmptyState, LoadingSpinner, Modal } from '../../components/ui';
import { useT, DictKey } from '../../i18n';
import { useAuthStore, can } from '../../stores/authStore';
import { PERMISSIONS } from '../../types';
import {
  SosAlertRow, SosStatus, SOS_REASON_KEY, fetchSosAlerts, fetchSosSummary, acknowledgeSos, resolveSos,
  fullGuardName, fmtTime, elapsedLabel, SosSummary,
} from './sosApi';
import { isSosSoundOn, setSosSoundOn, unlockSosAudio, playSosAlarm } from './sosAlarm';

const STATUS_VARIANT: Record<SosStatus, 'danger' | 'warning' | 'success' | 'default'> = {
  OPEN: 'danger',
  ACKNOWLEDGED: 'warning',
  RESOLVED: 'success',
  CANCELLED: 'default',
};

const STATUS_KEY: Record<SosStatus, DictKey> = {
  OPEN: 'sosStatusOpen',
  ACKNOWLEDGED: 'sosStatusAcknowledged',
  RESOLVED: 'sosStatusResolved',
  CANCELLED: 'sosStatusCancelled',
};

const errorMessage = (err: any, fallback: string) => err?.response?.data?.message || err?.message || fallback;

/** Operations → SOS Alerts: live emergency console fed by the guard portal. */
export default function SosAlertsPage() {
  const t = useT();
  const { user } = useAuthStore();
  const canManage = can(user?.permissions, PERMISSIONS.SOS_MANAGE);

  const [tab, setTab] = useState<'active' | 'history'>('active');
  const [summary, setSummary] = useState<SosSummary | null>(null);
  const [rows, setRows] = useState<SosAlertRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [statusFilter, setStatusFilter] = useState('history');
  const [resolveTarget, setResolveTarget] = useState<SosAlertRow | null>(null);
  const [resolveNote, setResolveNote] = useState('');
  const [resolving, setResolving] = useState(false);
  const [soundOn, setSoundOnState] = useState(isSosSoundOn);

  const toggleSound = async () => {
    const next = !soundOn;
    setSoundOnState(next);
    setSosSoundOn(next);
    setNotice('');
    if (!next) return;
    const ok = await unlockSosAudio();
    if (ok) {
      playSosAlarm();
      setNotice(t('sosSoundTest'));
    } else {
      setError(t('sosSoundBlocked'));
    }
  };

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [s, list] = await Promise.all([
        fetchSosSummary(),
        fetchSosAlerts(tab === 'active' ? { status: 'active' } : { status: statusFilter, limit: 100 }),
      ]);
      setSummary(s);
      setRows(list.items);
      setError('');
    } catch (err) {
      setError(errorMessage(err, 'Could not load SOS alerts'));
    } finally {
      setLoading(false);
    }
  }, [tab, statusFilter]);

  useEffect(() => { load(); }, [load]);

  // Live console: refresh every 8s (no websocket in this app).
  useEffect(() => {
    const interval = setInterval(() => load(true), 8_000);
    return () => clearInterval(interval);
  }, [load]);

  const acknowledge = async (row: SosAlertRow) => {
    setBusyId(row._id);
    setNotice('');
    try {
      await acknowledgeSos(row._id);
      setNotice(t('sosAckDone', { name: fullGuardName(row.employeeId) }));
      await load(true);
    } catch (err) {
      setError(errorMessage(err, 'Could not acknowledge the SOS'));
    } finally {
      setBusyId('');
    }
  };

  const resolve = async () => {
    if (!resolveTarget) return;
    setResolving(true);
    try {
      await resolveSos(resolveTarget._id, resolveNote);
      setResolveTarget(null);
      setResolveNote('');
      setNotice(t('sosResolveDone', { name: fullGuardName(resolveTarget.employeeId) }));
      await load(true);
    } catch (err) {
      setError(errorMessage(err, 'Could not resolve the SOS'));
    } finally {
      setResolving(false);
    }
  };

  const openCount = summary?.open || 0;

  return (
    <div className="min-h-screen bg-canvas">
      <div className="max-w-[1200px] mx-auto p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-ink flex items-center gap-2">
              <span className="w-9 h-9 rounded-xl bg-red-600 text-white flex items-center justify-center">
                <Siren className="w-5 h-5" />
              </span>
              {t('sosTitle')}
              {openCount > 0 && (
                <span className="ml-1 min-w-[26px] h-6 px-2 rounded-full bg-red-600 text-white text-xs font-bold flex items-center justify-center">
                  {openCount}
                </span>
              )}
            </h1>
            <p className="text-sm text-muted mt-1">{t('sosSubtitle')}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={toggleSound}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-sm font-medium ${
                soundOn
                  ? 'border-green-200 bg-green-50 text-green-700 dark:border-green-900 dark:bg-green-950/40 dark:text-green-400'
                  : 'border-line bg-surface text-muted hover:bg-subtle'
              }`}
              title={t('sosSoundOn')}
            >
              {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              {soundOn ? t('sosSoundOn') : t('sosSoundOff')}
            </button>
            <button
              onClick={() => load()}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-line bg-surface text-sm font-medium text-ink hover:bg-subtle"
            >
              <RefreshCw className="w-4 h-4" />
              {t('sosRefresh')}
            </button>
          </div>
        </div>

        {notice && (
          <div className="rounded-xl border border-green-200 dark:border-green-900 bg-green-50 dark:bg-green-950/40 px-4 py-3 text-sm text-green-700 dark:text-green-400">
            {notice}
          </div>
        )}
        {error && (
          <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-400">
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Card className="p-4">
            <p className="text-xs text-muted">{t('sosStatOpen')}</p>
            <p className={`text-2xl font-bold mt-1 ${openCount ? 'text-red-600' : 'text-ink'}`}>{openCount}</p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-muted">{t('sosStatAcknowledged')}</p>
            <p className="text-2xl font-bold text-ink mt-1">{summary?.acknowledged ?? 0}</p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-muted">{t('sosStatClosedToday')}</p>
            <p className="text-2xl font-bold text-ink mt-1">{summary?.resolvedToday ?? 0}</p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-muted">{t('sosStatAvgAck')}</p>
            <p className="text-2xl font-bold text-ink mt-1">
              {summary?.avgAckSeconds != null
                ? summary.avgAckSeconds < 60
                  ? `${summary.avgAckSeconds}s`
                  : `${Math.round(summary.avgAckSeconds / 60)}m`
                : '—'}
            </p>
          </Card>
        </div>

        <div className="flex items-center gap-1 border-b border-line">
          {(['active', 'history'] as const).map((key) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
                tab === key ? 'border-red-600 text-red-600' : 'border-transparent text-muted hover:text-ink'
              }`}
            >
              {key === 'active' ? t('sosActiveAlerts') : t('sosHistory')}
              {key === 'active' && (summary?.active || 0) > 0 && (
                <span className="ml-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-red-100 text-red-700">
                  {summary?.active}
                </span>
              )}
            </button>
          ))}
        </div>

        {tab === 'history' && (
          <div className="flex flex-wrap items-center gap-2">
            {['history', 'RESOLVED', 'CANCELLED', 'all'].map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                  statusFilter === s ? 'bg-slate-900 text-white border-slate-900' : 'bg-surface text-muted border-line hover:text-ink'
                }`}
              >
                {s === 'history' ? t('sosFilterAllClosed') : s === 'all' ? t('sosFilterAll') : t(STATUS_KEY[s as SosStatus])}
              </button>
            ))}
          </div>
        )}

        {loading && rows.length === 0 ? (
          <div className="py-16 flex justify-center"><LoadingSpinner /></div>
        ) : rows.length === 0 ? (
          <Card className="p-4">
            <EmptyState
              title={tab === 'active' ? t('sosNoActive') : t('sosNoHistory')}
              description={tab === 'active' ? t('sosNoActiveHint') : undefined}
            />
          </Card>
        ) : (
          <div className="space-y-3">
            {rows.map((row) => {
              const guard = row.employeeId;
              const isLive = row.status === 'OPEN' || row.status === 'ACKNOWLEDGED';
              return (
                <Card
                  key={row._id}
                  className={`p-4 ${row.status === 'OPEN' ? 'border-l-4 border-l-red-600' : row.status === 'ACKNOWLEDGED' ? 'border-l-4 border-l-amber-500' : ''}`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-ink">{fullGuardName(guard)}</p>
                        <span className="text-[11px] font-mono text-muted">{guard?.employeeCode || '—'}</span>
                        <Badge variant={STATUS_VARIANT[row.status]}>{t(STATUS_KEY[row.status])}</Badge>
                        <Badge variant="danger">{t(SOS_REASON_KEY[row.reason] as DictKey)}</Badge>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" />
                          {row.siteId ? `${row.siteId.siteName} (${row.siteId.siteCode})` : t('sosNoSite')}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {fmtTime(row.raisedAt)} · {elapsedLabel(row.raisedAt)}
                        </span>
                        {guard?.phone && (
                          <a href={`tel:${guard.phone}`} className="flex items-center gap-1 text-primary-600 hover:underline">
                            <Phone className="w-3.5 h-3.5" />
                            {guard.phone}
                          </a>
                        )}
                        {row.acknowledgedAt && (
                          <span className="flex items-center gap-1 text-amber-600">
                            <CheckCheck className="w-3.5 h-3.5" />
                            {t('sosAckShort', { time: fmtTime(row.acknowledgedAt) })}
                          </span>
                        )}
                      </div>
                      {row.note && <p className="mt-2 text-sm text-ink/80 bg-subtle rounded-lg px-3 py-2">{row.note}</p>}
                      {row.resolutionNote && (
                        <p className="mt-2 text-xs text-muted">{t('sosResolution')}: {row.resolutionNote}</p>
                      )}
                    </div>

                    {isLive && canManage && (
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {row.status === 'OPEN' && (
                          <button
                            onClick={() => acknowledge(row)}
                            disabled={busyId === row._id}
                            className="px-3 py-2 rounded-xl bg-amber-500 text-white text-xs font-bold hover:bg-amber-600 disabled:opacity-50"
                          >
                            {t('sosAcknowledge')}
                          </button>
                        )}
                        <button
                          onClick={() => { setResolveTarget(row); setResolveNote(''); }}
                          className="px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
                        >
                          {t('sosResolve')}
                        </button>
                      </div>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <Modal
        open={!!resolveTarget}
        onClose={() => setResolveTarget(null)}
        title={t('sosResolveTitle')}
        subtitle={resolveTarget ? `${fullGuardName(resolveTarget.employeeId)} · ${resolveTarget.siteId?.siteName || t('sosNoSite')}` : undefined}
        size="sm"
        footer={
          <div className="flex gap-2">
            <button
              onClick={() => setResolveTarget(null)}
              className="flex-1 py-3 rounded-xl border border-line text-sm font-semibold text-ink hover:bg-subtle"
            >
              {t('cancel')}
            </button>
            <button
              onClick={resolve}
              disabled={resolving}
              className="flex-1 py-3 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50"
            >
              {resolving ? t('saving') : t('sosResolve')}
            </button>
          </div>
        }
      >
        <p className="text-sm font-medium text-ink mb-1.5">{t('sosResolveNote')}</p>
        <textarea
          value={resolveNote}
          onChange={(e) => setResolveNote(e.target.value)}
          rows={3}
          maxLength={1000}
          placeholder={t('sosResolveNotePlaceholder')}
          className="v-input w-full text-sm resize-none"
        />
      </Modal>
    </div>
  );
}

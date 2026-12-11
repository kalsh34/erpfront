import { useCallback, useEffect, useState } from 'react';
import { Siren, ShieldAlert } from 'lucide-react';
import { Modal } from '../../components/ui';
import { useT, DictKey } from '../../i18n';
import {
  SosAlertRow, SosReason, SOS_REASONS, SOS_REASON_KEY,
  raiseSos, fetchMySos, cancelSos, fmtTime,
} from '../sos/sosApi';

const errorMessage = (err: any, fallback: string) =>
  err?.response?.data?.message || err?.message || fallback;

/**
 * Emergency SOS for the guard portal: a thumb-sized floating button on every
 * guard page. The alert reaches the Operations module immediately; the guard
 * sees Operations acknowledge it and can call off a false alarm while it is
 * still OPEN.
 */
export default function SosButton() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<SosAlertRow | null>(null);
  const [reason, setReason] = useState<SosReason>('OTHER');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await fetchMySos();
      setActive(data.active || null);
    } catch {
      // The SOS button must never break the guard's page.
    }
  }, []);

  useEffect(() => {
    load();
    const interval = setInterval(load, 15_000);
    return () => clearInterval(interval);
  }, [load]);

  // While an alert is live, poll faster so "acknowledged" shows up quickly.
  useEffect(() => {
    if (!active) return;
    const interval = setInterval(load, 10_000);
    return () => clearInterval(interval);
  }, [active, load]);

  const send = async () => {
    setBusy(true);
    setError('');
    try {
      const alert = await raiseSos(reason, note);
      setActive(alert);
      setNote('');
      setReason('OTHER');
    } catch (err) {
      setError(errorMessage(err, 'Could not send the SOS'));
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    if (!active) return;
    setBusy(true);
    setError('');
    try {
      await cancelSos(active._id);
      await load();
      setOpen(false);
    } catch (err) {
      setError(errorMessage(err, 'Could not cancel the SOS'));
    } finally {
      setBusy(false);
    }
  };

  const isOpen = active?.status === 'OPEN';
  const isAcknowledged = active?.status === 'ACKNOWLEDGED';

  return (
    <>
      <button
        onClick={() => { setOpen(true); setError(''); load(); }}
        className={`fixed bottom-20 right-4 z-40 w-16 h-16 rounded-full flex flex-col items-center justify-center text-white font-black shadow-lg transition-transform active:scale-95 ${
          active ? 'bg-red-700 ring-4 ring-red-300 animate-pulse' : 'bg-red-600 hover:bg-red-700'
        }`}
        title={t('sos')}
        aria-label={t('sos')}
      >
        <Siren className="w-6 h-6" />
        <span className="text-[10px] tracking-widest leading-none mt-0.5">SOS</span>
        {active && <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-white border-2 border-red-600" />}
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={active ? t('sosActiveTitle') : t('sosTitle')}
        subtitle={active ? undefined : t('sosSubtitle')}
        size="sm"
        footer={
          active ? (
            <div className="flex gap-2">
              {isOpen && (
                <button
                  onClick={cancel}
                  disabled={busy}
                  className="flex-1 py-3 rounded-xl border border-line text-sm font-semibold text-ink hover:bg-subtle disabled:opacity-50"
                >
                  {busy ? t('saving') : t('sosFalseAlarm')}
                </button>
              )}
              <button
                onClick={() => setOpen(false)}
                className="flex-1 py-3 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
              >
                {t('close')}
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <button
                onClick={() => setOpen(false)}
                className="flex-1 py-3 rounded-xl border border-line text-sm font-semibold text-ink hover:bg-subtle"
              >
                {t('cancel')}
              </button>
              <button
                onClick={send}
                disabled={busy}
                className="flex-1 py-3 rounded-xl bg-red-600 text-white text-sm font-bold hover:bg-red-700 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <Siren className="w-4 h-4" />
                {busy ? t('sosSending') : t('sosSend')}
              </button>
            </div>
          )
        }
      >
        {active ? (
          <div className="space-y-4">
            <div className={`rounded-xl border px-4 py-3 ${
              isAcknowledged
                ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300'
                : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900 text-red-700 dark:text-red-400'
            }`}>
              <p className="text-sm font-bold">
                {isAcknowledged ? t('sosHelpOnWay') : t('sosActiveHint')}
              </p>
              <p className="text-xs mt-1 opacity-90">
                {t('sosRaisedAt', { time: fmtTime(active.raisedAt) })}
                {active.acknowledgedAt ? ` · ${t('sosAckBy', {
                  time: fmtTime(active.acknowledgedAt),
                  name: active.acknowledgedBy
                    ? `${active.acknowledgedBy.firstName || ''} ${active.acknowledgedBy.lastName || ''}`.trim()
                    : 'Operations',
                })}` : ''}
              </p>
            </div>

            <div className="text-sm space-y-1.5">
              <p className="flex justify-between gap-3">
                <span className="text-muted">{t('sosSite')}</span>
                <span className="font-medium text-ink text-right">{active.siteId?.siteName || t('sosNoSite')}</span>
              </p>
              <p className="flex justify-between gap-3">
                <span className="text-muted">{t('sosReason')}</span>
                <span className="font-medium text-ink text-right">{t(SOS_REASON_KEY[active.reason] as DictKey)}</span>
              </p>
              {active.note && (
                <p className="pt-1 text-xs text-muted border-t border-line">{active.note}</p>
              )}
            </div>

            {isOpen && <p className="text-xs text-muted">{t('sosFalseAlarmHint')}</p>}
            {error && <p className="text-xs text-red-600">{error}</p>}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-4 py-3">
              <ShieldAlert className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-red-700 dark:text-red-400 leading-relaxed">{t('sosWarning')}</p>
            </div>

            <div>
              <p className="text-sm font-medium text-ink mb-2">{t('sosReason')}</p>
              <div className="grid grid-cols-2 gap-2">
                {SOS_REASONS.map((r) => (
                  <button
                    key={r}
                    onClick={() => setReason(r)}
                    className={`px-3 py-2.5 rounded-xl text-sm font-medium border transition-colors ${
                      reason === r
                        ? 'bg-red-600 text-white border-red-600'
                        : 'bg-surface text-ink border-line hover:bg-subtle'
                    }`}
                  >
                    {t(SOS_REASON_KEY[r] as DictKey)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-sm font-medium text-ink mb-1.5">{t('sosNote')}</p>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                maxLength={500}
                placeholder={t('sosNotePlaceholder')}
                className="v-input w-full text-sm resize-none"
              />
            </div>

            {error && <p className="text-xs text-red-600">{error}</p>}
          </div>
        )}
      </Modal>
    </>
  );
}

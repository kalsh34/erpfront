import { useCallback, useEffect, useState } from 'react';
import { Check, RefreshCw, X } from 'lucide-react';
import { Badge, Button, Card, EmptyState, LoadingSpinner, Modal } from '../../components/ui';
import { useT } from '../../i18n';
import { FleetDateDisplay, FleetDateInput } from './FleetDate';
import { LabeledSelect } from './uiBits';
import { fleetApi, unwrap, errOf, FleetVehicle, FleetFuelAnomaly } from './fleetApi';

interface AnomalyRow {
  fuelLogId: string;
  vehicle?: { _id: string; plateNumber?: string; make?: string; modelName?: string } | null;
  driver?: { _id: string; employeeId?: { firstName?: string; lastName?: string; employeeCode?: string } } | null;
  date: string;
  time?: string;
  fuelType: string;
  liters: number;
  total: number;
  odometer: number;
  status: string;
  anomaly: FleetFuelAnomaly;
}

interface Props {
  vehicles: FleetVehicle[];
  canApprove: boolean;
  onNotice: (message: string) => void;
}

const severityVariant = (severity: string): 'default' | 'success' | 'warning' | 'danger' | 'info' => {
  if (severity === 'HIGH') return 'danger';
  if (severity === 'MEDIUM') return 'warning';
  return 'info';
};

const reviewVariant = (status: string): 'default' | 'success' | 'warning' | 'danger' | 'info' => {
  if (status === 'CONFIRMED') return 'danger';
  if (status === 'DISMISSED') return 'success';
  return 'warning';
};

export default function FleetAnomaliesTab({ vehicles, canApprove, onNotice }: Props) {
  const t = useT();
  const [rows, setRows] = useState<AnomalyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState({ status: 'OPEN', severity: '', vehicleId: '', from: '', to: '' });
  const [applied, setApplied] = useState({ status: 'OPEN', severity: '', vehicleId: '', from: '', to: '' });
  const [reviewItem, setReviewItem] = useState<AnomalyRow | null>(null);
  const [note, setNote] = useState('');
  const [action, setAction] = useState<'CONFIRMED' | 'DISMISSED'>('CONFIRMED');
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (applied.status) params.status = applied.status;
      if (applied.severity) params.severity = applied.severity;
      if (applied.vehicleId) params.vehicleId = applied.vehicleId;
      if (applied.from) params.from = applied.from;
      if (applied.to) params.to = applied.to;
      const res = await fleetApi.anomalies(params);
      const payload = unwrap(res);
      setRows(payload?.data || []);
      setError(null);
    } catch (e) {
      setError(errOf(e, t('fleetFuelErrorAnomalies')));
    } finally {
      setLoading(false);
    }
  }, [applied, t]);

  useEffect(() => { load(); }, [load]);

  const anomalyLabel = (code: string): string => {
    const map: Record<string, string> = {
      HIGH_CONSUMPTION: t('fleetFuelAnomalyHighConsumption'),
      NEAR_ZERO_DISTANCE: t('fleetFuelAnomalyNearZeroDistance'),
      VEHICLE_UNAVAILABLE: t('fleetFuelAnomalyVehicleUnavailable'),
      OUTSIDE_WORKING_HOURS: t('fleetFuelAnomalyOutsideHours'),
      ODOMETER_ROLLBACK: t('fleetFuelAnomalyOdometerRollback'),
      DUPLICATE_RECEIPT: t('fleetFuelAnomalyDuplicateReceipt'),
      FREQUENT_FILL: t('fleetFuelAnomalyFrequentFill'),
      TOTAL_MISMATCH: t('fleetFuelAnomalyTotalMismatch'),
      RECEIPT_MISSING: t('fleetFuelAnomalyReceiptMissing'),
    };
    return map[code] || code;
  };

  const openReview = (row: AnomalyRow, nextAction: 'CONFIRMED' | 'DISMISSED') => {
    setReviewItem(row);
    setAction(nextAction);
    setNote(row.anomaly.note || '');
    setFormError(null);
  };

  const submitReview = async (nextAction?: 'CONFIRMED' | 'DISMISSED') => {
    if (!reviewItem) return;
    if (!note.trim()) {
      setFormError(t('fleetFuelAnomalyNoteRequired'));
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      await fleetApi.reviewAnomaly(reviewItem.fuelLogId, reviewItem.anomaly.code, { action: nextAction || action, note: note.trim() });
      setReviewItem(null);
      onNotice(t('fleetFuelAnomalyReviewed'));
      await load();
    } catch (e) {
      setFormError(errOf(e, t('fleetFuelErrorReview')));
    } finally {
      setBusy(false);
    }
  };

  const applyFilters = () => setApplied({ ...filters });
  const clearFilters = () => {
    const empty = { status: '', severity: '', vehicleId: '', from: '', to: '' };
    setFilters(empty);
    setApplied(empty);
  };

  const severityLabel = (s: string) => {
    if (s === 'HIGH') return t('fleetFuelSeverityHigh');
    if (s === 'MEDIUM') return t('fleetFuelSeverityMedium');
    return t('fleetFuelSeverityLow');
  };
  const reviewLabel = (s: string) => {
    if (s === 'CONFIRMED') return t('fleetFuelConfirmed');
    if (s === 'DISMISSED') return t('fleetFuelDismissed');
    return t('fleetFuelOpen');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-ink">{t('fleetAnomalies')}</h2>
          <p className="text-xs text-muted">{t('fleetFuelNoAnomaliesHint')}</p>
        </div>
        <Button variant="outline" size="sm" onClick={load} disabled={loading}>
          <RefreshCw size={13} />{t('refresh')}
        </Button>
      </div>

      {error && <div className="rounded-xl border border-danger-line bg-danger-subtle px-4 py-3 text-sm text-danger-text">{error}</div>}

      <Card padding={false} className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 items-end">
          <LabeledSelect label={t('fleetFuelFilterReview')} value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}>
            <option value="">{t('fleetFuelAllReviewStatuses')}</option>
            <option value="OPEN">{t('fleetFuelOpen')}</option>
            <option value="CONFIRMED">{t('fleetFuelConfirmed')}</option>
            <option value="DISMISSED">{t('fleetFuelDismissed')}</option>
          </LabeledSelect>
          <LabeledSelect label={t('fleetFuelFilterSeverity')} value={filters.severity} onChange={(e) => setFilters((f) => ({ ...f, severity: e.target.value }))}>
            <option value="">{t('fleetFuelAllSeverities')}</option>
            <option value="LOW">{t('fleetFuelSeverityLow')}</option>
            <option value="MEDIUM">{t('fleetFuelSeverityMedium')}</option>
            <option value="HIGH">{t('fleetFuelSeverityHigh')}</option>
          </LabeledSelect>
          <LabeledSelect label={t('fleetFuelFilterVehicle')} value={filters.vehicleId} onChange={(e) => setFilters((f) => ({ ...f, vehicleId: e.target.value }))}>
            <option value="">{t('fleetFuelAllVehicles')}</option>
            {vehicles.map((v) => <option key={v._id} value={v._id}>{v.plateNumber}</option>)}
          </LabeledSelect>
          <FleetDateInput label={t('fleetFuelFrom')} value={filters.from} onChange={(v) => setFilters((f) => ({ ...f, from: v }))} />
          <div className="flex gap-2">
            <Button size="sm" onClick={applyFilters}>{t('fleetFuelApply')}</Button>
            <Button size="sm" variant="outline" onClick={clearFilters}>{t('fleetFuelClear')}</Button>
          </div>
        </div>
        <div className="mt-2 max-w-xs">
          <FleetDateInput label={t('fleetFuelTo')} value={filters.to} onChange={(v) => setFilters((f) => ({ ...f, to: v }))} />
        </div>
      </Card>

      {loading ? <LoadingSpinner /> : rows.length === 0 ? (
        <EmptyState title={t('fleetFuelNoAnomaliesTitle')} description={t('fleetFuelNoAnomaliesHint')} />
      ) : (
        <Card padding={false} className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-subtext">
                <th className="px-3 py-3">{t('fleetFuelDate')}</th>
                <th className="px-3 py-3">{t('fleetFuelVehicle')}</th>
                <th className="px-3 py-3">{t('fleetFuelAnomalyCode')}</th>
                <th className="px-3 py-3">{t('fleetFuelSeverity')}</th>
                <th className="px-3 py-3">{t('fleetFuelAnomalyMessage')}</th>
                <th className="px-3 py-3">{t('fleetFuelAnomalyStatus')}</th>
                <th className="px-3 py-3">{t('fleetFuelAnomalyNote')}</th>
                <th className="px-3 py-3 text-right">{t('actions')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={`${row.fuelLogId}-${row.anomaly.code}`} className="border-b border-line last:border-0 hover:bg-subtle/50 align-top">
                  <td className="px-3 py-3 text-muted whitespace-nowrap">
                    <FleetDateDisplay value={row.date} />
                    {row.time && <span className="block text-[11px] text-subtext">{row.time}</span>}
                  </td>
                  <td className="px-3 py-3 font-medium text-ink whitespace-nowrap">{row.vehicle?.plateNumber || '—'}</td>
                  <td className="px-3 py-3 text-ink">{anomalyLabel(row.anomaly.code)}</td>
                  <td className="px-3 py-3"><Badge variant={severityVariant(row.anomaly.severity)}>{severityLabel(row.anomaly.severity)}</Badge></td>
                  <td className="px-3 py-3 text-muted min-w-[240px]">{row.anomaly.message}</td>
                  <td className="px-3 py-3"><Badge variant={reviewVariant(row.anomaly.status)}>{reviewLabel(row.anomaly.status)}</Badge></td>
                  <td className="px-3 py-3 text-muted max-w-[220px] truncate" title={row.anomaly.note}>{row.anomaly.note || '—'}</td>
                  <td className="px-3 py-3">
                    {canApprove && row.anomaly.status === 'OPEN' && (
                      <div className="flex justify-end gap-1">
                        <Button variant="outline" size="sm" onClick={() => openReview(row, 'CONFIRMED')} title={t('fleetFuelConfirm')}>
                          <Check size={12} />
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => openReview(row, 'DISMISSED')} title={t('fleetFuelDismiss')}>
                          <X size={12} />
                        </Button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Modal open={!!reviewItem} onClose={() => !busy && setReviewItem(null)} title={t('fleetFuelReviewAnomaly')} size="md">
        {reviewItem && (
          <div className="space-y-3">
            <div className="rounded-xl border border-line bg-canvas px-3 py-2 text-sm">
              <p className="font-medium text-ink">{anomalyLabel(reviewItem.anomaly.code)}</p>
              <p className="mt-1 text-muted">{reviewItem.anomaly.message}</p>
              <p className="mt-2 text-xs text-subtext">
                {reviewItem.vehicle?.plateNumber} · <FleetDateDisplay value={reviewItem.date} /> · {Number(reviewItem.liters).toFixed(2)} L · {Number(reviewItem.total).toFixed(2)} ETB
              </p>
            </div>
            <div>
              <span className="mb-1 block text-xs font-medium text-muted">{t('fleetFuelAnomalyNote')}</span>
              <textarea className="v-input w-full min-h-[90px]" value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
            {formError && <div className="rounded-xl border border-danger-line bg-danger-subtle px-3 py-2 text-sm text-danger-text">{formError}</div>}
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="outline" disabled={busy} onClick={() => setReviewItem(null)}>{t('cancel')}</Button>
              <Button variant="outline" disabled={busy} onClick={() => submitReview('DISMISSED')}>
                <X size={14} />{t('fleetFuelDismiss')}
              </Button>
              <Button disabled={busy} onClick={() => submitReview('CONFIRMED')}>
                <Check size={14} />{t('fleetFuelConfirm')}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

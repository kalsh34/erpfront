import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Upload, Check, X, Trash2, Pencil, Send, AlertTriangle, RefreshCw } from 'lucide-react';
import { Badge, Button, Card, EmptyState, LoadingSpinner, Modal } from '../../components/ui';
import { useT } from '../../i18n';
import { fullName } from '../../lib/personName';
import { dateOnly, todayYmd } from '../../lib/dates';
import { FleetDateDisplay, FleetDateInput } from './FleetDate';
import { Input, LabeledSelect } from './uiBits';
import {
  fleetApi, unwrap, errOf,
  FleetVehicle, FleetDriver, FleetAssignment, FleetFuelLog, FleetFuelPrice, FleetSettings,
} from './fleetApi';

interface Props {
  vehicles: FleetVehicle[];
  drivers: FleetDriver[];
  assignments: FleetAssignment[];
  canManage: boolean;
  canDelete: boolean;
  canApprove: boolean;
  canOverride: boolean;
  onNotice: (message: string) => void;
  onError: (message: string) => void;
  onOpenAnomalies: () => void;
}

const statusVariant = (status: string): 'default' | 'success' | 'warning' | 'danger' | 'info' => {
  switch (status) {
    case 'APPROVED': return 'success';
    case 'SUBMITTED': return 'info';
    case 'REJECTED': return 'danger';
    default: return 'default';
  }
};

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

function resolvePriceFromList(prices: FleetFuelPrice[], fuelType: string, date: string): number | null {
  const candidates = prices
    .filter((p) => p.fuelType === fuelType && dateOnly(p.effectiveFrom) <= date)
    .sort((a, b) => dateOnly(b.effectiveFrom).localeCompare(dateOnly(a.effectiveFrom)));
  return candidates.length ? candidates[0].pricePerLiter : null;
}

function driverName(driver: FleetDriver): string {
  const emp = typeof driver.employeeId === 'object' ? driver.employeeId : null;
  return emp ? `${fullName(emp)} (${emp.employeeCode})` : String(driver.employeeId);
}

function logDriverName(log: FleetFuelLog): string {
  const d = typeof log.driverId === 'object' && log.driverId ? log.driverId : null;
  const emp = d && typeof d.employeeId === 'object' ? d.employeeId : null;
  return emp ? `${fullName(emp)} (${emp.employeeCode})` : '—';
}

function logVehicle(log: FleetFuelLog): FleetVehicle | null {
  return typeof log.vehicleId === 'object' && log.vehicleId ? (log.vehicleId as FleetVehicle) : null;
}

export default function FleetFuelTab({
  vehicles, drivers, assignments, canManage, canDelete, canApprove, canOverride, onNotice, onError, onOpenAnomalies,
}: Props) {
  const t = useT();
  const [logs, setLogs] = useState<FleetFuelLog[]>([]);
  const [summary, setSummary] = useState<{ totalLiters: number; totalCost: number; avgKmPerL: number | null; count: number }>({
    totalLiters: 0, totalCost: 0, avgKmPerL: null, count: 0,
  });
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<FleetSettings | null>(null);
  const [prices, setPrices] = useState<FleetFuelPrice[]>([]);
  const [page, setPage] = useState(1);

  const [filters, setFilters] = useState({ status: '', vehicleId: '', from: '', to: '', q: '' });
  const [applied, setApplied] = useState({ status: '', vehicleId: '', from: '', to: '', q: '' });

  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<FleetFuelLog | null>(null);
  const [form, setForm] = useState<Record<string, any>>({});
  const [priceAuto, setPriceAuto] = useState(true);
  const [totalAuto, setTotalAuto] = useState(true);
  const [overrideDriver, setOverrideDriver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [rejectLog, setRejectLog] = useState<FleetFuelLog | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = { page, limit: 20 };
      if (applied.status) params.status = applied.status;
      if (applied.vehicleId) params.vehicleId = applied.vehicleId;
      if (applied.from) params.from = applied.from;
      if (applied.to) params.to = applied.to;
      if (applied.q.trim()) params.q = applied.q.trim();
      const res = await fleetApi.fuelLogs(params);
      const payload = unwrap(res);
      setLogs(payload?.data || []);
      setPagination(payload?.pagination || { page, limit: 20, total: 0, totalPages: 1 });
      setSummary(payload?.summary || { totalLiters: 0, totalCost: 0, avgKmPerL: null, count: 0 });
      setError(null);
    } catch (e) {
      setError(errOf(e, t('fleetFuelErrorLoad')));
    } finally {
      setLoading(false);
    }
  }, [applied, page, t]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    (async () => {
      try {
        const [s, p] = await Promise.all([fleetApi.settings(), fleetApi.prices()]);
        setSettings(unwrap(s));
        setPrices(unwrap(p) || []);
      } catch {
        // The list still works without settings; the form shows a clear error on save.
      }
    })();
  }, []);

  const currentAssignmentByVehicle = useMemo(() => {
    const map = new Map<string, FleetAssignment>();
    for (const a of assignments) {
      const vid = typeof a.vehicleId === 'object' ? a.vehicleId._id : a.vehicleId;
      if (a.isCurrent) map.set(String(vid), a);
    }
    return map;
  }, [assignments]);

  const availableVehicles = useMemo(() => {
    if (editing) {
      const currentId = typeof editing.vehicleId === 'object' ? editing.vehicleId._id : editing.vehicleId;
      return vehicles.filter((v) => v._id === currentId || (v.status === 'ACTIVE' && currentAssignmentByVehicle.has(v._id)));
    }
    return vehicles.filter((v) => v.status === 'ACTIVE' && currentAssignmentByVehicle.has(v._id));
  }, [vehicles, currentAssignmentByVehicle, editing]);

  const selectedVehicle = useMemo(() => {
    return vehicles.find((v) => v._id === form.vehicleId) || null;
  }, [vehicles, form.vehicleId]);

  const autoDriver = useMemo(() => {
    if (!form.vehicleId) return null;
    const a = currentAssignmentByVehicle.get(String(form.vehicleId));
    if (!a) return null;
    const did = typeof a.driverId === 'object' ? a.driverId._id : a.driverId;
    return drivers.find((d) => d._id === String(did)) || null;
  }, [form.vehicleId, currentAssignmentByVehicle, drivers]);

  const openAdd = () => {
    const date = todayYmd();
    const fuelType = settings?.fuelTypes?.[0] || 'BENZINE';
    const paymentMethod = settings?.paymentMethods?.[0] || 'CASH';
    const price = resolvePriceFromList(prices, fuelType, date);
    setEditing(null);
    setForm({
      vehicleId: '', driverId: '', date, time: '', fuelType,
      liters: '', pricePerLiter: price != null ? String(price) : '', total: '',
      odometer: '', fullTank: true, station: '', receiptNumber: '',
      paymentMethod, receiptPhotoUrl: '', receiptPhotoName: '', remark: '', status: 'DRAFT',
    });
    setPriceAuto(true);
    setTotalAuto(true);
    setOverrideDriver(false);
    setFormError(null);
    setModal(true);
  };

  const openEdit = (log: FleetFuelLog) => {
    const vid = typeof log.vehicleId === 'object' ? log.vehicleId._id : log.vehicleId;
    const assignment = currentAssignmentByVehicle.get(String(vid));
    const assignedDriverId = assignment ? (typeof assignment.driverId === 'object' ? assignment.driverId._id : assignment.driverId) : null;
    const logDriverId = typeof log.driverId === 'object' && log.driverId ? log.driverId._id : (log.driverId || '');
    const isOverride = !!logDriverId && !!assignedDriverId && String(logDriverId) !== String(assignedDriverId);
    setEditing(log);
    setForm({
      vehicleId: String(vid),
      driverId: logDriverId ? String(logDriverId) : '',
      date: dateOnly(log.date),
      time: log.time || '',
      fuelType: log.fuelType,
      liters: String(log.liters),
      pricePerLiter: String(log.pricePerLiter),
      total: String(log.total),
      odometer: String(log.odometer),
      fullTank: log.fullTank,
      station: log.station || '',
      receiptNumber: log.receiptNumber || '',
      paymentMethod: log.paymentMethod,
      receiptPhotoUrl: log.receiptPhotoUrl || '',
      receiptPhotoName: log.receiptPhotoName || '',
      remark: log.remark || '',
      status: log.status,
    });
    setPriceAuto(false);
    setTotalAuto(false);
    setOverrideDriver(isOverride);
    setFormError(null);
    setModal(true);
  };

  const setF = (key: string, value: any) => setForm((f) => ({ ...f, [key]: value }));

  const recomputeTotal = (litersValue: any, priceValue: any) => {
    const l = Number(litersValue);
    const p = Number(priceValue);
    if (Number.isFinite(l) && Number.isFinite(p) && l > 0 && p > 0) return String(round2(l * p));
    return '';
  };

  const changeFuelType = (value: string) => {
    setForm((f) => {
      const next: Record<string, any> = { ...f, fuelType: value };
      if (priceAuto) {
        const p = resolvePriceFromList(prices, value, String(f.date || ''));
        if (p != null) {
          next.pricePerLiter = String(p);
          if (totalAuto) next.total = recomputeTotal(f.liters, p);
        }
      }
      return next;
    });
  };

  const changeDate = (value: string) => {
    setForm((f) => {
      const next: Record<string, any> = { ...f, date: value };
      if (priceAuto) {
        const p = resolvePriceFromList(prices, String(f.fuelType || ''), value);
        if (p != null) {
          next.pricePerLiter = String(p);
          if (totalAuto) next.total = recomputeTotal(f.liters, p);
        }
      }
      return next;
    });
  };

  const changeLiters = (value: string) => {
    setForm((f) => ({ ...f, liters: value, ...(totalAuto ? { total: recomputeTotal(value, f.pricePerLiter) } : {}) }));
  };

  const changePrice = (value: string) => {
    setPriceAuto(false);
    setForm((f) => ({ ...f, pricePerLiter: value, ...(totalAuto ? { total: recomputeTotal(f.liters, value) } : {}) }));
  };

  const changeTotal = (value: string) => {
    setTotalAuto(false);
    setF('total', value);
  };

  const uploadReceipt = async (file: File | null) => {
    if (!file) return;
    setUploading(true);
    setFormError(null);
    try {
      const res = await fleetApi.uploadReceipt(file);
      const data = unwrap(res);
      setForm((f) => ({ ...f, receiptPhotoUrl: data.url, receiptPhotoName: data.fileName || file.name }));
    } catch (e) {
      setFormError(errOf(e, t('fleetFuelErrorUpload')));
    } finally {
      setUploading(false);
    }
  };

  const validateForm = (): string | null => {
    if (!form.vehicleId) return t('fleetFuelVehicleRequired');
    if (!form.date) return t('fleetFuelDateRequired');
    if (!form.fuelType) return t('fleetFuelFuelTypeRequired');
    const liters = Number(form.liters);
    if (!Number.isFinite(liters) || liters <= 0) return t('fleetFuelLitersRequired');
    if (selectedVehicle?.tankCapacity && liters > selectedVehicle.tankCapacity) {
      return t('fleetFuelLitersError', { capacity: selectedVehicle.tankCapacity });
    }
    const price = Number(form.pricePerLiter);
    if (!Number.isFinite(price) || price <= 0) return t('fleetFuelPriceRequired');
    const total = Number(form.total);
    if (!Number.isFinite(total) || total < 0) return t('fleetFuelTotalRequired');
    const odo = Number(form.odometer);
    if (!Number.isFinite(odo) || odo < 0) return t('fleetFuelOdometerRequired');
    if (!form.paymentMethod) return t('fleetFuelPaymentRequired');
    const receiptAbove = settings?.receiptRequiredAbove ?? 1000;
    if (form.status !== 'DRAFT' && total > receiptAbove && !form.receiptPhotoUrl) {
      return t('fleetFuelReceiptRequired', { amount: receiptAbove });
    }
    return null;
  };

  const save = async () => {
    const validation = validateForm();
    if (validation) { setFormError(validation); return; }
    setBusy(true);
    setFormError(null);
    try {
      const payload: Record<string, unknown> = {
        vehicleId: form.vehicleId,
        date: form.date,
        time: form.time || undefined,
        fuelType: form.fuelType,
        liters: Number(form.liters),
        pricePerLiter: Number(form.pricePerLiter),
        total: Number(form.total),
        odometer: Number(form.odometer),
        fullTank: !!form.fullTank,
        station: form.station || undefined,
        receiptNumber: form.receiptNumber || undefined,
        paymentMethod: form.paymentMethod,
        receiptPhotoUrl: form.receiptPhotoUrl || undefined,
        receiptPhotoName: form.receiptPhotoName || undefined,
        remark: form.remark || undefined,
        status: form.status,
      };
      if (overrideDriver && form.driverId) payload.driverId = form.driverId;
      if (editing) await fleetApi.updateFuelLog(editing._id, payload);
      else await fleetApi.createFuelLog(payload);
      setModal(false);
      onNotice(editing ? t('fleetFuelUpdated') : t('fleetFuelCreated'));
      await load();
    } catch (e) {
      setFormError(errOf(e, t('fleetFuelErrorSave')));
    } finally {
      setBusy(false);
    }
  };

  const changeStatus = async (log: FleetFuelLog, action: 'submit' | 'approve') => {
    setBusy(true);
    try {
      if (action === 'submit') await fleetApi.submitFuelLog(log._id);
      else await fleetApi.approveFuelLog(log._id);
      onNotice(t('fleetFuelStatusUpdated'));
      await load();
    } catch (e) {
      onError(errOf(e, t('fleetFuelErrorStatus')));
    } finally {
      setBusy(false);
    }
  };

  const confirmReject = async () => {
    if (!rejectLog) return;
    if (!rejectReason.trim()) { setFormError(t('fleetFuelRejectReason')); return; }
    setBusy(true);
    try {
      await fleetApi.rejectFuelLog(rejectLog._id, rejectReason.trim());
      setRejectLog(null);
      setRejectReason('');
      onNotice(t('fleetFuelStatusUpdated'));
      await load();
    } catch (e) {
      onError(errOf(e, t('fleetFuelErrorStatus')));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (log: FleetFuelLog) => {
    if (!window.confirm(t('fleetFuelDeleteConfirm'))) return;
    setBusy(true);
    try {
      await fleetApi.deleteFuelLog(log._id);
      onNotice(t('fleetFuelDeleted'));
      await load();
    } catch (e) {
      onError(errOf(e, t('fleetFuelErrorDelete')));
    } finally {
      setBusy(false);
    }
  };

  const applyFilters = () => {
    setPage(1);
    setApplied({ ...filters });
  };

  const clearFilters = () => {
    const empty = { status: '', vehicleId: '', from: '', to: '', q: '' };
    setFilters(empty);
    setApplied(empty);
    setPage(1);
  };

  const display = settings?.consumptionDisplay || 'BOTH';
  const showKmPerL = display !== 'L_PER_100KM';
  const showLPer100Km = display !== 'KM_PER_L';
  const fuelTypes = settings?.fuelTypes || ['BENZINE', 'DIESEL'];
  const paymentMethods = settings?.paymentMethods || ['CASH', 'COUPON', 'CARD', 'CREDIT'];
  const receiptAbove = settings?.receiptRequiredAbove ?? 1000;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-ink">{t('fleetFuelLogs')}</h2>
          <p className="text-xs text-muted">{t('fleetFuelRecomputeNote')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={load} disabled={loading}>
            <RefreshCw size={13} />{t('refresh')}
          </Button>
          {canManage && (
            <Button size="sm" onClick={openAdd}>
              <Plus size={14} />{t('fleetAddFuel')}
            </Button>
          )}
        </div>
      </div>

      {error && <div className="rounded-xl border border-danger-line bg-danger-subtle px-4 py-3 text-sm text-danger-text">{error}</div>}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card padding={false} className="p-4">
          <p className="text-xs text-muted">{t('fleetFuelSummaryLiters')}</p>
          <p className="text-xl font-bold text-ink tabular-nums">{summary.totalLiters.toFixed(2)} L</p>
        </Card>
        <Card padding={false} className="p-4">
          <p className="text-xs text-muted">{t('fleetFuelSummaryCost')}</p>
          <p className="text-xl font-bold text-ink tabular-nums">{summary.totalCost.toFixed(2)} ETB</p>
        </Card>
        <Card padding={false} className="p-4">
          <p className="text-xs text-muted">{t('fleetFuelSummaryAvg')}</p>
          <p className="text-xl font-bold text-ink tabular-nums">{summary.avgKmPerL != null ? `${summary.avgKmPerL.toFixed(2)} km/L` : '—'}</p>
        </Card>
        <Card padding={false} className="p-4">
          <p className="text-xs text-muted">{t('fleetFuelSummaryCount')}</p>
          <p className="text-xl font-bold text-ink tabular-nums">{summary.count}</p>
        </Card>
      </div>

      <Card padding={false} className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2 items-end">
          <LabeledSelect label={t('fleetFuelFilterStatus')} value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}>
            <option value="">{t('fleetFuelAllStatuses')}</option>
            {['DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED'].map((s) => (
              <option key={s} value={s}>{t(`fleetFuel${s.charAt(0)}${s.slice(1).toLowerCase()}` as any)}</option>
            ))}
          </LabeledSelect>
          <LabeledSelect label={t('fleetFuelFilterVehicle')} value={filters.vehicleId} onChange={(e) => setFilters((f) => ({ ...f, vehicleId: e.target.value }))}>
            <option value="">{t('fleetFuelAllVehicles')}</option>
            {vehicles.map((v) => <option key={v._id} value={v._id}>{v.plateNumber}</option>)}
          </LabeledSelect>
          <FleetDateInput label={t('fleetFuelFrom')} value={filters.from} onChange={(v) => setFilters((f) => ({ ...f, from: v }))} />
          <FleetDateInput label={t('fleetFuelTo')} value={filters.to} onChange={(v) => setFilters((f) => ({ ...f, to: v }))} />
          <Input label={t('search')} value={filters.q} onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))} placeholder={t('fleetFuelStation')} />
          <div className="flex gap-2">
            <Button size="sm" onClick={applyFilters}>{t('fleetFuelApply')}</Button>
            <Button size="sm" variant="outline" onClick={clearFilters}>{t('fleetFuelClear')}</Button>
          </div>
        </div>
      </Card>

      {loading ? <LoadingSpinner /> : logs.length === 0 ? (
        <EmptyState title={t('fleetNoFuel')} description={t('fleetNoFuelHint')} />
      ) : (
        <Card padding={false} className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-subtext">
                <th className="px-3 py-3">{t('fleetFuelDate')}</th>
                <th className="px-3 py-3">{t('fleetFuelVehicle')}</th>
                <th className="px-3 py-3 hidden lg:table-cell">{t('fleetFuelDriver')}</th>
                <th className="px-3 py-3">{t('fleetFuelType')}</th>
                <th className="px-3 py-3 text-right">{t('fleetFuelLiters')}</th>
                <th className="px-3 py-3 text-right hidden md:table-cell">{t('fleetFuelPrice')}</th>
                <th className="px-3 py-3 text-right">{t('fleetFuelTotal')}</th>
                <th className="px-3 py-3 text-right">{t('fleetFuelOdometer')}</th>
                <th className="px-3 py-3 text-right hidden md:table-cell">{t('fleetFuelDistance')}</th>
                {showKmPerL && <th className="px-3 py-3 text-right">{t('fleetFuelKmPerL')}</th>}
                {showLPer100Km && <th className="px-3 py-3 text-right hidden xl:table-cell">{t('fleetFuelLPer100Km')}</th>}
                <th className="px-3 py-3 text-right hidden xl:table-cell">{t('fleetFuelCostPerKm')}</th>
                <th className="px-3 py-3">{t('fleetFuelFullTank')}</th>
                <th className="px-3 py-3">{t('fleetFuelStatus')}</th>
                <th className="px-3 py-3">{t('fleetAnomalies')}</th>
                <th className="px-3 py-3 text-right">{t('actions')}</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => {
                const v = logVehicle(log);
                const openAnomalies = (log.anomalies || []).filter((a) => a.status === 'OPEN');
                return (
                  <tr key={log._id} className="border-b border-line last:border-0 hover:bg-subtle/50 align-top">
                    <td className="px-3 py-3 text-muted whitespace-nowrap">
                      <FleetDateDisplay value={log.date} />
                      {log.time && <span className="block text-[11px] text-subtext">{log.time}</span>}
                    </td>
                    <td className="px-3 py-3 font-medium text-ink whitespace-nowrap">{v?.plateNumber || '—'}</td>
                    <td className="px-3 py-3 text-muted hidden lg:table-cell whitespace-nowrap">{logDriverName(log)}</td>
                    <td className="px-3 py-3 text-muted">{log.fuelType}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{Number(log.liters).toFixed(2)}</td>
                    <td className="px-3 py-3 text-right tabular-nums hidden md:table-cell">{Number(log.pricePerLiter).toFixed(2)}</td>
                    <td className="px-3 py-3 text-right tabular-nums font-medium">{Number(log.total).toFixed(2)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{Number(log.odometer).toLocaleString()}</td>
                    <td className="px-3 py-3 text-right tabular-nums hidden md:table-cell">{log.distanceSincePrevious != null ? Number(log.distanceSincePrevious).toFixed(0) : '—'}</td>
                    {showKmPerL && <td className="px-3 py-3 text-right tabular-nums">{log.kmPerL != null ? Number(log.kmPerL).toFixed(2) : '—'}</td>}
                    {showLPer100Km && <td className="px-3 py-3 text-right tabular-nums hidden xl:table-cell">{log.lPer100km != null ? Number(log.lPer100km).toFixed(2) : '—'}</td>}
                    <td className="px-3 py-3 text-right tabular-nums hidden xl:table-cell">{log.costPerKm != null ? Number(log.costPerKm).toFixed(2) : '—'}</td>
                    <td className="px-3 py-3">
                      <Badge variant={log.fullTank ? 'success' : 'default'}>{log.fullTank ? t('fleetFuelFull') : t('fleetFuelPartial')}</Badge>
                    </td>
                    <td className="px-3 py-3">
                      <Badge variant={statusVariant(log.status)}>{t(`fleetFuel${log.status.charAt(0)}${log.status.slice(1).toLowerCase()}` as any)}</Badge>
                    </td>
                    <td className="px-3 py-3">
                      {openAnomalies.length > 0 ? (
                        <button type="button" onClick={onOpenAnomalies} className="inline-flex items-center gap-1 text-xs font-medium text-danger-text hover:underline">
                          <AlertTriangle size={12} />{openAnomalies.length}
                        </button>
                      ) : (
                        <span className="text-xs text-subtext">{t('fleetFuelNoAnomalies')}</span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap justify-end gap-1">
                        {canManage && log.status !== 'APPROVED' && (
                          <Button variant="outline" size="sm" onClick={() => openEdit(log)} disabled={busy} title={t('edit')}>
                            <Pencil size={12} />
                          </Button>
                        )}
                        {canManage && (log.status === 'DRAFT' || log.status === 'REJECTED') && (
                          <Button variant="outline" size="sm" onClick={() => changeStatus(log, 'submit')} disabled={busy} title={t('fleetFuelSubmit')}>
                            <Send size={12} />
                          </Button>
                        )}
                        {canApprove && log.status === 'SUBMITTED' && (
                          <>
                            <Button variant="outline" size="sm" onClick={() => changeStatus(log, 'approve')} disabled={busy} title={t('fleetFuelApprove')}>
                              <Check size={12} />
                            </Button>
                            <Button variant="outline" size="sm" onClick={() => { setRejectLog(log); setRejectReason(''); setFormError(null); }} disabled={busy} title={t('fleetFuelReject')}>
                              <X size={12} />
                            </Button>
                          </>
                        )}
                        {canDelete && log.status !== 'APPROVED' && (
                          <Button variant="outline" size="sm" onClick={() => remove(log)} disabled={busy} title={t('delete')}>
                            <Trash2 size={12} />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}

      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-muted">
          <span>{t('page')} {pagination.page} {t('of')} {pagination.totalPages} · {pagination.total} {t('total')}</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => setPage((p) => Math.max(1, p - 1))}>{t('previous')}</Button>
            <Button variant="outline" size="sm" disabled={page >= pagination.totalPages || loading} onClick={() => setPage((p) => p + 1)}>{t('next')}</Button>
          </div>
        </div>
      )}

      {/* Add / edit fuel entry */}
      <Modal
        open={modal}
        onClose={() => !busy && setModal(false)}
        title={editing ? t('fleetEditFuel') : t('fleetAddFuel')}
        size="xl"
      >
        <div className="space-y-4">
          {formError && <div className="rounded-xl border border-danger-line bg-danger-subtle px-3 py-2 text-sm text-danger-text">{formError}</div>}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <LabeledSelect label={t('fleetFuelVehicle')} value={form.vehicleId || ''} onChange={(e) => { setF('vehicleId', e.target.value); setF('driverId', ''); setOverrideDriver(false); }} disabled={!!editing}>
              <option value="">{t('fleetSelectVehicle')}</option>
              {availableVehicles.map((v) => (
                <option key={v._id} value={v._id}>{v.plateNumber} — {v.make} {v.modelName || v.model}</option>
              ))}
            </LabeledSelect>
            <div>
              <span className="mb-1 block text-xs font-medium text-muted">{t('fleetFuelDriver')}</span>
              {canOverride ? (
                <div className="space-y-2">
                  <label className="flex items-center gap-2 text-sm text-ink">
                    <input type="checkbox" checked={overrideDriver} onChange={(e) => setOverrideDriver(e.target.checked)} />
                    {t('fleetFuelOverrideDriver')}
                  </label>
                  {overrideDriver ? (
                    <select className="v-input w-full" value={form.driverId || ''} onChange={(e) => setF('driverId', e.target.value)}>
                      <option value="">{t('fleetSelectDriver')}</option>
                      {drivers.map((d) => <option key={d._id} value={d._id}>{driverName(d)}</option>)}
                    </select>
                  ) : (
                    <div className="v-input w-full bg-subtle text-muted">{autoDriver ? driverName(autoDriver) : t('fleetFuelAutoDriver')}</div>
                  )}
                </div>
              ) : (
                <div className="v-input w-full bg-subtle text-muted">{autoDriver ? driverName(autoDriver) : t('fleetFuelAutoDriver')}</div>
              )}
            </div>
            <FleetDateInput label={t('fleetFuelDate')} value={form.date || ''} onChange={changeDate} required />
            <Input label={t('fleetFuelTime')} type="time" value={form.time || ''} onChange={(e) => setF('time', e.target.value)} />
            <LabeledSelect label={t('fleetFuelType')} value={form.fuelType || ''} onChange={(e) => changeFuelType(e.target.value)}>
              {fuelTypes.map((ft) => <option key={ft} value={ft}>{ft}</option>)}
            </LabeledSelect>
            <LabeledSelect label={t('fleetFuelPayment')} value={form.paymentMethod || ''} onChange={(e) => setF('paymentMethod', e.target.value)}>
              {paymentMethods.map((pm) => <option key={pm} value={pm}>{pm}</option>)}
            </LabeledSelect>
            <Input label={t('fleetFuelLiters')} type="number" step="0.001" min="0" value={form.liters || ''} onChange={(e) => changeLiters(e.target.value)} />
            <Input label={t('fleetFuelPrice')} type="number" step="0.01" min="0" value={form.pricePerLiter || ''} onChange={(e) => changePrice(e.target.value)} />
            <Input label={t('fleetFuelTotal')} type="number" step="0.01" min="0" value={form.total || ''} onChange={(e) => changeTotal(e.target.value)} />
            <Input label={t('fleetFuelOdometer')} type="number" step="1" min="0" value={form.odometer || ''} onChange={(e) => setF('odometer', e.target.value)} />
            <Input label={t('fleetFuelStation')} value={form.station || ''} onChange={(e) => setF('station', e.target.value)} />
            <Input label={t('fleetFuelReceipt')} value={form.receiptNumber || ''} onChange={(e) => setF('receiptNumber', e.target.value)} />
            <div className="md:col-span-2">
              <label className="flex items-center gap-2 text-sm text-ink">
                <input type="checkbox" checked={!!form.fullTank} onChange={(e) => setF('fullTank', e.target.checked)} />
                {t('fleetFuelFullTank')}
              </label>
              <p className="mt-1 text-xs text-muted">{form.fullTank ? t('fleetFuelFullTankHint') : t('fleetFuelPartialHint')}</p>
            </div>
            <div className="md:col-span-2">
              <span className="mb-1 block text-xs font-medium text-muted">{t('fleetFuelReceiptPhoto')}</span>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-xs font-medium text-ink hover:bg-canvas">
                  <Upload size={14} />{uploading ? t('fleetFuelUploading') : t('fleetFuelUpload')}
                  <input type="file" className="hidden" accept=".jpg,.jpeg,.png,.webp,.pdf" disabled={uploading} onChange={(e) => uploadReceipt(e.target.files?.[0] || null)} />
                </label>
                {form.receiptPhotoUrl && (
                  <a href={form.receiptPhotoUrl} target="_blank" rel="noreferrer" className="text-xs text-primary-600 hover:underline">
                    {form.receiptPhotoName || t('fleetFuelViewReceipt')}
                  </a>
                )}
                {!form.receiptPhotoUrl && Number(form.total) > receiptAbove && (
                  <span className="text-xs text-warning-text">{t('fleetFuelReceiptRequired', { amount: receiptAbove })}</span>
                )}
              </div>
            </div>
            <div className="md:col-span-2">
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-muted">{t('fleetFuelRemark')}</span>
                <textarea className="v-input w-full min-h-[70px]" value={form.remark || ''} onChange={(e) => setF('remark', e.target.value)} />
              </label>
            </div>
            {!editing && (
              <LabeledSelect label={t('fleetFuelStatus')} value={form.status || 'DRAFT'} onChange={(e) => setF('status', e.target.value)}>
                <option value="DRAFT">{t('fleetFuelDraft')}</option>
                <option value="SUBMITTED">{t('fleetFuelSubmitted')}</option>
              </LabeledSelect>
            )}
          </div>
          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button variant="outline" disabled={busy} onClick={() => setModal(false)}>{t('cancel')}</Button>
            <Button disabled={busy || uploading} onClick={save}>{busy ? t('saving') : t('save')}</Button>
          </div>
        </div>
      </Modal>

      {/* Reject modal */}
      <Modal open={!!rejectLog} onClose={() => !busy && setRejectLog(null)} title={t('fleetFuelReject')} size="md">
        <div className="space-y-3">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted">{t('fleetFuelRejectReason')}</span>
            <textarea className="v-input w-full min-h-[90px]" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} />
          </label>
          <div className="flex justify-end gap-2">
            <Button variant="outline" disabled={busy} onClick={() => setRejectLog(null)}>{t('cancel')}</Button>
            <Button variant="danger" disabled={busy} onClick={confirmReject}>{busy ? t('saving') : t('fleetFuelReject')}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

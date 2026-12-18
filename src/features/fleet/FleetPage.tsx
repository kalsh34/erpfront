import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CalendarClock, Pencil, Plus, Wrench } from 'lucide-react';
import { Badge, Button, Card, EmptyState, LoadingSpinner, Modal, PageHeader, Tabs } from '../../components/ui';
import { can, useAuthStore } from '../../stores/authStore';
import { useUIStore } from '../../stores/uiStore';
import { useT } from '../../i18n';
import { formatDisplayDate } from '../../lib/dates';
import { fleetApi, unwrap, errOf, FleetVehicle, FleetDriver, FleetAssignment, FleetMaintenance } from './fleetApi';
import { Input, LabeledSelect } from './uiBits';
import { fullName } from '../../lib/personName';
import FleetFuelTab from './FleetFuelTab';
import FleetAnomaliesTab from './FleetAnomaliesTab';
import FleetSettingsTab from './FleetSettingsTab';

const VEHICLE_TYPES = ['CAR', 'PICKUP', 'MOTORCYCLE', 'TRUCK', 'VAN', 'OTHER'];
const MAINTENANCE_TYPES = ['ROUTINE_SERVICE', 'REPAIR', 'INSPECTION', 'TIRE_CHANGE', 'OTHER'];

const statusVariant = (status: string): 'default' | 'success' | 'warning' | 'danger' => {
  switch (status) {
    case 'ACTIVE': return 'success';
    case 'IN_MAINTENANCE': return 'warning';
    case 'DISPOSED': case 'INACTIVE': return 'danger';
    default: return 'default';
  }
};

export default function FleetPage() {
  const t = useT();
  const { user } = useAuthStore();
  const calendar = useUIStore((s) => s.calendar);
  const setCalendar = useUIStore((s) => s.setCalendar);

  const canManage = can(user?.permissions, 'fleet.manage');
  const canAssign = can(user?.permissions, 'fleet.assign');
  const canFuelManage = can(user?.permissions, 'fleet.fuel.manage', 'fleet.manage');
  const canFuelApprove = can(user?.permissions, 'fleet.fuel.approve', 'fleet.manage');
  const canFuelOverride = can(user?.permissions, 'fleet.fuel.override', 'fleet.manage');
  const canSettingsManage = can(user?.permissions, 'fleet.settings.manage', 'fleet.manage');

  const [tab, setTab] = useState('vehicles');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [vehicles, setVehicles] = useState<FleetVehicle[]>([]);
  const [drivers, setDrivers] = useState<FleetDriver[]>([]);
  const [assignments, setAssignments] = useState<FleetAssignment[]>([]);
  const [maintenance, setMaintenance] = useState<FleetMaintenance[]>([]);
  const [vehicleModal, setVehicleModal] = useState(false);
  const [driverModal, setDriverModal] = useState(false);
  const [assignModal, setAssignModal] = useState(false);
  const [maintenanceModal, setMaintenanceModal] = useState(false);
  const [editVehicle, setEditVehicle] = useState<FleetVehicle | null>(null);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');

  const [form, setForm] = useState<Record<string, string>>({});
  const [editForm, setEditForm] = useState<Record<string, string>>({});
  const setF = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const setEF = (k: string, v: string) => setEditForm((f) => ({ ...f, [k]: v }));

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = search.trim() ? { q: search.trim() } : {};
      const [v, d, a, m] = await Promise.all([
        fleetApi.vehicles(params), fleetApi.drivers(params), fleetApi.assignments({ current: 'true' }), fleetApi.maintenance({}),
      ]);
      setVehicles(unwrap(v) || []);
      setDrivers(unwrap(d) || []);
      setAssignments(unwrap(a) || []);
      setMaintenance(unwrap(m) || []);
      setError(null);
    } catch (e) {
      setError(errOf(e, t('fleetErrorLoad')));
    } finally {
      setLoading(false);
    }
  }, [search, t]);

  useEffect(() => { loadAll(); }, [loadAll]);

  const refreshAfter = (op: () => Promise<unknown>, message: string) => op().then(() => {
    setNotice(message);
    return loadAll();
  });

  const addVehicle = async () => {
    setBusy(true); setError(null);
    try {
      const payload: Record<string, unknown> = { ...form };
      if (form.year) payload.year = Number(form.year);
      if (form.tankCapacity) payload.tankCapacity = Number(form.tankCapacity);
      if (form.baselineKmPerL) payload.baselineKmPerL = Number(form.baselineKmPerL);
      if (form.currentOdometer) payload.currentOdometer = Number(form.currentOdometer);
      await refreshAfter(() => fleetApi.createVehicle(payload), t('fleetVehicleAdded'));
      setVehicleModal(false); setForm({});
    } catch (e) { setError(errOf(e, t('fleetErrorAddVehicle'))); }
    finally { setBusy(false); }
  };

  const openEditVehicle = (v: FleetVehicle) => {
    setEditVehicle(v);
    setEditForm({
      tankCapacity: v.tankCapacity != null ? String(v.tankCapacity) : '',
      baselineKmPerL: v.baselineKmPerL != null ? String(v.baselineKmPerL) : '',
      currentOdometer: v.currentOdometer != null ? String(v.currentOdometer) : '',
      vin: v.vin || '',
      notes: v.notes || '',
    });
  };

  const saveVehicle = async () => {
    if (!editVehicle) return;
    setBusy(true); setError(null);
    try {
      const payload: Record<string, unknown> = {
        vin: editForm.vin || undefined,
        notes: editForm.notes || undefined,
      };
      if (editForm.tankCapacity !== '') payload.tankCapacity = Number(editForm.tankCapacity);
      if (editForm.baselineKmPerL !== '') payload.baselineKmPerL = Number(editForm.baselineKmPerL);
      if (editForm.currentOdometer !== '') payload.currentOdometer = Number(editForm.currentOdometer);
      await refreshAfter(() => fleetApi.updateVehicle(editVehicle._id, payload), t('fleetVehicleUpdated'));
      setEditVehicle(null);
    } catch (e) { setError(errOf(e, t('fleetErrorEditVehicle'))); }
    finally { setBusy(false); }
  };

  const addDriver = async () => {
    setBusy(true); setError(null);
    try { await refreshAfter(() => fleetApi.createDriver(form), t('fleetDriverAdded')); setDriverModal(false); setForm({}); }
    catch (e) { setError(errOf(e, t('fleetErrorAddDriver'))); }
    finally { setBusy(false); }
  };

  const addAssignment = async () => {
    setBusy(true); setError(null);
    try { await refreshAfter(() => fleetApi.createAssignment(form), t('fleetAssignmentAdded')); setAssignModal(false); setForm({}); }
    catch (e) { setError(errOf(e, t('fleetErrorAssign'))); }
    finally { setBusy(false); }
  };

  const endAssignment = async (id: string) => {
    setBusy(true); setError(null);
    try { await refreshAfter(() => fleetApi.endAssignment(id), t('fleetAssignmentEnded')); }
    catch (e) { setError(errOf(e, t('fleetErrorEndAssignment'))); }
    finally { setBusy(false); }
  };

  const scheduleMaintenance = async () => {
    setBusy(true); setError(null);
    try { await refreshAfter(() => fleetApi.createMaintenance(form), t('fleetMaintenanceAdded')); setMaintenanceModal(false); setForm({}); }
    catch (e) { setError(errOf(e, t('fleetErrorMaintenance'))); }
    finally { setBusy(false); }
  };

  const completeMaintenance = async (id: string) => {
    setBusy(true); setError(null);
    try { await refreshAfter(() => fleetApi.updateMaintenance(id, { status: 'COMPLETED', completedDate: new Date().toISOString() }), t('fleetMaintenanceCompleted')); }
    catch (e) { setError(errOf(e, t('fleetErrorCompleteMaintenance'))); }
    finally { setBusy(false); }
  };

  const scanExpiry = async () => {
    setBusy(true); setError(null);
    try {
      const r = await fleetApi.scanExpiry();
      const data = unwrap(r);
      setNotice(t('fleetExpiryDone', { count: data?.notified ?? 0 }));
    } catch (e) { setError(errOf(e, t('fleetErrorExpiry'))); }
    finally { setBusy(false); }
  };

  const driverName = (d: FleetDriver) => {
    const emp = typeof d.employeeId === 'object' ? d.employeeId : null;
    return emp ? `${fullName(emp)} (${emp.employeeCode})` : String(d.employeeId);
  };

  const clearMessages = () => { setError(null); setNotice(null); };

  return (
    <div className="p-3 sm:p-6 space-y-5">
      <PageHeader
        title={t('moduleFleet')}
        subtitle={t('moduleFleetSub')}
        action={(
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-xl border border-line bg-surface p-0.5" role="group" aria-label={t('fleetCalendar')}>
              <button
                type="button"
                onClick={() => setCalendar('gregorian')}
                aria-pressed={calendar === 'gregorian'}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg ${calendar === 'gregorian' ? 'bg-primary-600 text-white' : 'text-muted hover:text-ink'}`}
              >
                {t('fleetCalendarGregorian')}
              </button>
              <button
                type="button"
                onClick={() => setCalendar('ethiopian')}
                aria-pressed={calendar === 'ethiopian'}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg ${calendar === 'ethiopian' ? 'bg-primary-600 text-white' : 'text-muted hover:text-ink'}`}
              >
                {t('fleetCalendarEthiopian')}
              </button>
            </div>
            {canManage && <Button onClick={() => { clearMessages(); setForm({}); setVehicleModal(true); }}><Plus size={14} />{t('fleetAddVehicle')}</Button>}
            {canManage && <Button variant="outline" onClick={() => { clearMessages(); setForm({}); setDriverModal(true); }}><Plus size={14} />{t('fleetAddDriver')}</Button>}
            {canAssign && <Button variant="outline" onClick={() => { clearMessages(); setForm({}); setAssignModal(true); }}><Plus size={14} />{t('fleetAssignVehicle')}</Button>}
            {canManage && <Button variant="outline" onClick={() => { clearMessages(); setForm({}); setMaintenanceModal(true); }}><CalendarClock size={14} />{t('fleetAddMaintenance')}</Button>}
            {canManage && <Button variant="outline" onClick={scanExpiry} disabled={busy}><AlertTriangle size={14} />{t('fleetScanExpiry')}</Button>}
          </div>
        )}
      />

      {error && <div className="rounded-xl border border-danger-line bg-danger-subtle px-4 py-3 text-sm text-danger-text">{error}</div>}
      {notice && <div className="rounded-xl border border-success-line bg-success-subtle px-4 py-3 text-sm text-success-text">{notice}</div>}

      <Tabs
        className="overflow-x-auto"
        tabs={[
          { key: 'vehicles', label: `${t('fleetVehicles')} (${vehicles.length})` },
          { key: 'assignments', label: `${t('fleetAssignments')} (${assignments.length})` },
          { key: 'maintenance', label: `${t('fleetMaintenance')} (${maintenance.length})` },
          { key: 'drivers', label: `${t('fleetDrivers')} (${drivers.length})` },
          { key: 'fuel', label: t('fleetFuel') },
          { key: 'anomalies', label: t('fleetAnomalies') },
          { key: 'settings', label: t('fleetSettings') },
        ]}
        active={tab}
        onChange={(key) => { clearMessages(); setTab(key); }}
      />

      {(tab === 'vehicles' || tab === 'assignments' || tab === 'maintenance' || tab === 'drivers') && (
        <input
          className="v-input max-w-xs"
          placeholder={t('fleetSearchPlaceholder')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      )}

      {tab === 'fuel' && (
        <FleetFuelTab
          vehicles={vehicles}
          drivers={drivers}
          assignments={assignments}
          canManage={canFuelManage}
          canApprove={canFuelApprove}
          canOverride={canFuelOverride}
          onNotice={setNotice}
          onError={setError}
          onOpenAnomalies={() => { clearMessages(); setTab('anomalies'); }}
        />
      )}

      {tab === 'anomalies' && (
        <FleetAnomaliesTab vehicles={vehicles} canApprove={canFuelApprove} onNotice={setNotice} />
      )}

      {tab === 'settings' && (
        <FleetSettingsTab canEdit={canSettingsManage} onNotice={setNotice} onError={setError} />
      )}

      {tab !== 'fuel' && tab !== 'anomalies' && tab !== 'settings' && (
        loading ? <LoadingSpinner /> : (
          <>
            {tab === 'vehicles' && (vehicles.length === 0 ? <EmptyState title={t('fleetNoVehicles')} description={t('fleetNoVehiclesHint')} /> : (
              <Card padding={false} className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wide text-subtext">
                    <th className="px-4 py-3">{t('fleetPlate')}</th>
                    <th className="px-4 py-3">{t('fleetType')}</th>
                    <th className="px-4 py-3">{t('fleetStatus')}</th>
                    <th className="px-4 py-3 hidden md:table-cell">{t('fleetSite')}</th>
                    <th className="px-4 py-3 text-right">{t('fleetOdometer')}</th>
                    <th className="px-4 py-3 hidden lg:table-cell">{t('fleetModel')}</th>
                    <th className="px-4 py-3 text-right hidden lg:table-cell">{t('fleetTankCapacity')}</th>
                    <th className="px-4 py-3 text-right hidden xl:table-cell">{t('fleetBaselineKmPerL')}</th>
                    {canManage && <th className="px-4 py-3 text-right">{t('actions')}</th>}
                  </tr></thead>
                  <tbody>
                    {vehicles.map((v) => (
                      <tr key={v._id} className="border-b border-line last:border-0 hover:bg-subtle/50">
                        <td className="px-4 py-3 font-medium text-ink">{v.plateNumber}</td>
                        <td className="px-4 py-3 text-muted">{v.vehicleType}</td>
                        <td className="px-4 py-3"><Badge variant={statusVariant(v.status)}>{v.status}</Badge></td>
                        <td className="px-4 py-3 text-muted hidden md:table-cell">{v.assignedSiteId && typeof v.assignedSiteId === 'object' ? v.assignedSiteId.siteName : '—'}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{Number(v.currentOdometer ?? 0).toLocaleString()} km</td>
                        <td className="px-4 py-3 text-muted hidden lg:table-cell">{v.make} {v.modelName || v.model}{v.year ? ` · ${v.year}` : ''}</td>
                        <td className="px-4 py-3 text-right tabular-nums hidden lg:table-cell">{v.tankCapacity ? `${v.tankCapacity} L` : '—'}</td>
                        <td className="px-4 py-3 text-right tabular-nums hidden xl:table-cell">{v.baselineKmPerL ? `${v.baselineKmPerL} km/L` : '—'}</td>
                        {canManage && (
                          <td className="px-4 py-3 text-right">
                            <Button variant="outline" size="sm" onClick={() => openEditVehicle(v)} title={t('fleetEditVehicle')}>
                              <Pencil size={12} />
                            </Button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            ))}

            {tab === 'assignments' && (assignments.length === 0 ? <EmptyState title={t('fleetNoAssignments')} description={t('fleetNoAssignmentsHint')} /> : (
              <Card padding={false} className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wide text-subtext">
                    <th className="px-4 py-3">{t('fleetVehicle')}</th><th className="px-4 py-3">{t('fleetDriver')}</th><th className="px-4 py-3">{t('fleetPurpose')}</th>
                    <th className="px-4 py-3">{t('fleetEffectiveFrom')}</th><th className="px-4 py-3 text-right">{t('actions')}</th>
                  </tr></thead>
                  <tbody>
                    {assignments.map((a) => {
                      const v = typeof a.vehicleId === 'object' ? a.vehicleId : null;
                      const d = typeof a.driverId === 'object' ? a.driverId : null;
                      const emp = d && typeof d.employeeId === 'object' ? d.employeeId : null;
                      return (
                        <tr key={a._id} className="border-b border-line last:border-0 hover:bg-subtle/50">
                          <td className="px-4 py-3 font-medium text-ink">{v?.plateNumber || (a.vehicleId as string)}</td>
                          <td className="px-4 py-3 text-muted">{d && emp ? `${fullName(emp)} (${emp.employeeCode})` : (a.driverId as string)}</td>
                          <td className="px-4 py-3 text-muted">{a.purpose || '—'}</td>
                          <td className="px-4 py-3 text-muted">{formatDisplayDate(a.effectiveFrom)}</td>
                          <td className="px-4 py-3 text-right">
                            {canAssign && <Button variant="outline" size="sm" disabled={busy} onClick={() => endAssignment(a._id)}>{t('fleetEndAssignment')}</Button>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </Card>
            ))}

            {tab === 'maintenance' && (maintenance.length === 0 ? <EmptyState title={t('fleetNoMaintenance')} description={t('fleetNoMaintenanceHint')} /> : (
              <Card padding={false} className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wide text-subtext">
                    <th className="px-4 py-3">{t('fleetVehicle')}</th><th className="px-4 py-3">{t('fleetType')}</th><th className="px-4 py-3">{t('fleetStatus')}</th>
                    <th className="px-4 py-3">{t('fleetScheduled')}</th><th className="px-4 py-3 text-right">{t('actions')}</th>
                  </tr></thead>
                  <tbody>
                    {maintenance.map((m) => {
                      const v = typeof m.vehicleId === 'object' ? m.vehicleId : null;
                      return (
                        <tr key={m._id} className="border-b border-line last:border-0 hover:bg-subtle/50">
                          <td className="px-4 py-3 font-medium text-ink">{v?.plateNumber || (m.vehicleId as string)}</td>
                          <td className="px-4 py-3 text-muted">{m.maintenanceType}</td>
                          <td className="px-4 py-3"><Badge variant={m.status === 'COMPLETED' ? 'success' : m.status === 'SCHEDULED' ? 'info' : 'warning'}>{m.status}</Badge></td>
                          <td className="px-4 py-3 text-muted">{m.scheduledDate ? new Date(m.scheduledDate).toLocaleDateString() : '—'}</td>
                          <td className="px-4 py-3 text-right">
                            {canManage && m.status === 'SCHEDULED' && (
                              <Button variant="outline" size="sm" disabled={busy} onClick={() => completeMaintenance(m._id)}>
                                <Wrench size={12} />{t('fleetCompleteMaintenance')}
                              </Button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </Card>
            ))}

            {tab === 'drivers' && (drivers.length === 0 ? <EmptyState title={t('fleetNoDrivers')} description={t('fleetNoDriversHint')} /> : (
              <Card padding={false} className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wide text-subtext">
                    <th className="px-4 py-3">{t('employee')}</th><th className="px-4 py-3">{t('fleetLicense')}</th><th className="px-4 py-3">{t('fleetAvailable')}</th>
                    <th className="px-4 py-3">{t('fleetLicenseExpiry')}</th>
                  </tr></thead>
                  <tbody>
                    {drivers.map((d) => (
                      <tr key={d._id} className="border-b border-line last:border-0 hover:bg-subtle/50">
                        <td className="px-4 py-3 font-medium text-ink">{driverName(d)}</td>
                        <td className="px-4 py-3 text-muted">{d.licenseNumber}{d.licenseType ? ` · ${d.licenseType}` : ''}</td>
                        <td className="px-4 py-3"><Badge variant={d.isAvailable ? 'success' : 'warning'}>{d.isAvailable ? t('fleetAvailable') : t('fleetAssigned')}</Badge></td>
                        <td className="px-4 py-3 text-muted">{d.licenseExpiry ? new Date(d.licenseExpiry).toLocaleDateString() : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            ))}
          </>
        )
      )}

      {/* Add vehicle */}
      <Modal open={vehicleModal} onClose={() => !busy && setVehicleModal(false)} title={t('fleetAddVehicle')} size="lg">
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input label={t('fleetPlateNumber')} value={form.plateNumber || ''} onChange={(e) => setF('plateNumber', e.target.value)} placeholder="AA-12345" />
            <Input label={t('fleetMake')} value={form.make || ''} onChange={(e) => setF('make', e.target.value)} placeholder="Toyota" />
            <Input label={t('fleetModelLabel')} value={form.model || ''} onChange={(e) => setF('model', e.target.value)} placeholder="Corolla" />
            <LabeledSelect label={t('fleetType')} value={form.vehicleType || ''} onChange={(e) => setF('vehicleType', e.target.value)}>
              <option value="">{t('fleetSelectType')}</option>
              {VEHICLE_TYPES.map((vt) => <option key={vt} value={vt}>{vt}</option>)}
            </LabeledSelect>
            <Input label={t('fleetYear')} type="number" value={form.year || ''} onChange={(e) => setF('year', e.target.value)} />
            <Input label={t('fleetColor')} value={form.color || ''} onChange={(e) => setF('color', e.target.value)} />
            <Input label={t('fleetTankCapacity')} type="number" step="0.1" min="0" value={form.tankCapacity || ''} onChange={(e) => setF('tankCapacity', e.target.value)} />
            <Input label={t('fleetBaselineKmPerL')} type="number" step="0.01" min="0" value={form.baselineKmPerL || ''} onChange={(e) => setF('baselineKmPerL', e.target.value)} />
            <Input label={t('fleetVin')} value={form.vin || ''} onChange={(e) => setF('vin', e.target.value)} />
            <Input label={t('fleetOdometer')} type="number" min="0" value={form.currentOdometer || ''} onChange={(e) => setF('currentOdometer', e.target.value)} />
          </div>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted">{t('fleetNotes')}</span>
            <textarea className="v-input w-full min-h-[60px]" value={form.notes || ''} onChange={(e) => setF('notes', e.target.value)} />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" disabled={busy} onClick={() => setVehicleModal(false)}>{t('cancel')}</Button>
            <Button disabled={busy || !form.plateNumber || !form.make || !form.model || !form.vehicleType} onClick={addVehicle}>{busy ? t('saving') : t('save')}</Button>
          </div>
        </div>
      </Modal>

      {/* Edit vehicle fuel fields */}
      <Modal open={!!editVehicle} onClose={() => !busy && setEditVehicle(null)} title={t('fleetEditVehicle')} size="md">
        {editVehicle && (
          <div className="space-y-3">
            <p className="text-sm font-medium text-ink">{editVehicle.plateNumber} · {editVehicle.make} {editVehicle.modelName || editVehicle.model}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input label={t('fleetTankCapacity')} type="number" step="0.1" min="0" value={editForm.tankCapacity || ''} onChange={(e) => setEF('tankCapacity', e.target.value)} />
              <Input label={t('fleetBaselineKmPerL')} type="number" step="0.01" min="0" value={editForm.baselineKmPerL || ''} onChange={(e) => setEF('baselineKmPerL', e.target.value)} />
              <Input label={t('fleetOdometer')} type="number" min="0" value={editForm.currentOdometer || ''} onChange={(e) => setEF('currentOdometer', e.target.value)} />
              <Input label={t('fleetVin')} value={editForm.vin || ''} onChange={(e) => setEF('vin', e.target.value)} />
            </div>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-muted">{t('fleetNotes')}</span>
              <textarea className="v-input w-full min-h-[60px]" value={editForm.notes || ''} onChange={(e) => setEF('notes', e.target.value)} />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" disabled={busy} onClick={() => setEditVehicle(null)}>{t('cancel')}</Button>
              <Button disabled={busy} onClick={saveVehicle}>{busy ? t('saving') : t('save')}</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Register driver */}
      <Modal open={driverModal} onClose={() => !busy && setDriverModal(false)} title={t('fleetAddDriver')}>
        <div className="space-y-3">
          <Input label={t('employeeId')} value={form.employeeId || ''} onChange={(e) => setF('employeeId', e.target.value)} placeholder="Mongo ObjectId of an ACTIVE employee" />
          <Input label={t('fleetLicense')} value={form.licenseNumber || ''} onChange={(e) => setF('licenseNumber', e.target.value)} />
          <Input label={t('fleetType')} value={form.licenseType || ''} onChange={(e) => setF('licenseType', e.target.value)} />
          <Input label={t('fleetLicenseExpiry')} type="date" value={form.licenseExpiry || ''} onChange={(e) => setF('licenseExpiry', e.target.value)} />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" disabled={busy} onClick={() => setDriverModal(false)}>{t('cancel')}</Button>
            <Button disabled={busy || !form.employeeId || !form.licenseNumber} onClick={addDriver}>{busy ? t('saving') : t('fleetAddDriver')}</Button>
          </div>
        </div>
      </Modal>

      {/* Assign vehicle */}
      <Modal open={assignModal} onClose={() => !busy && setAssignModal(false)} title={t('fleetAssignVehicle')}>
        <div className="space-y-3">
          <LabeledSelect label={t('fleetVehicle')} value={form.vehicleId || ''} onChange={(e) => setF('vehicleId', e.target.value)}>
            <option value="">{t('fleetSelectVehicle')}</option>
            {vehicles.filter((v) => v.status === 'ACTIVE').map((v) => <option key={v._id} value={v._id}>{v.plateNumber} — {v.make} {v.modelName || v.model}</option>)}
          </LabeledSelect>
          <LabeledSelect label={t('fleetDriver')} value={form.driverId || ''} onChange={(e) => setF('driverId', e.target.value)}>
            <option value="">{t('fleetSelectDriver')}</option>
            {drivers.filter((d) => d.isAvailable).map((d) => <option key={d._id} value={d._id}>{driverName(d)}</option>)}
          </LabeledSelect>
          <Input label={t('fleetPurpose')} value={form.purpose || ''} onChange={(e) => setF('purpose', e.target.value)} placeholder={t('fleetPurposePlaceholder')} />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" disabled={busy} onClick={() => setAssignModal(false)}>{t('cancel')}</Button>
            <Button disabled={busy || !form.vehicleId || !form.driverId} onClick={addAssignment}>{busy ? t('saving') : t('fleetAssignVehicle')}</Button>
          </div>
        </div>
      </Modal>

      {/* Schedule maintenance */}
      <Modal open={maintenanceModal} onClose={() => !busy && setMaintenanceModal(false)} title={t('fleetAddMaintenance')}>
        <div className="space-y-3">
          <LabeledSelect label={t('fleetVehicle')} value={form.vehicleId || ''} onChange={(e) => setF('vehicleId', e.target.value)}>
            <option value="">{t('fleetSelectVehicle')}</option>
            {vehicles.map((v) => <option key={v._id} value={v._id}>{v.plateNumber} — {v.make} {v.modelName || v.model}</option>)}
          </LabeledSelect>
          <LabeledSelect label={t('fleetMaintenanceType')} value={form.maintenanceType || ''} onChange={(e) => setF('maintenanceType', e.target.value)}>
            <option value="">{t('fleetSelectType')}</option>
            {MAINTENANCE_TYPES.map((mt) => <option key={mt} value={mt}>{mt}</option>)}
          </LabeledSelect>
          <Input label={t('fleetScheduledDate')} type="date" value={form.scheduledDate || ''} onChange={(e) => setF('scheduledDate', e.target.value)} />
          <Input label={t('fleetServiceCenter')} value={form.serviceCenter || ''} onChange={(e) => setF('serviceCenter', e.target.value)} />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" disabled={busy} onClick={() => setMaintenanceModal(false)}>{t('cancel')}</Button>
            <Button disabled={busy || !form.vehicleId || !form.maintenanceType} onClick={scheduleMaintenance}>{busy ? t('saving') : t('fleetAddMaintenance')}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export { fleetApi, errOf };

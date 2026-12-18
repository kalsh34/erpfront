import { useCallback, useEffect, useState } from 'react';
import { Plus, RefreshCw, RotateCcw, Save, Trash2, Pencil } from 'lucide-react';
import { Badge, Button, Card, EmptyState, LoadingSpinner, Modal } from '../../components/ui';
import { useT } from '../../i18n';
import { dateOnly, todayYmd } from '../../lib/dates';
import { FleetDateDisplay, FleetDateInput } from './FleetDate';
import { Input, LabeledSelect } from './uiBits';
import { fleetApi, unwrap, errOf, FleetFuelPrice, FleetSettings } from './fleetApi';

interface Props {
  canEdit: boolean;
  onNotice: (message: string) => void;
  onError: (message: string) => void;
}

interface SettingsForm {
  consumptionDisplay: string;
  fuelTypes: string;
  paymentMethods: string;
  totalToleranceAmount: string;
  totalTolerancePercent: string;
  receiptRequiredAbove: string;
  duplicateFillWindowHours: string;
  baselineWorsePercent: string;
  nearZeroDistanceKm: string;
  workingHoursStart: string;
  workingHoursEnd: string;
}

const DEFAULT_FORM: SettingsForm = {
  consumptionDisplay: 'BOTH',
  fuelTypes: 'BENZINE, DIESEL',
  paymentMethods: 'CASH, COUPON, CARD, CREDIT',
  totalToleranceAmount: '1',
  totalTolerancePercent: '0.5',
  receiptRequiredAbove: '1000',
  duplicateFillWindowHours: '12',
  baselineWorsePercent: '20',
  nearZeroDistanceKm: '1',
  workingHoursStart: '06:00',
  workingHoursEnd: '22:00',
};

function toForm(s: FleetSettings): SettingsForm {
  return {
    consumptionDisplay: s.consumptionDisplay || 'BOTH',
    fuelTypes: (s.fuelTypes || []).join(', '),
    paymentMethods: (s.paymentMethods || []).join(', '),
    totalToleranceAmount: String(s.totalToleranceAmount ?? 1),
    totalTolerancePercent: String(s.totalTolerancePercent ?? 0.5),
    receiptRequiredAbove: String(s.receiptRequiredAbove ?? 1000),
    duplicateFillWindowHours: String(s.duplicateFillWindowHours ?? 12),
    baselineWorsePercent: String(s.baselineWorsePercent ?? 20),
    nearZeroDistanceKm: String(s.nearZeroDistanceKm ?? 1),
    workingHoursStart: s.workingHoursStart || '06:00',
    workingHoursEnd: s.workingHoursEnd || '22:00',
  };
}

function splitList(value: string): string[] {
  return [...new Set(value.split(',').map((v) => v.trim().toUpperCase()).filter(Boolean))];
}

export default function FleetSettingsTab({ canEdit, onNotice, onError }: Props) {
  const t = useT();
  const [form, setForm] = useState<SettingsForm>(DEFAULT_FORM);
  const [prices, setPrices] = useState<FleetFuelPrice[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [priceModal, setPriceModal] = useState(false);
  const [editingPrice, setEditingPrice] = useState<FleetFuelPrice | null>(null);
  const [priceForm, setPriceForm] = useState<Record<string, string>>({});
  const [priceError, setPriceError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, p] = await Promise.all([fleetApi.settings(), fleetApi.prices()]);
      const settings = unwrap(s) as FleetSettings;
      setForm(toForm(settings));
      setPrices(unwrap(p) || []);
      setError(null);
    } catch (e) {
      setError(errOf(e, t('fleetFuelSettingsLoadError')));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { load(); }, [load]);

  const setF = (key: keyof SettingsForm, value: string) => setForm((f) => ({ ...f, [key]: value }));

  const validate = (): string | null => {
    if (!splitList(form.fuelTypes).length) return t('fleetFuelSettingsFuelTypesRequired');
    if (!splitList(form.paymentMethods).length) return t('fleetFuelSettingsPaymentMethodsRequired');
    const numbers: Array<[string, string]> = [
      [form.totalToleranceAmount, 'totalToleranceAmount'],
      [form.totalTolerancePercent, 'totalTolerancePercent'],
      [form.receiptRequiredAbove, 'receiptRequiredAbove'],
      [form.duplicateFillWindowHours, 'duplicateFillWindowHours'],
      [form.baselineWorsePercent, 'baselineWorsePercent'],
      [form.nearZeroDistanceKm, 'nearZeroDistanceKm'],
    ];
    for (const [value] of numbers) {
      const n = Number(value);
      if (!Number.isFinite(n) || n < 0) return t('fleetFuelSettingsInvalidNumber');
    }
    const timeRe = /^([01]\d|2[0-3]):[0-5]\d$/;
    if (!timeRe.test(form.workingHoursStart) || !timeRe.test(form.workingHoursEnd)) return t('fleetFuelSettingsInvalidTime');
    if (form.workingHoursStart === form.workingHoursEnd) return t('fleetFuelSettingsInvalidRange');
    return null;
  };

  const save = async () => {
    const validation = validate();
    if (validation) { setFormError(validation); return; }
    setSaving(true);
    setFormError(null);
    try {
      const payload = {
        consumptionDisplay: form.consumptionDisplay,
        fuelTypes: splitList(form.fuelTypes),
        paymentMethods: splitList(form.paymentMethods),
        totalToleranceAmount: Number(form.totalToleranceAmount),
        totalTolerancePercent: Number(form.totalTolerancePercent),
        receiptRequiredAbove: Number(form.receiptRequiredAbove),
        duplicateFillWindowHours: Number(form.duplicateFillWindowHours),
        baselineWorsePercent: Number(form.baselineWorsePercent),
        nearZeroDistanceKm: Number(form.nearZeroDistanceKm),
        workingHoursStart: form.workingHoursStart,
        workingHoursEnd: form.workingHoursEnd,
      };
      const res = await fleetApi.updateSettings(payload);
      const updated = unwrap(res) as FleetSettings;
      setForm(toForm(updated));
      onNotice(t('fleetFuelSettingsSaved'));
    } catch (e) {
      setFormError(errOf(e, t('fleetFuelSettingsSaveError')));
    } finally {
      setSaving(false);
    }
  };

  const reset = async () => {
    if (!window.confirm(t('fleetFuelSettingsResetConfirm'))) return;
    setSaving(true);
    setFormError(null);
    try {
      const res = await fleetApi.resetSettings();
      const updated = unwrap(res) as FleetSettings;
      setForm(toForm(updated));
      onNotice(t('fleetFuelSettingsResetDone'));
    } catch (e) {
      onError(errOf(e, t('fleetFuelSettingsResetError')));
    } finally {
      setSaving(false);
    }
  };

  const openAddPrice = () => {
    setEditingPrice(null);
    setPriceForm({
      fuelType: splitList(form.fuelTypes)[0] || 'BENZINE',
      pricePerLiter: '',
      effectiveFrom: todayYmd(),
    });
    setPriceError(null);
    setPriceModal(true);
  };

  const openEditPrice = (price: FleetFuelPrice) => {
    setEditingPrice(price);
    setPriceForm({
      fuelType: price.fuelType,
      pricePerLiter: String(price.pricePerLiter),
      effectiveFrom: dateOnly(price.effectiveFrom),
    });
    setPriceError(null);
    setPriceModal(true);
  };

  const savePrice = async () => {
    if (!priceForm.fuelType) { setPriceError(t('fleetFuelPriceTypeRequired')); return; }
    if (!priceForm.effectiveFrom) { setPriceError(t('fleetFuelPriceDateRequired')); return; }
    const value = Number(priceForm.pricePerLiter);
    if (!Number.isFinite(value) || value <= 0) { setPriceError(t('fleetFuelPriceValueRequired')); return; }
    setBusy(true);
    setPriceError(null);
    try {
      const payload = {
        fuelType: priceForm.fuelType,
        pricePerLiter: value,
        effectiveFrom: priceForm.effectiveFrom,
      };
      if (editingPrice) await fleetApi.updatePrice(editingPrice._id, payload);
      else await fleetApi.createPrice(payload);
      setPriceModal(false);
      onNotice(t('fleetFuelPriceSaved'));
      const p = await fleetApi.prices();
      setPrices(unwrap(p) || []);
    } catch (e) {
      setPriceError(errOf(e, t('fleetFuelErrorPrice')));
    } finally {
      setBusy(false);
    }
  };

  const removePrice = async (price: FleetFuelPrice) => {
    if (!window.confirm(t('fleetFuelDeletePriceConfirm'))) return;
    setBusy(true);
    try {
      await fleetApi.deletePrice(price._id);
      onNotice(t('fleetFuelPriceDeleted'));
      const p = await fleetApi.prices();
      setPrices(unwrap(p) || []);
    } catch (e) {
      onError(errOf(e, t('fleetFuelErrorPrice')));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingSpinner />;

  const fuelTypes = splitList(form.fuelTypes);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-ink">{t('fleetFuelSettingsTitle')}</h2>
          <p className="text-xs text-muted">{t('fleetFuelSettingsHint')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={load} disabled={loading}>
            <RefreshCw size={13} />{t('refresh')}
          </Button>
          {canEdit && (
            <>
              <Button variant="outline" size="sm" onClick={reset} disabled={saving}>
                <RotateCcw size={13} />{t('fleetFuelSettingsReset')}
              </Button>
              <Button size="sm" onClick={save} disabled={saving}>
                <Save size={13} />{saving ? t('saving') : t('save')}
              </Button>
            </>
          )}
        </div>
      </div>

      {error && <div className="rounded-xl border border-danger-line bg-danger-subtle px-4 py-3 text-sm text-danger-text">{error}</div>}
      {formError && <div className="rounded-xl border border-danger-line bg-danger-subtle px-4 py-3 text-sm text-danger-text">{formError}</div>}
      {!canEdit && <div className="rounded-xl border border-line bg-canvas px-4 py-3 text-sm text-muted">{t('readOnlyNotice')}</div>}

      <Card>
        <h3 className="mb-3 text-sm font-semibold text-ink">{t('fleetFuelSettingsAssumptions')}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <LabeledSelect label={t('fleetFuelConsumptionDisplay')} value={form.consumptionDisplay} onChange={(e) => setF('consumptionDisplay', e.target.value)} disabled={!canEdit}>
            <option value="BOTH">{t('fleetFuelDisplayBoth')}</option>
            <option value="KM_PER_L">{t('fleetFuelDisplayKmPerL')}</option>
            <option value="L_PER_100KM">{t('fleetFuelDisplayLPer100Km')}</option>
          </LabeledSelect>
          <Input label={t('fleetFuelTypes')} value={form.fuelTypes} onChange={(e) => setF('fuelTypes', e.target.value)} disabled={!canEdit} />
          <Input label={t('fleetFuelPaymentMethods')} value={form.paymentMethods} onChange={(e) => setF('paymentMethods', e.target.value)} disabled={!canEdit} />
          <div className="grid grid-cols-2 gap-2">
            <Input label={t('fleetFuelWorkStart')} type="time" value={form.workingHoursStart} onChange={(e) => setF('workingHoursStart', e.target.value)} disabled={!canEdit} />
            <Input label={t('fleetFuelWorkEnd')} type="time" value={form.workingHoursEnd} onChange={(e) => setF('workingHoursEnd', e.target.value)} disabled={!canEdit} />
          </div>
        </div>
      </Card>

      <Card>
        <h3 className="mb-3 text-sm font-semibold text-ink">{t('fleetFuelSettingsValidation')}</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Input label={t('fleetFuelToleranceAmount')} type="number" step="0.01" min="0" value={form.totalToleranceAmount} onChange={(e) => setF('totalToleranceAmount', e.target.value)} disabled={!canEdit} />
          <Input label={t('fleetFuelTolerancePercent')} type="number" step="0.01" min="0" value={form.totalTolerancePercent} onChange={(e) => setF('totalTolerancePercent', e.target.value)} disabled={!canEdit} />
          <Input label={t('fleetFuelReceiptAbove')} type="number" step="1" min="0" value={form.receiptRequiredAbove} onChange={(e) => setF('receiptRequiredAbove', e.target.value)} disabled={!canEdit} />
        </div>
      </Card>

      <Card>
        <h3 className="mb-3 text-sm font-semibold text-ink">{t('fleetFuelSettingsAnomaly')}</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Input label={t('fleetFuelDuplicateWindow')} type="number" step="1" min="0" value={form.duplicateFillWindowHours} onChange={(e) => setF('duplicateFillWindowHours', e.target.value)} disabled={!canEdit} />
          <Input label={t('fleetFuelBaselineWorse')} type="number" step="1" min="0" value={form.baselineWorsePercent} onChange={(e) => setF('baselineWorsePercent', e.target.value)} disabled={!canEdit} />
          <Input label={t('fleetFuelNearZeroKm')} type="number" step="0.1" min="0" value={form.nearZeroDistanceKm} onChange={(e) => setF('nearZeroDistanceKm', e.target.value)} disabled={!canEdit} />
        </div>
        <p className="mt-3 text-xs text-muted">{t('fleetFuelSettingsNote')}</p>
      </Card>

      <Card>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-ink">{t('fleetFuelPriceMaster')}</h3>
            <p className="text-xs text-muted">{t('fleetFuelPriceMasterHint')}</p>
          </div>
          {canEdit && (
            <Button size="sm" onClick={openAddPrice}>
              <Plus size={14} />{t('fleetFuelAddPrice')}
            </Button>
          )}
        </div>
        {prices.length === 0 ? (
          <EmptyState title={t('fleetFuelNoPrices')} description={t('fleetFuelNoPricesHint')} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-subtext">
                  <th className="px-3 py-2">{t('fleetFuelPriceFuelType')}</th>
                  <th className="px-3 py-2 text-right">{t('fleetFuelPriceValue')}</th>
                  <th className="px-3 py-2">{t('fleetFuelPriceEffectiveFrom')}</th>
                  {canEdit && <th className="px-3 py-2 text-right">{t('actions')}</th>}
                </tr>
              </thead>
              <tbody>
                {prices.map((price) => (
                  <tr key={price._id} className="border-b border-line last:border-0">
                    <td className="px-3 py-2"><Badge variant="info">{price.fuelType}</Badge></td>
                    <td className="px-3 py-2 text-right tabular-nums">{Number(price.pricePerLiter).toFixed(2)} ETB</td>
                    <td className="px-3 py-2 text-muted"><FleetDateDisplay value={price.effectiveFrom} /></td>
                    {canEdit && (
                      <td className="px-3 py-2">
                        <div className="flex justify-end gap-1">
                          <Button variant="outline" size="sm" onClick={() => openEditPrice(price)} disabled={busy} title={t('edit')}><Pencil size={12} /></Button>
                          <Button variant="outline" size="sm" onClick={() => removePrice(price)} disabled={busy} title={t('delete')}><Trash2 size={12} /></Button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={priceModal} onClose={() => !busy && setPriceModal(false)} title={editingPrice ? t('fleetFuelPriceUpdate') : t('fleetFuelPriceCreate')} size="md">
        <div className="space-y-3">
          {priceError && <div className="rounded-xl border border-danger-line bg-danger-subtle px-3 py-2 text-sm text-danger-text">{priceError}</div>}
          <LabeledSelect label={t('fleetFuelPriceFuelType')} value={priceForm.fuelType || ''} onChange={(e) => setPriceForm((f) => ({ ...f, fuelType: e.target.value }))}>
            <option value="">{t('fleetFuelPriceSelectType')}</option>
            {fuelTypes.map((ft) => <option key={ft} value={ft}>{ft}</option>)}
          </LabeledSelect>
          <Input label={t('fleetFuelPricePerLiter')} type="number" step="0.01" min="0" value={priceForm.pricePerLiter || ''} onChange={(e) => setPriceForm((f) => ({ ...f, pricePerLiter: e.target.value }))} />
          <FleetDateInput label={t('fleetFuelEffectiveFrom')} value={priceForm.effectiveFrom || ''} onChange={(v) => setPriceForm((f) => ({ ...f, effectiveFrom: v }))} required />
          <p className="text-xs text-muted">{t('fleetFuelPriceEffectiveHint')}</p>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" disabled={busy} onClick={() => setPriceModal(false)}>{t('cancel')}</Button>
            <Button disabled={busy} onClick={savePrice}>{busy ? t('saving') : t('save')}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

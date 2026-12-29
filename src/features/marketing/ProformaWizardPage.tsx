import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Plus, Trash2, Printer, Save, Send, Check } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { FormField } from '../../components/ui/FormField';
import { Select } from '../../components/ui/Select';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { DateInput } from '../../components/ui/CalendarDate';
import { marketing, apiError } from './api';
import { useCan } from '../../stores/authStore';
import { printProforma } from './proformaDocument';
import {
  asCompany,
  asSite,
  BILLING_LABELS,
  GENDER_LABELS,
  SHIFT_LABELS,
  STATUS_CLASSES,
  fmtMoney,
  type Proforma,
  type ProformaCompany,
  type ProformaItem,
  type ProformaSite,
  type ServiceRole,
} from './types';

interface LineRow {
  roleId: string;
  postsPerDay: string;
  unitRate: string;
}

const STEPS = ['Client & Site', 'Services', 'Review & Issue'];
const VAT_RATE = 0.15;
/** The same rounding as the server, so the page never shows another cent. */
const round2 = (n: number) => { if (!Number.isFinite(n)) return 0; if (Number.isInteger(n)) return n; const r = Number(`${Math.round(Number(`${n}e2`))}e-2`); return Number.isFinite(r) ? r : Math.round(n * 100) / 100; };
const day = (d?: string | null) => { if (!d) return ''; const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
interface ChargeRow { name: string; amount: string; vatApplicable: boolean }

const describe = (pattern: string) =>
  pattern === 'CONTINUOUS_24_48'
    ? '24 hours on duty / 48 hours rest (continuous 24/48 shift)'
    : pattern === 'DAY_SHIFT'
      ? 'day shift (12 hours per day)'
      : 'custom shift pattern';

export default function ProformaWizardPage() {
  const navigate = useNavigate();
  const { id: editId } = useParams();
  const mayIssue = useCan()('proforma.issue');

  const [step, setStep] = useState(1);
  const [companies, setCompanies] = useState<ProformaCompany[]>([]);
  const [roles, setRoles] = useState<ServiceRole[]>([]);
  const [sites, setSites] = useState<ProformaSite[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [companyId, setCompanyId] = useState('');
  const [siteId, setSiteId] = useState('');
  const [lines, setLines] = useState<LineRow[]>([{ roleId: '', postsPerDay: '1', unitRate: '' }]);
  const [validityDays, setValidityDays] = useState('');
  const [currency, setCurrency] = useState('ETB');
  const [exchangeRate, setExchangeRate] = useState('');
  const [charges, setCharges] = useState<ChargeRow[]>([]);
  const [discount, setDiscount] = useState({ type: 'NONE', value: '', reason: '' });
  const [terms, setTerms] = useState({ contractMonths: '', startDate: '', billing: 'MONTHLY', paymentTerms: '', terms: '', internalNotes: '' });
  /** Terms left empty on a new proforma are filled in by the server from CRM settings. */
  const [termsTouched, setTermsTouched] = useState<Record<string, boolean>>({});
  const [editing, setEditing] = useState<Proforma | null>(null);
  const [shiftNote, setShiftNote] = useState('');
  const [noteEdited, setNoteEdited] = useState(false);
  const [notes, setNotes] = useState('');
  const [deliveryEmailPdf, setDeliveryEmailPdf] = useState(false);
  const [deliveryHardCopy, setDeliveryHardCopy] = useState(false);
  const [busy, setBusy] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const [companyResult, roleResult] = await Promise.all([
          marketing.companies.list({ status: 'ACTIVE', limit: 100 }),
          marketing.roles.list({ activeOnly: 'true' }),
        ]);
        setRoles(roleResult.data);
        const list = companyResult.data;
        if (editId) {
          const p = await marketing.proformas.get(editId);
          if (p.status !== 'DRAFT') { navigate(`/marketing/proformas/${editId}`, { replace: true }); return; }
          const c = asCompany(p.companyId);
          if (c && !list.some((x) => x._id === c._id)) list.unshift(c);
          setEditing(p);
          setCompanyId(c?._id ?? String(p.companyId));
          setSiteId(asSite(p.siteId)?._id ?? String(p.siteId));
          setLines(p.items.map((i) => ({ roleId: String(i.roleId), postsPerDay: String(i.postsPerDay), unitRate: String(i.unitRate) })));
          setValidityDays(String(p.validityDays));
          setCurrency(p.currency || 'ETB');
          setExchangeRate(p.currency && p.currency !== 'ETB' ? String(p.exchangeRate) : '');
          setCharges((p.oneTimeCharges ?? []).map((x) => ({ name: x.name, amount: String(x.amount), vatApplicable: x.vatApplicable })));
          setDiscount({ type: p.discount?.type ?? 'NONE', value: p.discount?.value ? String(p.discount.value) : '', reason: p.discount?.reason ?? '' });
          setTerms({ contractMonths: p.contractMonths ? String(p.contractMonths) : '', startDate: day(p.startDate), billing: p.billing || 'MONTHLY', paymentTerms: p.paymentTerms ?? '', terms: p.terms ?? '', internalNotes: p.internalNotes ?? '' });
          setTermsTouched({ paymentTerms: true, terms: true });
          setShiftNote(p.shiftNote); setNoteEdited(true); setNotes(p.notes);
          setDeliveryEmailPdf(p.deliveryEmailPdf); setDeliveryHardCopy(p.deliveryHardCopy);
        }
        setCompanies(list);
      } catch (e) {
        setError(apiError(e));
      } finally {
        setLoading(false);
      }
    })();
  }, [editId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!companyId) {
      setSites([]);
      return;
    }
    (async () => {
      try {
        const result = await marketing.sites.list({ companyId, activeOnly: 'true' });
        setSites(result.data);
        setSiteId((current) => (result.data.some((s) => s._id === current) ? current : ''));
      } catch (e) {
        setError(apiError(e));
      }
    })();
  }, [companyId]);

  const company = useMemo(() => companies.find((c) => c._id === companyId) ?? null, [companies, companyId]);
  const site = useMemo(() => sites.find((s) => s._id === siteId) ?? null, [sites, siteId]);

  /** The catalogue is in birr; in another currency its price is converted at the rate typed here. */
  const fx = currency === 'ETB' ? 1 : Number(exchangeRate) || 0;
  const listRate = useCallback((role: ServiceRole) => (fx === 1 ? role.defaultMonthlyRate : fx > 1 ? round2(role.defaultMonthlyRate / fx) : 0), [fx]);
  const money = (n: number) => fmtMoney(n, currency);
  /** One entry per line, in the same order. Headcount = posts/day × role multiplier (never typed by the user). */
  const rowsPriced = useMemo(() => {
    return lines.map((line) => {
      const role = roles.find((r) => r._id === line.roleId);
      if (!role) return null;
      const posts = Number(line.postsPerDay) || 0;
      const rate = line.unitRate === '' || !role.allowRateOverride ? listRate(role) : Number(line.unitRate) || 0;
      const headcount = round2(posts * (role.multiplier || 0));
      return { role, postsPerDay: posts, unitRate: rate, totalHeadcount: headcount, lineTotal: round2(headcount * rate), vatApplicable: role.vatApplicable };
    });
  }, [lines, roles, listRate]);
  const priced = useMemo(() => rowsPriced.filter((row): row is NonNullable<typeof row> => row !== null), [rowsPriced]);

  const totals = useMemo(() => {
    const subtotal = round2(priced.reduce((s, p) => s + p.lineTotal, 0));
    const vatBase = round2(priced.reduce((s, p) => s + (p.vatApplicable ? p.lineTotal : 0), 0));
    const typed = Number(discount.value) || 0;
    const discountAmount = discount.type === 'PERCENT' ? round2((subtotal * typed) / 100) : discount.type === 'AMOUNT' ? round2(typed) : 0;
    const off = Math.min(discountAmount, subtotal);
    const vatAmount = round2(vatBase * (subtotal > 0 ? 1 - off / subtotal : 1) * VAT_RATE);
    const oneTimeSubtotal = round2(charges.reduce((s, c) => s + (Number(c.amount) || 0), 0));
    const oneTimeVat = round2(charges.reduce((s, c) => s + (c.vatApplicable ? Number(c.amount) || 0 : 0), 0) * VAT_RATE);
    return { subtotal, discountAmount, vatAmount, grandTotal: round2(subtotal - off + vatAmount), oneTimeSubtotal, oneTimeVat, oneTimeTotal: round2(oneTimeSubtotal + oneTimeVat) };
  }, [priced, discount, charges]);
  const discountOn = discount.type !== 'NONE' && Number(discount.value) > 0;
  const pickCurrency = (next: string) => { setCurrency(next); setExchangeRate(''); setLines((rows) => rows.map((r) => ({ ...r, unitRate: '' }))); };

  const generatedNote = useMemo(() => {
    if (!priced.length) return '';
    const rows = priced.map(
      (p) =>
        `${p.role.roleName} — ${p.postsPerDay} post${p.postsPerDay === 1 ? '' : 's'} per day; ${describe(p.role.shiftPattern)}.${
          p.role.restDaysRule ? ` ${p.role.restDaysRule}` : ''
        }`
    );
    const headcount = priced.reduce((s, p) => s + p.totalHeadcount, 0);
    return [
      ...rows,
      `Total headcount: ${Number(headcount.toFixed(2))} guard(s)/staff per month (posts per day × role multiplier).`,
      'Rates quoted are monthly and exclusive of VAT where VAT applies.',
    ].join('\n');
  }, [priced]);

  useEffect(() => {
    if (!noteEdited) setShiftNote(generatedNote);
  }, [generatedNote, noteEdited]);

  const setLine = (index: number, patch: Partial<LineRow>) =>
    setLines((rows) => rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  const chooseRole = (index: number, roleId: string) => {
    const role = roles.find((r) => r._id === roleId);
    setLine(index, { roleId, unitRate: role ? String(listRate(role) || '') : '' });
  };

  const addLine = () => setLines((rows) => [...rows, { roleId: '', postsPerDay: '1', unitRate: '' }]);
  const removeLine = (index: number) => setLines((rows) => rows.filter((_, i) => i !== index));

  const canProceed = useCallback(() => {
    if (step === 1) return !!(companyId && siteId);
    if (step === 2) return priced.length > 0 && priced.every((p) => p.postsPerDay > 0) && fx > 0 && (!discountOn || !!discount.reason.trim()) && totals.discountAmount <= totals.subtotal && charges.every((c) => c.name.trim() && c.amount !== '');
    return true;
  }, [step, companyId, siteId, priced, fx, discountOn, discount, totals, charges]);

  const buildItems = (): ProformaItem[] =>
    priced.map((p) => ({
      roleId: p.role._id,
      roleCode: p.role.roleCode,
      roleName: p.role.roleName,
      gender: p.role.gender,
      postsPerDay: p.postsPerDay,
      multiplier: p.role.multiplier,
      totalHeadcount: p.totalHeadcount,
      unitRate: p.unitRate,
      lineTotal: p.lineTotal,
      vatApplicable: p.vatApplicable,
      shiftPattern: p.role.shiftPattern,
      restDaysRule: p.role.restDaysRule,
    }));

  const save = async (issueNow: boolean) => {
    setBusy(issueNow ? 'issue' : 'draft');
    setError('');
    try {
      const body = {
        companyId,
        siteId,
        currency,
        exchangeRate: currency === 'ETB' ? 1 : Number(exchangeRate),
        oneTimeCharges: charges.map((c) => ({ name: c.name, amount: Number(c.amount), vatApplicable: c.vatApplicable })),
        discount: discountOn ? { type: discount.type, value: Number(discount.value), reason: discount.reason } : { type: 'NONE' },
        contractMonths: terms.contractMonths ? Number(terms.contractMonths) : null,
        startDate: terms.startDate || null,
        billing: terms.billing,
        internalNotes: terms.internalNotes,
        ...(termsTouched.paymentTerms ? { paymentTerms: terms.paymentTerms } : {}),
        ...(termsTouched.terms ? { terms: terms.terms } : {}),
        items: priced.map((p) => ({
          roleId: p.role._id,
          postsPerDay: p.postsPerDay,
          unitRate: p.unitRate,
        })),
        validityDays: validityDays ? Number(validityDays) : undefined,
        shiftNote,
        notes,
        deliveryEmailPdf,
        deliveryHardCopy,
      };
      const saved = editing ? await marketing.proformas.update(editing._id, body) : await marketing.proformas.create(body);
      if (issueNow) {
        try {
          await marketing.proformas.issue(saved._id);
        } catch (e) {
          // The draft is safe. Say so, instead of leaving a form that would save it a second time.
          window.alert(`${saved.number} was saved as a draft, but not issued: ${apiError(e)}`);
        }
      }
      navigate(`/marketing/proformas/${saved._id}`);
    } catch (e) {
      setError(apiError(e));
    } finally {
      setBusy('');
    }
  };

  const preview = () => {
    if (!company || !site) return;
    const issueDate = editing ? new Date(editing.issueDate) : new Date();
    const days = Number(validityDays) || 0;
    const validityDate = days ? new Date(issueDate.getTime() + days * 86400000).toISOString() : '';
    const draft: Proforma = {
      _id: 'preview',
      number: editing?.number ?? 'PREVIEW',
      companyId: company,
      siteId: site,
      issueDate: issueDate.toISOString(),
      validityDays: days,
      currency,
      exchangeRate: fx,
      billing: terms.billing,
      oneTimeCharges: charges.map((c) => ({ name: c.name, amount: Number(c.amount) || 0, vatApplicable: c.vatApplicable })),
      oneTimeSubtotal: totals.oneTimeSubtotal,
      oneTimeVat: totals.oneTimeVat,
      oneTimeTotal: totals.oneTimeTotal,
      discount: discountOn ? { type: discount.type as 'PERCENT' | 'AMOUNT', value: Number(discount.value), reason: discount.reason } : undefined,
      discountAmount: totals.discountAmount,
      paymentTerms: terms.paymentTerms,
      terms: terms.terms,
      contractMonths: Number(terms.contractMonths) || null,
      startDate: terms.startDate || null,
      validityDate,
      status: 'DRAFT',
      items: buildItems(),
      subtotal: totals.subtotal,
      vatAmount: totals.vatAmount,
      grandTotal: totals.grandTotal,
      shiftNote,
      notes,
      internalNotes: '',
      deliveryEmailPdf,
      deliveryHardCopy,
    };
    printProforma(draft);
  };

  if (loading) return <LoadingSpinner text="Preparing proforma…" />;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
      <PageHeader
        title={editing ? `Edit ${editing.number}` : 'New proforma'}
        subtitle="Price guard services from the role catalog. Issuing locks the document."
        breadcrumbs={[{ label: 'Proformas', path: '/marketing/proformas' }, { label: editing ? editing.number : 'New' }]}
        action={
          <Link to={editing ? `/marketing/proformas/${editing._id}` : '/marketing/proformas'}>
            <Button variant="outline"><ArrowLeft className="w-4 h-4" /> Back</Button>
          </Link>
        }
      />

      {/* Step indicator */}
      <div className="flex items-center gap-2 mb-6">
        {STEPS.map((label, index) => {
          const number = index + 1;
          const active = step === number;
          const done = step > number;
          return (
            <div key={label} className="flex items-center gap-2">
              <div
                className={`flex items-center justify-center w-7 h-7 rounded-full text-xs font-semibold border ${
                  active
                    ? 'bg-[#0A2540] text-white border-[#0A2540]'
                    : done
                      ? 'bg-[#C9A227] text-white border-[#C9A227]'
                      : 'bg-surface text-muted border-line'
                }`}
              >
                {done ? <Check className="w-3.5 h-3.5" /> : number}
              </div>
              <span className={`text-sm ${active ? 'text-ink font-medium' : 'text-muted'}`}>{label}</span>
              {number < STEPS.length && <span className="w-8 h-px bg-line mx-1" />}
            </div>
          );
        })}
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      {step === 1 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 bg-surface border border-line rounded-2xl p-5">
            <h2 className="text-sm font-semibold text-ink mb-4">Client & site</h2>
            {companies.length === 0 ? (
              <p className="text-sm text-muted">
                No active companies yet. <Link className="text-primary-600 hover:underline" to="/marketing/companies">Register a company</Link> first.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Select
                  label="Company"
                  required
                  placeholder="Select an active company"
                  value={companyId}
                  onChange={(e) => setCompanyId(e.target.value)}
                >
                  {companies.map((c) => (
                    <option key={c._id} value={c._id}>{c.name}</option>
                  ))}
                </Select>
                <Select
                  label="Site"
                  required
                  placeholder={companyId ? 'Select a site' : 'Select a company first'}
                  value={siteId}
                  onChange={(e) => setSiteId(e.target.value)}
                  disabled={!companyId}
                >
                  {sites.map((s) => (
                    <option key={s._id} value={s._id}>{s.siteName}</option>
                  ))}
                </Select>
              </div>
            )}
            {companyId && sites.length === 0 && (
              <p className="mt-3 text-xs text-amber-700">
                This company has no active site. Add one from the companies page to continue.
              </p>
            )}
          </div>

          <div className="space-y-4">
            <div className="bg-surface border border-line rounded-2xl p-5">
              <h3 className="text-xs uppercase tracking-wide text-muted mb-3">Company</h3>
              {company ? (
                <div className="space-y-1 text-sm">
                  <div className="font-medium text-ink">{company.name}</div>
                  {company.nameAm && <div className="text-xs text-muted">{company.nameAm}</div>}
                  <div className="text-muted">TIN: {company.tin}</div>
                  <div className="text-muted">{company.primaryPhone}</div>
                  <div className="text-muted">{company.primaryEmail}</div>
                  {company.contacts?.length > 0 && (
                    <div className="pt-2 text-xs text-muted">
                      Contact: {company.contacts.find((c) => c.isPrimary)?.fullName ?? company.contacts[0].fullName}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-sm text-muted">Select a company to see its details.</p>
              )}
            </div>
            <div className="bg-surface border border-line rounded-2xl p-5">
              <h3 className="text-xs uppercase tracking-wide text-muted mb-3">Site</h3>
              {site ? (
                <div className="space-y-1 text-sm">
                  <div className="font-medium text-ink">{site.siteName}</div>
                  <div className="text-muted">{[site.address, site.city, site.region].filter(Boolean).join(', ') || '—'}</div>
                  {site.specialRequirements && <div className="text-xs text-muted">{site.specialRequirements}</div>}
                </div>
              ) : (
                <p className="text-sm text-muted">Select a site.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
          <div className="lg:col-span-3 bg-surface border border-line rounded-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-line">
              <h2 className="text-sm font-semibold text-ink">Guard / service lines</h2>
              <Button size="sm" variant="outline" onClick={addLine}>
                <Plus className="w-3.5 h-3.5" /> Add Guard / Service
              </Button>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="bg-canvas border-b border-line">
                  <tr className="text-left text-xs uppercase tracking-wide text-muted">
                    <th className="px-3 py-2 font-semibold">Role</th>
                    <th className="px-3 py-2 font-semibold text-center">Posts/day</th>
                    <th className="px-3 py-2 font-semibold text-center">Multiplier</th>
                    <th className="px-3 py-2 font-semibold text-center">Headcount</th>
                    <th className="px-3 py-2 font-semibold text-right">Rate ({currency})</th>
                    <th className="px-3 py-2 font-semibold text-right">Line total</th>
                    <th className="px-3 py-2" />
                  </tr>
                </thead>
                <tbody>
                  {lines.map((line, index) => {
                    const role = roles.find((r) => r._id === line.roleId);
                    const pricedRow = rowsPriced[index];
                    return (
                      <tr key={index} className="border-b border-line last:border-0">
                        <td className="px-3 py-2 min-w-[210px]">
                          <select
                            className="v-input"
                            value={line.roleId}
                            onChange={(e) => chooseRole(index, e.target.value)}
                          >
                            <option value="">Select role…</option>
                            {roles.map((r) => (
                              <option key={r._id} value={r._id}>
                                {r.roleCode} — {r.roleName}
                              </option>
                            ))}
                          </select>
                          {role && (
                            <div className="mt-1 text-xs text-muted">
                              {GENDER_LABELS[role.gender] ?? role.gender} · {SHIFT_LABELS[role.shiftPattern] ?? role.shiftPattern}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2 w-24">
                          <input
                            type="number"
                            min={1}
                            className="v-input text-center"
                            value={line.postsPerDay}
                            onChange={(e) => setLine(index, { postsPerDay: e.target.value })}
                          />
                        </td>
                        <td className="px-3 py-2 text-center text-muted">{role ? role.multiplier : '—'}</td>
                        <td className="px-3 py-2 text-center font-medium text-ink">
                          {pricedRow ? pricedRow.totalHeadcount : '—'}
                        </td>
                        <td className="px-3 py-2 w-32">
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            className="v-input text-right"
                            value={role && !role.allowRateOverride ? String(listRate(role)) : line.unitRate}
                            placeholder={role ? String(listRate(role)) : undefined}
                            aria-label="Rate"
                            disabled={!!role && !role.allowRateOverride}
                            title={role && !role.allowRateOverride ? 'This role has a fixed rate' : undefined}
                            onChange={(e) => setLine(index, { unitRate: e.target.value })}
                          />
                        </td>
                        <td className="px-3 py-2 text-right font-medium text-ink">
                          {pricedRow ? money(pricedRow.lineTotal) : '—'}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <button
                            className="p-1.5 rounded-lg text-muted hover:text-red-600 hover:bg-red-50"
                            title="Remove line"
                            onClick={() => removeLine(index)}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-surface border border-line rounded-2xl p-5 h-fit lg:sticky lg:top-4 lg:row-span-2">
            <h3 className="text-xs uppercase tracking-wide text-muted mb-3">Summary</h3>
            <TotalsBox totals={totals} money={money} charges={charges.length > 0} />
            <div className="mt-4 space-y-4">
              <FormField
                label="Valid for (days)"
                type="number"
                min={1}
                max={365}
                placeholder="Usual time from CRM settings"
                value={validityDays}
                onChange={(e) => setValidityDays(e.target.value)}
              />
              <Select label="Currency" value={currency} onChange={(e) => pickCurrency(e.target.value)}>
                {['ETB', 'USD', 'EUR'].map((c) => <option key={c}>{c}</option>)}
              </Select>
              {currency !== 'ETB' && (
                <FormField label={`Birr for 1 ${currency}`} required type="number" min={1} step="0.01" value={exchangeRate} onChange={(e) => setExchangeRate(e.target.value)} />
              )}
            </div>
          </div>

          <div className="lg:col-span-3 grid md:grid-cols-2 gap-4">
            <div className="bg-surface border border-line rounded-2xl p-5">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-sm font-semibold text-ink">Paid once</h2>
                <Button size="sm" variant="outline" onClick={() => setCharges((c) => [...c, { name: '', amount: '', vatApplicable: true }])}><Plus className="w-3.5 h-3.5" /> Add a charge</Button>
              </div>
              {!charges.length && <p className="text-xs text-muted">Installation, equipment, training and the like. Kept apart from the monthly price.</p>}
              <div className="space-y-2">
                {charges.map((c, i) => (
                  <div key={i} className="grid grid-cols-[1fr_110px_28px] gap-2 items-start">
                    <div>
                      <input className="v-input !py-2" aria-label="What for" placeholder="What for" value={c.name} onChange={(e) => setCharges((r) => r.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                      <label className="mt-1 flex items-center gap-1.5 text-xs text-muted"><input type="checkbox" checked={c.vatApplicable} onChange={(e) => setCharges((r) => r.map((x, j) => (j === i ? { ...x, vatApplicable: e.target.checked } : x)))} /> VAT 15%</label>
                    </div>
                    <input className="v-input !py-2 text-right" type="number" min={0} step="0.01" aria-label="Amount" placeholder="0.00" value={c.amount} onChange={(e) => setCharges((r) => r.map((x, j) => (j === i ? { ...x, amount: e.target.value } : x)))} />
                    <button className="h-9 text-muted hover:text-red-600" aria-label="Remove this charge" onClick={() => setCharges((r) => r.filter((_, j) => j !== i))}><Trash2 className="w-4 h-4" /></button>
                  </div>
                ))}
              </div>
            </div>
            <div className="bg-surface border border-line rounded-2xl p-5">
              <h2 className="text-sm font-semibold text-ink mb-2">Discount on the monthly price</h2>
              <div className="grid grid-cols-2 gap-2">
                <select className="v-input !py-2" aria-label="Kind of discount" value={discount.type} onChange={(e) => setDiscount({ ...discount, type: e.target.value })}>
                  <option value="NONE">No discount</option>
                  <option value="PERCENT">Percent</option>
                  <option value="AMOUNT">Amount ({currency})</option>
                </select>
                {discount.type !== 'NONE' && <input className="v-input !py-2 text-right" type="number" min={0} max={discount.type === 'PERCENT' ? 100 : undefined} step="0.01" aria-label="Discount" value={discount.value} onChange={(e) => setDiscount({ ...discount, value: e.target.value })} />}
              </div>
              {discount.type !== 'NONE' && <input className="v-input !py-2 mt-2" maxLength={300} placeholder="Why this discount is given (required, not printed)" aria-label="Reason for the discount" value={discount.reason} onChange={(e) => setDiscount({ ...discount, reason: e.target.value })} />}
              {totals.discountAmount > totals.subtotal && <p className="mt-2 text-xs text-red-600">The discount is larger than the monthly total.</p>}
              <p className="mt-2 text-xs text-muted">CRM settings decide whether a discount needs approval before the proforma can be issued.</p>
            </div>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-surface border border-line rounded-2xl p-5">
              <h2 className="text-sm font-semibold text-ink mb-2">Review</h2>
              <div className="text-sm text-muted">
                <div className="text-ink font-medium">{company?.name}</div>
                <div>{site?.siteName}{site?.city ? ` — ${site.city}` : ''}</div>
                <div className="mt-1">{validityDays ? `Valid for ${validityDays} days` : 'Valid for the usual time from CRM settings'} · VAT 15% on applicable services{currency !== 'ETB' ? ` · 1 ${currency} = ${exchangeRate} ETB` : ''}</div>
              </div>
              <div className="mt-4 divide-y divide-line">
                {priced.map((p, i) => (
                  <div key={`${p.role._id}${i}`} className="flex justify-between py-2 text-sm">
                    <span className="text-ink">
                      {p.role.roleName}
                      <span className="text-muted"> · {p.postsPerDay}/day × {p.role.multiplier}</span>
                    </span>
                    <span className="text-muted">{p.totalHeadcount} staff · <span className="text-ink">{money(p.lineTotal)}</span></span>
                  </div>
                ))}
              </div>
              {charges.map((c, i) => (
                <div key={i} className="flex justify-between py-2 text-sm border-t border-line"><span className="text-ink">{c.name}<span className="text-muted"> · once</span></span><span className="text-ink">{money(Number(c.amount) || 0)}</span></div>
              ))}
            </div>

            <div className="bg-surface border border-line rounded-2xl p-5 grid sm:grid-cols-2 gap-4">
              <h2 className="sm:col-span-2 text-sm font-semibold text-ink">Terms</h2>
              <FormField label="Length of the agreement (months)" type="number" min={1} max={120} value={terms.contractMonths} onChange={(e) => setTerms({ ...terms, contractMonths: e.target.value })} />
              <DateInput label="Planned start" value={terms.startDate} onChange={(v: string) => setTerms({ ...terms, startDate: v })} />
              <Select label="Billing" value={terms.billing} onChange={(e) => setTerms({ ...terms, billing: e.target.value })}>
                {Object.entries(BILLING_LABELS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
              </Select>
              <FormField label="Payment terms" placeholder={editing ? '' : 'Usual text from CRM settings'} value={terms.paymentTerms} onChange={(e) => { setTerms({ ...terms, paymentTerms: e.target.value }); setTermsTouched({ ...termsTouched, paymentTerms: true }); }} />
              <div className="sm:col-span-2">
                <label className="v-label" htmlFor="pf-terms">Other terms (printed, one per line)</label>
                <textarea id="pf-terms" className="v-input h-20" placeholder={editing ? '' : 'Usual text from CRM settings'} value={terms.terms} onChange={(e) => { setTerms({ ...terms, terms: e.target.value }); setTermsTouched({ ...termsTouched, terms: true }); }} />
              </div>
            </div>

            <div className="bg-surface border border-line rounded-2xl p-5">
              <label className="v-label">Shift notes (auto-generated, editable)</label>
              <textarea
                className="v-input h-28 font-mono text-xs"
                value={shiftNote}
                onChange={(e) => {
                  setNoteEdited(true);
                  setShiftNote(e.target.value);
                }}
              />
              <div className="mt-3">
                <label className="v-label">Additional notes (visible to the client)</label>
                <textarea className="v-input h-20" value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>
              <div className="mt-3">
                <label className="v-label">Internal notes (never printed)</label>
                <textarea className="v-input h-16" value={terms.internalNotes} onChange={(e) => setTerms({ ...terms, internalNotes: e.target.value })} />
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="bg-surface border border-line rounded-2xl p-5">
              <h3 className="text-xs uppercase tracking-wide text-muted mb-1">How the client wants it</h3>
              <p className="text-xs text-muted mb-3">Printed on the document. Nothing is sent from here: send it from its page after issuing.</p>
              <label className="flex items-center gap-2 text-sm text-ink mb-2">
                <input type="checkbox" checked={deliveryEmailPdf} onChange={(e) => setDeliveryEmailPdf(e.target.checked)} />
                PDF by email
              </label>
              <label className="flex items-center gap-2 text-sm text-ink">
                <input type="checkbox" checked={deliveryHardCopy} onChange={(e) => setDeliveryHardCopy(e.target.checked)} />
                Signed hard copy
              </label>
              <Button variant="outline" className="w-full mt-4" onClick={preview}>
                <Printer className="w-4 h-4" /> Preview / Print
              </Button>
            </div>
            <div className="bg-surface border border-line rounded-2xl p-5">
              <h3 className="text-xs uppercase tracking-wide text-muted mb-2">Totals</h3>
              <TotalsBox totals={totals} money={money} charges={charges.length > 0} />
            </div>
          </div>
        </div>
      )}

      <div className="mt-6 flex items-center justify-between">
        <Button variant="outline" onClick={() => setStep((s) => Math.max(1, s - 1))} disabled={step === 1 || !!busy}>
          <ArrowLeft className="w-4 h-4" /> Back
        </Button>
        {step < 3 ? (
          <Button onClick={() => setStep((s) => Math.min(3, s + 1))} disabled={!canProceed()}>
            Next <ArrowRight className="w-4 h-4" />
          </Button>
        ) : (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => void save(false)} disabled={!!busy}>
              <Save className="w-4 h-4" /> {busy === 'draft' ? 'Saving…' : 'Save as Draft'}
            </Button>
            {mayIssue && <Button
              className="!bg-[#C9A227] hover:!bg-[#b08f1f] !text-[#0A2540]"
              onClick={() => void save(true)}
              disabled={!!busy}
            >
              <Send className="w-4 h-4" /> {busy === 'issue' ? 'Issuing…' : 'Issue Proforma'}
            </Button>}
          </div>
        )}
      </div>

      <div className="mt-4 text-xs text-muted">
        Status preview: <span className={`inline-flex items-center rounded-full border px-2 py-0.5 ${STATUS_CLASSES.DRAFT}`}>Draft</span>{' '}
        — issuing locks the document and assigns a PF/VGT number.
      </div>
    </div>
  );
}

function TotalsBox({ totals, money, charges }: { totals: { subtotal: number; discountAmount: number; vatAmount: number; grandTotal: number; oneTimeSubtotal: number; oneTimeVat: number; oneTimeTotal: number }; money: (n: number) => string; charges: boolean }) {
  const row = (name: string, value: string, strong = false) => (
    <div className={`flex justify-between ${strong ? 'border-t border-line pt-2 font-semibold text-ink' : ''}`}>
      <span className={strong ? '' : 'text-muted'}>{name}</span>
      <span className="text-ink">{value}</span>
    </div>
  );
  return (
    <div className="space-y-1.5 text-sm">
      {row('Subtotal', money(totals.subtotal))}
      {totals.discountAmount > 0 && row('Discount', `− ${money(totals.discountAmount)}`)}
      {row('VAT 15%', money(totals.vatAmount))}
      {row(charges ? 'Every month' : 'Grand total', money(totals.grandTotal), true)}
      {charges && row('Paid once, before VAT', money(totals.oneTimeSubtotal))}
      {charges && row('VAT 15%', money(totals.oneTimeVat))}
      {charges && row('Paid once', money(totals.oneTimeTotal), true)}
    </div>
  );
}

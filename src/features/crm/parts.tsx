import { ReactNode, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Bot, Check, Copy, Mail, MessageCircle, Plus, Send, ShieldCheck, Trash2, X } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { DateInput, DateText } from '../../components/ui/CalendarDate';
import { Account, Action, Activity, AGENT_NAMES, Bi, Contact, crm, Deal, Draft, errorText, Field, fromYmd, KIND_NAMES, money, ROLE_NAMES, Setup, short, SOURCES, useBi, useL, ymd } from './crm';

export const PAGE = 'max-w-[1400px] mx-auto px-4 sm:px-6 py-5 pb-24';

export function ErrorBar({ text, onClose }: { text: string; onClose?: () => void }) {
  if (!text) return null;
  return <div role="alert" className="mb-4 flex items-start gap-2 rounded-xl border border-danger-line bg-danger-subtle/60 px-4 py-3 text-sm text-danger-text"><AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" /><span className="flex-1">{text}</span>{onClose && <button onClick={onClose} aria-label="Close"><X className="w-4 h-4" /></button>}</div>;
}
export function Skeleton({ rows = 3 }: { rows?: number }) {
  return <div className="space-y-3" aria-busy="true">{Array.from({ length: rows }, (_, i) => <div key={i} className="h-24 rounded-2xl bg-subtle animate-pulse" />)}</div>;
}
export function Section({ title, hint, action, children, className = '' }: { title: ReactNode; hint?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return <section className={`bg-surface border border-line rounded-2xl shadow-card p-4 sm:p-5 ${className}`}><div className="flex items-start justify-between gap-3 mb-3"><div><h2 className="text-sm font-semibold text-ink">{title}</h2>{hint && <p className="text-xs text-muted mt-0.5">{hint}</p>}</div>{action}</div>{children}</section>;
}
export function Chip({ children, tone = 'plain', title }: { children: ReactNode; tone?: 'plain' | 'good' | 'warn' | 'bad' | 'info'; title?: string }) {
  const c = { plain: 'bg-subtle text-muted border-line', good: 'bg-success-subtle text-success-text border-success-line', warn: 'bg-warning-subtle text-warning-text border-warning-line', bad: 'bg-danger-subtle text-danger-text border-danger-line', info: 'bg-info-subtle text-info-text border-info-line' }[tone];
  return <span title={title} className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${c}`}>{children}</span>;
}
/** Win chance or health: the number always sits inside the ring, so colour is never the only signal. */
export function Ring({ value, size = 40, label }: { value: number; size?: number; label?: string }) {
  const r = 16; const c = 2 * Math.PI * r; const tone = value >= 60 ? 'text-success' : value >= 30 ? 'text-warning' : 'text-danger';
  return <span className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${label ?? ''} ${value}`} title={label}>
    <svg viewBox="0 0 40 40" className="absolute inset-0 -rotate-90"><circle cx="20" cy="20" r={r} fill="none" strokeWidth="4" className="stroke-subtle-hover" /><circle cx="20" cy="20" r={r} fill="none" strokeWidth="4" strokeLinecap="round" stroke="currentColor" className={`${tone} transition-all duration-500`} strokeDasharray={`${(c * value) / 100} ${c}`} /></svg>
    <span className="font-bold text-ink tabular-nums" style={{ fontSize: size * 0.28 }}>{value}</span></span>;
}
export function Avatar({ name }: { name: string }) {
  const initials = name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  return <span title={name} className="inline-flex w-6 h-6 rounded-full bg-primary-100 text-primary-800 dark:bg-primary-900 dark:text-primary-100 items-center justify-center text-[10px] font-bold shrink-0">{initials || '?'}</span>;
}
export function When({ date }: { date?: string | null }) {
  const L = useL(); if (!date) return <>—</>;
  const d = Math.round((new Date(ymd(date) + 'T12:00').getTime() - new Date(ymd(new Date()) + 'T12:00').getTime()) / 864e5);
  if (d === 0) return <>{L('today', 'ዛሬ')}</>; if (d === 1) return <>{L('tomorrow', 'ነገ')}</>; if (d === -1) return <>{L('yesterday', 'ትናንት')}</>;
  if (d < 0 && d > -45) return <>{L(`${-d} days ago`, `ከ${-d} ቀን በፊት`)}</>; if (d > 0 && d < 45) return <>{L(`in ${d} days`, `በ${d} ቀን ውስጥ`)}</>;
  return <DateText value={date} />;
}

// ── Agent suggestion with its reason and an undoable-by-design decision ────
export function Suggestion({ a, setup, onDone, compact }: { a: Action; setup: Setup; onDone: (message?: string) => void; compact?: boolean }) {
  const L = useL(); const b = useBi(); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const locked = !setup.can.agent || (a.kind === 'MERGE_ACCOUNTS' && !setup.can.archive) || (a.kind === 'CREATE_PROFORMA_DRAFT' && !setup.can.quote);
  const VERB: Record<string, Bi> = { CREATE_TASK: { en: 'Add task', am: 'ተግባር ጨምር' }, DRAFT_MESSAGE: { en: 'Write draft', am: 'ረቂቅ ጻፍ' }, ASSIGN_OWNER: { en: 'Assign', am: 'መድብ' }, LINK_ERP: { en: 'Link', am: 'አገናኝ' }, CREATE_RENEWAL_DEAL: { en: 'Start renewal', am: 'እድሳት ጀምር' }, MOVE_STAGE: { en: 'Move', am: 'አዛውር' }, MERGE_ACCOUNTS: { en: 'Merge', am: 'አዋህድ' }, CREATE_PROFORMA_DRAFT: { en: 'Make draft', am: 'ረቂቅ አዘጋጅ' } };
  const act = async (ok: boolean) => {
    if (ok && a.kind === 'MERGE_ACCOUNTS' && !window.confirm(L(`${a.title.en}? This moves all contacts, deals and history.`, `${a.title.am}? ሁሉም ተጠሪዎች፣ ስምምነቶች እና ታሪክ ይዛወራሉ።`))) return;
    setBusy(true); setError('');
    try { const r = await crm.post<Action>(`/actions/${a._id}/${ok ? 'approve' : 'dismiss'}`); onDone(!ok ? undefined : r.kind === 'DRAFT_MESSAGE' ? 'draft' : 'done'); } catch (e) { setError(errorText(e)); setBusy(false); }
  };
  return <div className={`rounded-xl border border-line ${compact ? 'p-3' : 'p-3.5'} bg-surface hover:border-primary-300 transition-colors`}>
    <div className="flex items-start gap-3">
      <span className="mt-0.5 w-7 h-7 rounded-lg bg-primary-50 dark:bg-primary-900/40 text-primary-600 dark:text-primary-300 flex items-center justify-center shrink-0"><Bot className="w-4 h-4" /></span>
      <div className="flex-1 min-w-0"><p className="text-sm font-medium text-ink break-words">{b(a.title)}</p><p className="text-xs text-muted mt-0.5">{b(a.why)}</p>
        <p className="text-[11px] text-muted mt-1">{b(AGENT_NAMES[a.agent]?.name)}{a.risk === 'HIGH' && <> · {L('always needs a person', 'ሁልጊዜ የሰው ፈቃድ ይፈልጋል')}</>}</p>{error && <p className="text-xs text-danger-text mt-1">{error}</p>}</div>
    </div>
    {setup.can.agent && <div className="flex justify-end gap-2 mt-2"><Button size="sm" variant="ghost" disabled={busy} onClick={() => void act(false)}>{L('Not now', 'አሁን አይደለም')}</Button><Button size="sm" disabled={busy || locked} title={locked ? L('You do not have permission for this', 'ለዚህ ፈቃድ የለዎትም') : undefined} onClick={() => void act(true)}><Check className="w-3.5 h-3.5" />{b(VERB[a.kind])}</Button></div>}
  </div>;
}

// ── Forms ──────────────────────────────────────────────────────────────────
export function Row({ label, children, required, hint }: { label: string; children: ReactNode; required?: boolean; hint?: string }) {
  return <label className="block"><span className={`v-label ${required ? 'v-label--required' : ''}`}>{label}</span>{children}{hint && <span className="block mt-1 text-xs text-muted">{hint}</span>}</label>;
}
export function CustomFields({ fields, value, onChange }: { fields: Field[]; value: Record<string, unknown>; onChange: (v: Record<string, unknown>) => void }) {
  const L = useL(); const set = (k: string, v: unknown) => onChange({ ...value, [k]: v });
  return <>{fields.map((f) => { const v = value[f.key];
    if (f.type === 'date') return <DateInput key={f.key} label={f.label} value={String(v ?? '')} onChange={(x: string) => set(f.key, x)} />;
    return <Row key={f.key} label={f.label}>{f.type === 'select' ? <select className="v-input" value={String(v ?? '')} onChange={(e) => set(f.key, e.target.value)}><option value="">—</option>{f.options.map((o) => <option key={o}>{o}</option>)}</select>
      : f.type === 'yesno' ? <select className="v-input" value={v === undefined ? '' : String(v)} onChange={(e) => set(f.key, e.target.value === '' ? '' : e.target.value === 'true')}><option value="">—</option><option value="true">{L('Yes', 'አዎ')}</option><option value="false">{L('No', 'አይ')}</option></select>
      : <input className="v-input" type={f.type === 'number' ? 'number' : 'text'} value={String(v ?? '')} onChange={(e) => set(f.key, e.target.value)} />}</Row>; })}</>;
}
function useSave(save: () => Promise<void>) {
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  return { busy, error, setError, go: async () => { setBusy(true); setError(''); try { await save(); } catch (e) { setError(errorText(e)); } finally { setBusy(false); } } };
}
export function Footer({ busy, onClose, onSave, label, disabled }: { busy: boolean; onClose: () => void; onSave: () => void; label: string; disabled?: boolean }) {
  const L = useL(); return <div className="flex justify-end gap-2"><Button variant="outline" type="button" onClick={onClose}>{L('Cancel', 'ሰርዝ')}</Button><Button type="button" disabled={busy || disabled} onClick={onSave}>{busy ? L('Saving…', 'በማስቀመጥ ላይ…') : label}</Button></div>;
}

/** Posts are priced from the service-role catalogue; the total appears while you type. */
export function NeedsEditor({ setup, value, onChange }: { setup: Setup; value: { roleId: string; posts: string; monthlyRate: string }[]; onChange: (v: { roleId: string; posts: string; monthlyRate: string }[]) => void }) {
  const L = useL(); const role = (id: string) => setup.roles.find((r) => r._id === id);
  const set = (i: number, patch: Partial<(typeof value)[number]>) => onChange(value.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  return <div className="space-y-2">{value.map((n, i) => { const r = role(n.roleId); const rate = r && !r.allowRateOverride ? r.defaultMonthlyRate : Number(n.monthlyRate); const total = r ? Number(n.posts || 0) * r.multiplier * (rate || 0) : 0;
    return <div key={i} className="grid grid-cols-[1fr_72px_110px_28px] gap-2 items-start"><div><select aria-label={L('Service', 'አገልግሎት')} className="v-input !py-2" value={n.roleId} onChange={(e) => { const x = role(e.target.value); set(i, { roleId: e.target.value, monthlyRate: String(x?.defaultMonthlyRate ?? '') }); }}><option value="">{L('Choose a service…', 'አገልግሎት ይምረጡ…')}</option>{setup.roles.map((x) => <option key={x._id} value={x._id}>{x.roleName}</option>)}</select>{r && <p className="text-[11px] text-muted mt-1">{Number(n.posts || 0) * r.multiplier} {r.category === 'MANPOWER' || !r.category ? L('people', 'ሰዎች') : L('units', 'ክፍሎች')} · {money(total)} {L('a month', 'በወር')}</p>}</div>
      <input aria-label={L('Posts', 'ቦታዎች')} title={L('Posts', 'ቦታዎች')} className="v-input !py-2" type="number" min={1} value={n.posts} onChange={(e) => set(i, { posts: e.target.value })} /><input aria-label={L('Monthly rate', 'ወርሃዊ ዋጋ')} title={r && !r.allowRateOverride ? L('This price is fixed in the catalogue', 'ይህ ዋጋ በዝርዝሩ ውስጥ ቋሚ ነው') : L('Monthly rate', 'ወርሃዊ ዋጋ')} className="v-input !py-2" type="number" min={0} disabled={!!r && !r.allowRateOverride} value={r && !r.allowRateOverride ? r.defaultMonthlyRate : n.monthlyRate} onChange={(e) => set(i, { monthlyRate: e.target.value })} />
      <button type="button" aria-label={L('Remove', 'አስወግድ')} className="h-9 text-muted hover:text-danger" onClick={() => onChange(value.filter((_, j) => j !== i))}><Trash2 className="w-4 h-4" /></button></div>; })}
    <Button size="sm" variant="outline" type="button" disabled={!setup.roles.length} onClick={() => onChange([...value, { roleId: '', posts: '1', monthlyRate: '' }])}><Plus className="w-3.5 h-3.5" />{L('Add guard posts', 'የጥበቃ ቦታ ጨምር')}</Button>
    {!setup.roles.length && <p className="text-xs text-muted">{L('Add service roles in Proforma first. Until then, type the monthly value below.', 'መጀመሪያ በፕሮፎርማ ውስጥ አገልግሎቶችን ያስገቡ። እስከዚያ ወርሃዊ ዋጋውን ከታች ይጻፉ።')}</p>}</div>;
}

export function DealForm({ setup, deal, account, onClose, onSaved }: { setup: Setup; deal?: Deal; account?: { _id: string; name: string }; onClose: () => void; onSaved: (id: string) => void }) {
  const L = useL(); const b = useBi(); const fields = setup.fields.filter((f) => f.entity === 'deal');
  const [f, setF] = useState({ title: deal?.title ?? '', kind: deal?.kind ?? 'NEW', contractMonths: String(deal?.contractMonths ?? 12), monthlyValue: String(deal?.monthlyValue || ''), siteName: deal?.siteName ?? '', siteAddress: deal?.siteAddress ?? '', expectedCloseDate: ymd(deal?.expectedCloseDate), source: deal?.source ?? '', competitor: deal?.competitor ?? '', ownerId: deal?.ownerId ?? '' });
  const [needs, setNeeds] = useState((deal?.needs ?? []).map((n) => ({ roleId: String(n.roleId), posts: String(n.posts), monthlyRate: String(n.monthlyRate) }))); const [custom, setCustom] = useState<Record<string, unknown>>(deal?.custom ?? {});
  const [client, setClient] = useState<{ _id: string; name: string } | null>(account ?? null); const [search, setSearch] = useState(''); const [found, setFound] = useState<Account[]>([]);
  useEffect(() => { if (client || deal || search.trim().length < 2) { setFound([]); return; } let off = false; const id = setTimeout(() => { crm.get<{ rows: Account[] }>('/accounts', { search: search.trim(), limit: 6 }).then((r) => { if (!off) setFound(r.rows); }).catch(() => {}); }, 250); return () => { off = true; clearTimeout(id); }; }, [search, client, deal]);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value }); const closed = !!deal && deal.status !== 'OPEN';
  const s = useSave(async () => {
    const body: Record<string, unknown> = { ...f, ownerId: f.ownerId || null, expectedCloseDate: fromYmd(f.expectedCloseDate), custom };
    if (closed) { delete body.monthlyValue; delete body.contractMonths; }
    else { body.needs = needs; if (needs.length || f.monthlyValue === '') delete body.monthlyValue; if (!needs.length && f.monthlyValue === '') body.monthlyValue = 0; }
    if (deal) { await crm.put(`/deals/${deal._id}`, body); onSaved(deal._id); return; }
    if (!f.ownerId) delete body.ownerId;
    const target = client ?? (await crm.post<Account>('/accounts', { name: search, source: f.source }));
    const d = await crm.post<Deal>('/deals', { ...body, title: f.title || target.name, accountId: target._id }); onSaved(d._id);
  });
  return <Modal open onClose={onClose} size="lg" title={deal ? L('Edit deal', 'ስምምነት አስተካክል') : L('New deal', 'አዲስ ስምምነት')} footer={<Footer busy={s.busy} onClose={onClose} onSave={() => void s.go()} disabled={!deal && !client && !search.trim()} label={L('Save', 'አስቀምጥ')} />}>
    <ErrorBar text={s.error} /><div className="grid sm:grid-cols-2 gap-4">
      {!deal && <div className="sm:col-span-2 relative"><Row label={L('Client', 'ደንበኛ')} required>{client ? <div className="v-input flex justify-between"><span>{client.name}</span>{!account && <button type="button" onClick={() => setClient(null)} aria-label={L('Change', 'ቀይር')}><X className="w-4 h-4" /></button>}</div> : <input autoFocus className="v-input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={L('Search, or type a new name', 'ይፈልጉ፣ ወይም አዲስ ስም ይጻፉ')} />}</Row>
        {!client && search.trim().length > 1 && <div className="mt-1 rounded-xl border border-line bg-surface divide-y divide-line">{found.map((a) => <button type="button" key={a._id} className="block w-full text-left px-3 py-2 text-sm hover:bg-surface-hover" onClick={() => { setClient(a); if (!f.title) setF({ ...f, title: a.name }); }}>{a.name} <span className="text-muted text-xs">{a.city}</span></button>)}<p className="px-3 py-2 text-xs text-muted">{L(`Save to add "${search.trim()}" as a new client`, `"${search.trim()}"ን እንደ አዲስ ደንበኛ ለመጨመር ያስቀምጡ`)}</p></div>}</div>}
      <div className="sm:col-span-2"><Row label={L('Title', 'ርዕስ')}><input className="v-input" value={f.title} onChange={set('title')} placeholder={L('e.g. Head office guards', 'ለምሳሌ፦ የዋና ቢሮ ጥበቃ')} /></Row></div>
      {!closed && <div className="sm:col-span-2"><span className="v-label">{L('What do they need?', 'ምን ይፈልጋሉ?')}</span><NeedsEditor setup={setup} value={needs} onChange={setNeeds} /></div>}
      {!closed && !needs.length && <Row label={L('Monthly value (ETB)', 'ወርሃዊ ዋጋ (ብር)')} hint={L('Only if the posts are not known yet', 'የጥበቃ ቦታዎቹ ገና ካልታወቁ ብቻ')}><input className="v-input" type="number" min={0} value={f.monthlyValue} onChange={set('monthlyValue')} /></Row>}
      {!closed && <Row label={L('Contract length (months)', 'የውል ጊዜ (ወራት)')}><input className="v-input" type="number" min={1} max={120} value={f.contractMonths} onChange={set('contractMonths')} /></Row>}
      <DateInput label={L('Expected close', 'የሚጠበቅ መዝጊያ')} value={f.expectedCloseDate} onChange={(v: string) => setF({ ...f, expectedCloseDate: v })} />
      <Row label={L('Type', 'ዓይነት')}><select className="v-input" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as Deal['kind'] })}>{Object.entries(KIND_NAMES).map(([k, n]) => <option key={k} value={k}>{b(n)}</option>)}</select></Row>
      <Row label={L('Site name', 'የሳይት ስም')}><input className="v-input" value={f.siteName} onChange={set('siteName')} /></Row><Row label={L('Site address', 'የሳይት አድራሻ')}><input className="v-input" value={f.siteAddress} onChange={set('siteAddress')} /></Row>
      <Row label={L('Where did it come from?', 'ከየት መጣ?')}><input className="v-input" list="crm-sources" value={f.source} onChange={set('source')} /><datalist id="crm-sources">{SOURCES.map((x) => <option key={x} value={x} />)}</datalist></Row><Row label={L('Competitor', 'ተፎካካሪ')}><input className="v-input" value={f.competitor} onChange={set('competitor')} /></Row>
      <Row label={L('Owner', 'ኃላፊ')}><select className="v-input" value={f.ownerId ?? ''} onChange={set('ownerId')}><option value="">{deal ? L('Nobody', 'ማንም') : L('Me', 'እኔ')}</option>{setup.owners.map((o) => <option key={o._id} value={o._id}>{o.name}</option>)}</select></Row>
      <CustomFields fields={fields} value={custom} onChange={setCustom} />
    </div></Modal>;
}

export function AccountForm({ setup, account, onClose, onSaved }: { setup: Setup; account?: Account; onClose: () => void; onSaved: (id: string) => void }) {
  const L = useL(); const [f, setF] = useState({ name: account?.name ?? '', nameAm: account?.nameAm ?? '', industry: account?.industry ?? '', city: account?.city ?? '', address: account?.address ?? '', phone: account?.phone ?? '', email: account?.email ?? '', website: account?.website ?? '', tin: account?.tin ?? '', source: account?.source ?? '', status: account?.status ?? 'PROSPECT', language: account?.language ?? 'en', ownerId: account?.ownerId ?? '', tags: (account?.tags ?? []).join(', ') });
  const [custom, setCustom] = useState<Record<string, unknown>>(account?.custom ?? {}); const [dup, setDup] = useState('');
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const send = async (allowDuplicate: boolean) => {
    const body: Record<string, unknown> = { ...f, tags: f.tags.split(','), ownerId: f.ownerId || null, custom, allowDuplicate }; if (!account && !f.ownerId) delete body.ownerId;
    const a = account ? await crm.put<Account>(`/accounts/${account._id}`, body) : await crm.post<Account>('/accounts', body); onSaved(a._id);
  };
  const s = useSave(async () => { setDup(''); try { await send(false); } catch (e) { if ((e as any)?.response?.status === 409 && !account) setDup(errorText(e)); else throw e; } });
  const input = (k: keyof typeof f, label: string, required = false, type = 'text') => <Row label={label} required={required}><input className="v-input" type={type} value={String(f[k] ?? '')} onChange={set(k)} /></Row>;
  return <Modal open onClose={onClose} size="lg" title={account ? L('Edit client', 'ደንበኛ አስተካክል') : L('New client', 'አዲስ ደንበኛ')} footer={<Footer busy={s.busy} disabled={!f.name.trim()} onClose={onClose} onSave={() => void s.go()} label={L('Save', 'አስቀምጥ')} />}>
    <ErrorBar text={s.error} />{dup && <div className="mb-4 rounded-xl border border-warning-line bg-warning-subtle/60 px-4 py-3 text-sm text-warning-text flex flex-wrap items-center gap-3"><span className="flex-1">{dup}</span><Button size="sm" variant="outline" onClick={() => void send(true).catch((e) => s.setError(errorText(e)))}>{L('It is a different client, save it', 'ሌላ ደንበኛ ነው፣ አስቀምጥ')}</Button></div>}
    <div className="grid sm:grid-cols-2 gap-4">{input('name', L('Name', 'ስም'), true)}{input('nameAm', L('Name in Amharic', 'ስም በአማርኛ'))}{input('phone', L('Phone', 'ስልክ'))}{input('email', L('Email', 'ኢሜይል'), false, 'email')}{input('industry', L('Industry', 'ዘርፍ'))}{input('tin', 'TIN')}{input('city', L('City', 'ከተማ'))}{input('address', L('Address', 'አድራሻ'))}{input('website', L('Website', 'ድረ-ገጽ'))}{input('source', L('Where did they come from?', 'ከየት መጡ?'))}
      <Row label={L('Status', 'ሁኔታ')}><select className="v-input" value={f.status} onChange={set('status')}><option value="PROSPECT">{L('Prospect', 'ዕጩ ደንበኛ')}</option><option value="CUSTOMER">{L('Client', 'ደንበኛ')}</option><option value="FORMER">{L('Former', 'የቀድሞ')}</option></select></Row><Row label={L('Write to them in', 'የሚጻፍላቸው ቋንቋ')}><select className="v-input" value={f.language} onChange={(e) => setF({ ...f, language: e.target.value as 'en' | 'am' })}><option value="en">English</option><option value="am">አማርኛ</option></select></Row>
      <Row label={L('Owner', 'ኃላፊ')}><select className="v-input" value={f.ownerId ?? ''} onChange={set('ownerId')}><option value="">{account ? L('Nobody', 'ማንም') : L('Me', 'እኔ')}</option>{setup.owners.map((o) => <option key={o._id} value={o._id}>{o.name}</option>)}</select></Row>{input('tags', L('Tags, separated by commas', 'መለያዎች፣ በኮማ ይለዩ'))}<CustomFields fields={setup.fields.filter((x) => x.entity === 'account')} value={custom} onChange={setCustom} /></div></Modal>;
}

export function ContactForm({ accountId, contact, onClose, onSaved }: { accountId: string; contact?: Contact; onClose: () => void; onSaved: () => void }) {
  const L = useL(); const b = useBi(); const [f, setF] = useState({ name: contact?.name ?? '', position: contact?.position ?? '', phone: contact?.phone ?? '', email: contact?.email ?? '', role: contact?.role ?? 'UNKNOWN', notes: contact?.notes ?? '', doNotContact: contact?.doNotContact ?? false });
  const s = useSave(async () => { await (contact ? crm.put(`/contacts/${contact._id}`, f) : crm.post('/contacts', { ...f, accountId })); onSaved(); });
  const remove = async () => { if (!contact || !window.confirm(L(`Remove ${contact.name}?`, `${contact.name}ን ላስወግድ?`))) return; try { await crm.del(`/contacts/${contact._id}`); onSaved(); } catch (e) { s.setError(errorText(e)); } };
  const input = (k: 'name' | 'position' | 'phone' | 'email', label: string) => <Row label={label} required={k === 'name'}><input className="v-input" autoFocus={k === 'name'} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Row>;
  return <Modal open onClose={onClose} title={contact ? L('Edit person', 'ሰው አስተካክል') : L('Add a person', 'ሰው ጨምር')} footer={<div className="flex items-center justify-between">{contact ? <Button variant="ghost" onClick={() => void remove()}><Trash2 className="w-4 h-4" />{L('Remove', 'አስወግድ')}</Button> : <span />}<Footer busy={s.busy} disabled={!f.name.trim()} onClose={onClose} onSave={() => void s.go()} label={L('Save', 'አስቀምጥ')} /></div>}>
    <ErrorBar text={s.error} /><div className="grid sm:grid-cols-2 gap-4">{input('name', L('Name', 'ስም'))}{input('position', L('Position', 'የሥራ መደብ'))}{input('phone', L('Phone', 'ስልክ'))}{input('email', L('Email', 'ኢሜይል'))}<div className="sm:col-span-2"><Row label={L('Part in the decision', 'በውሳኔው ውስጥ ያላቸው ሚና')}><select className="v-input" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>{Object.entries(ROLE_NAMES).map(([k, n]) => <option key={k} value={k}>{b(n)}</option>)}</select></Row></div>
      <label className="sm:col-span-2 flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={f.doNotContact} onChange={(e) => setF({ ...f, doNotContact: e.target.checked })} />{L('Asked not to be contacted. No agent will write to them.', 'እንዳይገናኙ ጠይቀዋል። ማንኛውም ረዳት አይጽፍላቸውም።')}</label></div></Modal>;
}

// ── A draft message: a person always presses send, in their own app ────────
export function DraftCard({ d, onChange, canWrite }: { d: Draft | (Activity & { contact?: Draft['contact'] }); onChange: () => void; canWrite: boolean }) {
  const L = useL(); const [body, setBody] = useState(d.body); const [opened, setOpened] = useState(false); const [error, setError] = useState(''); const [copied, setCopied] = useState(false); const c = d.contact;
  const digits = (c?.phone ?? '').replace(/\D/g, ''); const intl = digits.startsWith('251') ? digits : digits.replace(/^0/, '251');
  const href = d.channel === 'EMAIL' ? `mailto:${encodeURIComponent(c?.email ?? '').replace('%40', '@')}?subject=${encodeURIComponent(d.subject)}&body=${encodeURIComponent(body)}` : d.channel === 'SMS' ? `sms:+${intl}?body=${encodeURIComponent(body)}` : `https://wa.me/${intl}?text=${encodeURIComponent(body)}`;
  const reachable = d.channel === 'EMAIL' ? !!c?.email : !!digits; const run = async (fn: () => Promise<unknown>) => { try { await fn(); onChange(); } catch (e) { setError(errorText(e)); } };
  const keep = () => (body !== d.body ? crm.put(`/activities/${d._id}`, { body }) : Promise.resolve());
  return <div className="rounded-xl border border-dashed border-primary-300 dark:border-primary-700 p-3 bg-info-subtle/30"><div className="flex items-center gap-2 text-xs text-muted mb-2">{d.channel === 'EMAIL' ? <Mail className="w-3.5 h-3.5" /> : <MessageCircle className="w-3.5 h-3.5" />}<span className="font-medium text-ink">{L('Draft', 'ረቂቅ')}{c ? ` → ${c.name}` : ''}</span><span className="truncate">{d.subject}</span></div>
    <textarea aria-label={L('Message', 'መልእክት')} className="v-input min-h-[150px]" value={body} disabled={!canWrite} onChange={(e) => setBody(e.target.value)} onBlur={() => void keep().catch((e) => setError(errorText(e)))} />{error && <p className="text-xs text-danger-text mt-1">{error}</p>}
    {!reachable && <p className="text-xs text-warning-text mt-1">{d.channel === 'EMAIL' ? L('No email address yet. Add one to the person, or copy the text.', 'ገና ኢሜይል የለም። ለሰውየው ያስገቡ ወይም ጽሑፉን ይቅዱ።') : L('No phone number yet. Add one to the person, or copy the text.', 'ገና ስልክ የለም። ለሰውየው ያስገቡ ወይም ጽሑፉን ይቅዱ።')}</p>}
    {canWrite && <div className="flex flex-wrap justify-end gap-2 mt-2"><Button size="sm" variant="ghost" onClick={() => void run(() => crm.del(`/activities/${d._id}`))}>{L('Delete', 'ሰርዝ')}</Button><Button size="sm" variant="outline" onClick={() => { void navigator.clipboard?.writeText(body).then(() => { setCopied(true); setOpened(true); }); }}><Copy className="w-3.5 h-3.5" />{copied ? L('Copied', 'ተቀድቷል') : L('Copy', 'ቅዳ')}</Button>
      {reachable && <a href={href} target="_blank" rel="noreferrer" onClick={() => setOpened(true)} className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg bg-primary-600 text-white hover:bg-primary-700"><Send className="w-3.5 h-3.5" />{d.channel === 'EMAIL' ? L('Open in email', 'በኢሜይል ክፈት') : d.channel === 'SMS' ? L('Open in SMS', 'በSMS ክፈት') : L('Open in WhatsApp', 'በWhatsApp ክፈት')}</a>}
      {opened && <Button size="sm" variant="outline" onClick={() => void run(async () => { await keep(); await crm.put(`/activities/${d._id}`, { sent: true }); })}><Check className="w-3.5 h-3.5" />{L('I sent it', 'ልኬዋለሁ')}</Button>}</div>}</div>;
}

// ── Paste a note, get a client, a contact, a deal and a next step ──────────
interface Captured { company: string; contact: string; phone: string; email: string; guards: number; city: string; amount: number; nextStep: string; nextStepAt: string; type: string; language: string; ai: boolean }
export function CaptureModal({ start = '', onClose, onSaved }: { start?: string; onClose: () => void; onSaved: (dealId: string | null, accountId: string) => void }) {
  const L = useL(); const [text, setText] = useState(start); const [c, setC] = useState<Captured | null>(null); const [match, setMatch] = useState<{ _id: string; name: string } | null>(null);
  const read = useSave(async () => { const r = await crm.post<Captured>('/capture', { text }); setC(r); });
  const save = useSave(async () => { if (!c) return; const r = await crm.post<{ dealId: string | null; accountId: string }>('/capture/save', { ...c, text, nextStepAt: c.nextStepAt || null }); onSaved(r.dealId, r.accountId); });
  useEffect(() => { if (!c || (!c.company && !c.phone && !c.email)) { setMatch(null); return; } const id = setTimeout(() => { crm.get<{ _id: string; name: string }[]>('/accounts/duplicates', { name: c.company, phone: c.phone, email: c.email }).then((r) => setMatch(r[0] ?? null)).catch(() => {}); }, 300); return () => clearTimeout(id); }, [c?.company, c?.phone, c?.email]); // eslint-disable-line react-hooks/exhaustive-deps
  const input = (k: 'company' | 'contact' | 'phone' | 'email' | 'city', label: string) => <Row label={label} required={k === 'company'}><input className="v-input" value={c![k]} onChange={(e) => setC({ ...c!, [k]: e.target.value })} /></Row>;
  return <Modal open onClose={onClose} size="lg" title={L('Add from a note', 'ከማስታወሻ ጨምር')} subtitle={L('Paste a message, an email or your call notes. You check it before it is saved.', 'መልእክት፣ ኢሜይል ወይም የስልክ ማስታወሻ ይለጥፉ። ከመቀመጡ በፊት ያዩታል።')}
    footer={c ? <Footer busy={save.busy} disabled={!c.company.trim()} onClose={() => setC(null)} onSave={() => void save.go()} label={L('Save everything', 'ሁሉንም አስቀምጥ')} /> : <Footer busy={read.busy} disabled={text.trim().length < 5} onClose={onClose} onSave={() => void read.go()} label={L('Read it', 'አንብበው')} />}>
    <ErrorBar text={read.error || save.error} />{!c ? <textarea autoFocus className="v-input min-h-[200px]" value={text} onChange={(e) => setText(e.target.value)} placeholder={L('Called Ato Dawit from Sunrise Hotel, 0911 22 33 44. They need 12 guards in Bole. I will send the proforma on Thursday.', 'ከአቶ ዳዊት ጋር ተነጋገርኩ፣ 0911 22 33 44። በቦሌ 12 ጥበቃዎች ይፈልጋሉ። ሐሙስ ፕሮፎርማ እንልካለን።')} />
      : <div className="space-y-4">{match && <p className="rounded-xl bg-info-subtle/60 border border-info-line px-3 py-2 text-sm text-info-text">{L(`This will be added to ${match.name}, which is already in the CRM.`, `ይህ በCRM ውስጥ ላለው ${match.name} ይጨመራል።`)}</p>}<div className="grid sm:grid-cols-2 gap-4">{input('company', L('Client', 'ደንበኛ'))}{input('contact', L('Person', 'ሰው'))}{input('phone', L('Phone', 'ስልክ'))}{input('email', L('Email', 'ኢሜይል'))}{input('city', L('City', 'ከተማ'))}
        <Row label={L('Guards needed', 'የሚፈለጉ ጥበቃዎች')}><input className="v-input" type="number" min={0} value={c.guards || ''} onChange={(e) => setC({ ...c, guards: Number(e.target.value) || 0 })} /></Row><Row label={L('Next step', 'ቀጣይ እርምጃ')}><input className="v-input" value={c.nextStep} onChange={(e) => setC({ ...c, nextStep: e.target.value })} /></Row><DateInput label={L('When', 'መቼ')} value={ymd(c.nextStepAt)} onChange={(v: string) => setC({ ...c, nextStepAt: fromYmd(v) ?? '' })} /></div><p className="text-xs text-muted flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5" />{c.ai ? L('Read with AI writing. Phone numbers and emails were removed first.', 'በAI ተነቧል። ስልክና ኢሜይል አስቀድሞ ተወግዷል።') : L('Read on your own server. Nothing left the system.', 'በራስዎ ሰርቨር ላይ ተነቧል። ምንም ነገር ከሲስተሙ አልወጣም።')}</p></div>}</Modal>;
}

/** Hover or focus shows the exact numbers; the table under each chart holds them too. */
export function Tip({ children, tip }: { children: ReactNode; tip: ReactNode }) {
  return <div className="relative group outline-none" tabIndex={0}>{children}<div role="tooltip" className="pointer-events-none absolute z-20 left-1/2 -translate-x-1/2 bottom-full mb-1 hidden group-hover:block group-focus:block whitespace-nowrap rounded-lg border border-line bg-surface shadow-overlay px-3 py-2 text-xs text-ink">{tip}</div></div>;
}
export function useMonthName() { const L = useL(); return useMemo(() => (m: string) => { const i = Number(m.slice(5)) - 1; return L(['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][i], ['ጃንዩ', 'ፌብሩ', 'ማርች', 'ኤፕሪ', 'ሜይ', 'ጁን', 'ጁላይ', 'ኦገስ', 'ሴፕቴ', 'ኦክቶ', 'ኖቬም', 'ዲሴም'][i]); }, [L]); }
export const etb = (n: number) => `${short(n)}`;

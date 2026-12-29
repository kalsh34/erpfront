import { ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowLeft, ArrowUp, Bookmark, Download, HelpCircle, Inbox, RefreshCw, Search, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { DateInput } from '../../components/ui/CalendarDate';
import { useLang } from '../../i18n';
import { crm, errorText, Page, saveFile, useL, useLive } from './crm';
import { Skeleton } from './parts';

/**
 * ONE LIST FOR EVERY CRM PAGE. The server searches, filters, sorts and cuts into
 * pages; the address bar holds the choices, so Back, a refresh and a shared link
 * all show the same rows.
 */
export type Params = Record<string, string>;
export interface Col<T> { key: string; name: string; sort?: string; right?: boolean; show: (row: T) => ReactNode }
export interface Filter { key: string; name: string; options: [string, string][]; /** always in view, not behind the Filters button */ first?: boolean }
const PAGING = ['page', 'limit', 'sort', 'dir'];

export function useFilters(defaults: Params = {}) {
  const [sp, setSp] = useSearchParams();
  const get = (k: string) => sp.get(k) ?? defaults[k] ?? '';
  const set = useCallback((patch: Params) => setSp((prev) => {
    const next = new URLSearchParams(prev); if (!('page' in patch)) next.delete('page');
    for (const [k, v] of Object.entries(patch)) if (v === (defaults[k] ?? '')) next.delete(k); else next.set(k, v);
    return next;
  }, { replace: true }), [setSp]); // eslint-disable-line react-hooks/exhaustive-deps
  return { sp, get, set };
}

/** Title, one sentence about what the page is for, and a short explanation behind the question mark. */
export function Head({ title, purpose, help, action, back }: { title: ReactNode; purpose?: ReactNode; help?: string[]; action?: ReactNode; back?: { to: string; name: string } }) {
  const L = useL(); const [open, setOpen] = useState(false);
  return <header className="mb-4">{back && <BackLink {...back} />}
    <div className="flex flex-wrap items-start gap-3"><div className="flex-1 min-w-[240px]"><div className="flex items-center gap-2"><h1 className="text-xl font-bold text-ink break-words">{title}</h1>{!!help?.length && <button type="button" aria-expanded={open} aria-label={L('How this page works', 'ይህ ገጽ እንዴት ይሰራል')} title={L('How this page works', 'ይህ ገጽ እንዴት ይሰራል')} onClick={() => setOpen(!open)} className="text-muted hover:text-primary-600"><HelpCircle className="w-4 h-4" /></button>}</div>{purpose && <p className="text-sm text-muted mt-0.5">{purpose}</p>}</div>{action && <div className="flex flex-wrap gap-2">{action}</div>}</div>
    {open && <ul className="mt-3 rounded-xl border border-info-line bg-info-subtle/50 px-4 py-3 text-sm text-ink space-y-1.5 list-disc pl-8">{help!.map((h) => <li key={h}>{h}</li>)}</ul>}</header>;
}
/** Goes back to the list with the filters it had. */
export function BackLink({ to, name }: { to: string; name: string }) {
  let kept = ''; try { kept = sessionStorage.getItem(`crm-list:${to}`) ?? ''; } catch { /* storage is off */ }
  return <Link to={`${to}${kept}`} className="inline-flex items-center gap-1 text-xs text-muted hover:text-ink mb-2"><ArrowLeft className="w-3.5 h-3.5" />{name}</Link>;
}
export function Empty({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return <div className="text-center py-14 px-6"><div className="w-14 h-14 mx-auto rounded-full bg-canvas border border-line text-muted flex items-center justify-center">{icon ?? <Inbox className="w-6 h-6" />}</div><p className="mt-3 text-sm font-semibold text-ink">{title}</p>{text && <p className="mt-1 text-sm text-muted max-w-md mx-auto">{text}</p>}{action && <div className="mt-4 flex justify-center gap-2">{action}</div>}</div>;
}
export function Select({ name, value, options, any, onChange }: { name: string; value: string; options: [string, string][]; any?: string; onChange: (v: string) => void }) {
  return <select aria-label={name} title={name} className="v-input !py-2 !w-auto max-w-[220px]" value={value} onChange={(e) => onChange(e.target.value)}><option value="">{any ?? name}</option>{options.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>;
}
export function ExcelButton({ path, params }: { path: string; params: Params }) {
  const L = useL(); const lang = useLang(); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  return <span className="inline-flex items-center gap-2"><Button variant="outline" size="sm" disabled={busy} onClick={() => { setBusy(true); setError(''); saveFile(path, { ...params, lang }).catch((e) => setError(errorText(e))).finally(() => setBusy(false)); }}><Download className="w-3.5 h-3.5" />{busy ? L('Preparing…', 'በማዘጋጀት ላይ…') : 'Excel'}</Button>{error && <span role="alert" className="text-xs text-danger-text">{error}</span>}</span>;
}

interface Saved { _id: string; name: string; filters: Params }
export function Views({ page, now, onPick }: { page: string; now: Params; onPick: (f: Params) => void }) {
  const L = useL(); const [open, setOpen] = useState(false); const [rows, setRows] = useState<Saved[] | null>(null); const [name, setName] = useState(''); const [error, setError] = useState('');
  const load = () => crm.get<Saved[]>('/views', { page }).then(setRows).catch((e) => setError(errorText(e)));
  const act = (fn: () => Promise<unknown>) => { setError(''); fn().then(() => { setName(''); return load(); }).catch((e) => setError(errorText(e))); };
  return <div className="relative"><Button size="sm" variant="outline" aria-expanded={open} onClick={() => { setOpen(!open); if (!open) void load(); }}><Bookmark className="w-3.5 h-3.5" />{L('Saved views', 'የተቀመጡ እይታዎች')}</Button>
    {open && <div className="absolute right-0 z-30 mt-1 w-72 rounded-xl border border-line bg-surface shadow-overlay p-3 text-sm" onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }}>
      {rows?.length ? <ul className="-mx-1 mb-2 max-h-60 overflow-y-auto">{rows.map((v) => <li key={v._id} className="flex items-center"><button className="flex-1 min-w-0 truncate text-left px-2 py-1.5 rounded-lg text-ink hover:bg-surface-hover" onClick={() => { onPick(v.filters); setOpen(false); }}>{v.name}</button><button aria-label={L(`Delete ${v.name}`, `${v.name}ን ሰርዝ`)} className="p-1.5 text-muted hover:text-danger" onClick={() => act(() => crm.del(`/views/${v._id}`))}><Trash2 className="w-3.5 h-3.5" /></button></li>)}</ul> : <p className="text-xs text-muted mb-2">{rows ? L('Nothing saved yet. Set the filters you use often, then save them here.', 'ገና የተቀመጠ የለም። ብዙ ጊዜ የሚጠቀሙባቸውን ማጣሪያዎች ያዘጋጁ፣ ከዚያ እዚህ ያስቀምጡ።') : L('Loading…', 'በመጫን ላይ…')}</p>}
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim()) act(() => crm.post('/views', { page, name: name.trim(), filters: now })); }}><input aria-label={L('Name of this view', 'የእይታው ስም')} className="v-input !py-1.5" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder={L('Name of this view', 'የእይታው ስም')} /><Button size="sm" type="submit" disabled={!name.trim()}>{L('Save', 'አስቀምጥ')}</Button></form>{error && <p role="alert" className="mt-2 text-xs text-danger-text">{error}</p>}</div>}</div>;
}

export interface ListProps<T> {
  /** The page's own address: it names the saved views and lets a record lead back here. */
  page: string; path: string; cols: Col<T>[]; id?: (row: T) => string; link?: (row: T) => string | undefined; filters?: Filter[]; dates?: string; search?: string; fixed?: Params; defaults?: Params;
  empty: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }; exportAs?: string; /** for a list that is not under /crm */ load?: (params: Params) => Promise<Page<T>>; saved?: boolean; top?: (f: { get: (k: string) => string; set: (p: Params) => void }, data: any) => ReactNode; again?: unknown;
}
export function List<T extends { _id: string }>({ page, path, cols, link, filters = [], dates, search, fixed = {}, defaults = {}, empty, exportAs, top, again, load, saved = true }: ListProps<T>) {
  const L = useL(); const nav = useNavigate(); const { sp, get, set } = useFilters(defaults); const [typed, setTyped] = useState(get('search')); const [more, setMore] = useState(false);
  const keys = [...filters.map((f) => f.key), ...(dates ? ['from', 'to'] : []), ...(search ? ['search'] : [])]; const query = sp.toString();
  const params = useMemo(() => { const out: Params = { ...defaults, ...fixed }; new URLSearchParams(query).forEach((v, k) => { out[k] = v; }); Object.assign(out, fixed); return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== '')); }, [query, JSON.stringify(fixed)]); // eslint-disable-line react-hooks/exhaustive-deps
  const { data, error, reload } = useLive(() => (load ? load({ page: '1', ...params }) : crm.get<Page<T>>(path, { page: '1', ...params })), [path, params, again]);
  const [slow, setSlow] = useState(false); useEffect(() => { setSlow(true); }, [params]); useEffect(() => { setSlow(false); }, [data, error]);
  const now = get('search'); useEffect(() => { setTyped(now); }, [now]);
  useEffect(() => { if (typed.trim() === now) return; const id = setTimeout(() => set({ search: typed.trim() }), 300); return () => clearTimeout(id); }, [typed]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { try { sessionStorage.setItem(`crm-list:${page}`, query ? `?${query}` : ''); } catch { /* storage is off */ } }, [page, query]);
  const usual = (k: string) => defaults[k] ?? ''; const off = (k: string) => set({ [k]: usual(k) });
  const clear = () => { setTyped(''); set(Object.fromEntries([...active, 'search'].map((k) => [k, usual(k)]))); };
  // Filters that came with a link but have no box of their own still show as a chip, so nothing is hidden.
  const active = [...new Set([...keys, ...[...sp.keys()].filter((k) => !PAGING.includes(k) && !(k in defaults) && !(k in fixed))])].filter((k) => k !== 'search' && get(k) && get(k) !== usual(k));
  const label = (k: string) => { const f = filters.find((x) => x.key === k); return f ? `${f.name}: ${f.options.find(([o]) => o === get(k))?.[1] ?? get(k)}` : k === 'from' ? `${L('From', 'ከ')} ${get(k)}` : k === 'to' ? `${L('Until', 'እስከ')} ${get(k)}` : L('Chosen in the page before', 'ባለፈው ገጽ የተመረጠ'); };
  const first = filters.filter((f) => f.first); const rest = filters.filter((f) => !f.first); const restOn = rest.filter((f) => get(f.key)).length + (dates && (get('from') || get('to')) ? 1 : 0);
  const sort = (k: string) => set(get('sort') === k ? { dir: get('dir') === 'desc' ? '' : 'desc' } : { sort: k, dir: '' }); const any = active.length > 0 || !!now;
  const from = data && data.total ? (data.page - 1) * data.size + 1 : 0;
  return <div>{top?.({ get, set }, data)}
    <div className="flex flex-wrap items-center gap-2 mb-3">{search && <label className="relative flex-1 min-w-[200px] max-w-md"><Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input type="search" aria-label={search} className="v-input !pl-9 !py-2" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={search} /></label>}
      {first.map((f) => <Select key={f.key} name={f.name} value={get(f.key)} options={f.options} any={f.name} onChange={(v) => set({ [f.key]: v })} />)}
      {(rest.length > 0 || dates) && <Button size="sm" variant="outline" aria-expanded={more} onClick={() => setMore(!more)}><SlidersHorizontal className="w-3.5 h-3.5" />{L('Filters', 'ማጣሪያዎች')}{restOn > 0 && <span className="rounded-full bg-primary-600 text-white px-1.5 text-[10px]">{restOn}</span>}</Button>}
      <span className="ml-auto inline-flex flex-wrap items-center gap-2">{saved && <Views page={page} now={Object.fromEntries([...sp.entries()].filter(([k]) => k !== 'page'))} onPick={(f) => { set({ ...Object.fromEntries([...sp.keys()].map((k) => [k, ''])), ...f }); setTyped(f.search ?? ''); }} />}{exportAs && <ExcelButton path={`/export/${exportAs}`} params={params} />}</span></div>
    {more && <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 rounded-xl border border-line bg-surface p-4 mb-3">{rest.map((f) => <label key={f.key} className="block"><span className="v-label">{f.name}</span><select className="v-input !py-2" value={get(f.key)} onChange={(e) => set({ [f.key]: e.target.value })}><option value="">{L('All', 'ሁሉም')}</option>{f.options.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>)}
      {dates && <><DateInput label={`${dates}: ${L('from', 'ከ')}`} value={get('from')} max={get('to') || undefined} onChange={(v: string) => set({ from: v })} hideHint /><DateInput label={`${dates}: ${L('until', 'እስከ')}`} value={get('to')} min={get('from') || undefined} onChange={(v: string) => set({ to: v })} hideHint /></>}</div>}
    {any && <div className="flex flex-wrap items-center gap-1.5 mb-3">{active.map((k) => <button key={k} onClick={() => off(k)} className="inline-flex items-center gap-1 rounded-full border border-line bg-subtle px-2.5 py-1 text-xs text-ink hover:border-primary-300">{label(k)}<X className="w-3 h-3" aria-label={L('Remove', 'አስወግድ')} /></button>)}<button onClick={clear} className="text-xs font-medium text-primary-600 px-1.5">{L('Clear all', 'ሁሉንም አጽዳ')}</button></div>}
    {error ? <div role="alert" className="rounded-2xl border border-danger-line bg-danger-subtle/50 p-6 text-center text-sm text-danger-text">{error}<div className="mt-3"><Button size="sm" variant="outline" onClick={() => void reload()}><RefreshCw className="w-3.5 h-3.5" />{L('Try again', 'እንደገና ሞክር')}</Button></div></div>
      : !data ? <Skeleton /> : <div className={`bg-surface border border-line rounded-2xl overflow-hidden transition-opacity ${slow ? 'opacity-60' : ''}`} aria-busy={slow}>
        {!data.rows.length ? (any ? <Empty icon={<Search className="w-6 h-6" />} title={L('Nothing matches', 'የሚዛመድ የለም')} text={L('Try fewer filters or another word.', 'ማጣሪያዎችን ይቀንሱ ወይም ሌላ ቃል ይሞክሩ።')} action={<Button size="sm" variant="outline" onClick={clear}>{L('Clear all', 'ሁሉንም አጽዳ')}</Button>} /> : <Empty {...empty} />)
          : <><div className="hidden md:block overflow-x-auto"><table className="min-w-full text-sm"><thead className="bg-canvas border-b border-line"><tr className="text-left text-xs text-muted">{cols.map((c) => { const on = !!c.sort && get('sort') === c.sort; const down = get('dir') === 'desc'; return <th key={c.key} scope="col" aria-sort={on ? (down ? 'descending' : 'ascending') : undefined} className={`px-4 py-2.5 font-semibold whitespace-nowrap ${c.right ? 'text-right' : ''}`}>{c.sort ? <button className={`inline-flex items-center gap-1 hover:text-ink ${on ? 'text-ink' : ''}`} onClick={() => sort(c.sort!)}>{c.name}{on && (down ? <ArrowDown className="w-3 h-3" /> : <ArrowUp className="w-3 h-3" />)}</button> : c.name}</th>; })}</tr></thead>
            <tbody>{data.rows.map((r) => { const to = link?.(r); return <tr key={r._id} className={`border-b border-line last:border-0 ${to ? 'hover:bg-surface-hover cursor-pointer' : ''}`} onClick={(e) => { if (to && !(e.target as HTMLElement).closest('a,button,select,input') && !window.getSelection()?.toString()) nav(to); }}>{cols.map((c, i) => <td key={c.key} className={`px-4 py-2.5 align-top ${c.right ? 'text-right tabular-nums' : ''}`}>{i === 0 && to ? <Link to={to} className="text-ink hover:text-primary-600">{c.show(r)}</Link> : c.show(r)}</td>)}</tr>; })}</tbody></table></div>
            <ul className="md:hidden divide-y divide-line">{data.rows.map((r) => { const to = link?.(r); return <li key={r._id} className="p-4">{to ? <Link to={to} className="block text-sm font-medium text-ink">{cols[0].show(r)}</Link> : <div className="text-sm font-medium text-ink">{cols[0].show(r)}</div>}<dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">{cols.slice(1).map((c) => { const v = c.show(r); return v === null || v === undefined || v === '' || v === false ? null : <div key={c.key} className="min-w-0">{c.name && <dt className="text-muted">{c.name}</dt>}<dd className="text-ink break-words">{v}</dd></div>; })}</dl></li>; })}</ul></>}
        {data.total > 0 && <div className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-2.5 text-xs text-muted"><span role="status">{L(`${from}–${from + data.rows.length - 1} of ${data.total.toLocaleString('en-US')}`, `ከ${data.total.toLocaleString('en-US')} ውስጥ ${from}–${from + data.rows.length - 1}`)}</span><label className="inline-flex items-center gap-1.5">{L('Rows', 'ረድፎች')}<select className="bg-surface border border-line rounded-md px-1.5 py-1 text-ink" value={String(data.size)} onChange={(e) => set({ limit: e.target.value === '25' ? '' : e.target.value })}>{[...new Set([25, 50, 100, data.size])].sort((a, b) => a - b).map((n) => <option key={n}>{n}</option>)}</select></label>{data.pages > 1 && <span className="ml-auto inline-flex items-center gap-2"><Button size="sm" variant="outline" disabled={data.page <= 1} onClick={() => set({ page: String(data.page - 1) })}>{L('Back', 'ተመለስ')}</Button>{data.page} / {data.pages}<Button size="sm" variant="outline" disabled={data.page >= data.pages} onClick={() => set({ page: String(data.page + 1) })}>{L('Next', 'ቀጣይ')}</Button></span>}</div>}</div>}
  </div>;
}
export function TabBar({ tabs, value, onPick, label }: { tabs: [string, ReactNode, number?][]; value: string; onPick: (k: string) => void; label: string }) {
  return <div className="flex gap-1 mb-5 overflow-x-auto overflow-y-hidden no-scrollbar border-b border-line" role="tablist" aria-label={label}>{tabs.map(([k, n, count]) => <button key={k} role="tab" aria-selected={value === k} onClick={() => onPick(k)} className={`px-3.5 py-2.5 text-sm whitespace-nowrap border-b-2 -mb-px ${value === k ? 'border-primary-600 text-ink font-semibold' : 'border-transparent text-muted hover:text-ink'}`}>{n}{!!count && <span className="ml-1.5 rounded-full bg-subtle px-1.5 py-0.5 text-[11px] text-ink tabular-nums">{count}</span>}</button>)}</div>;
}
/** `[key, name]` pairs for a select box. */
export const pairs = (o: Record<string, { n?: { en: string; am: string }; en?: string; am?: string }>, b: (x: any) => string): [string, string][] => Object.entries(o).map(([k, v]) => [k, b(v.n ?? v)]);

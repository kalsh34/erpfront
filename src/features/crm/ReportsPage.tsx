import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, FileBarChart, RefreshCw, X } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { DateInput, DateText } from '../../components/ui/CalendarDate';
import { Bi, CONTRACT, crm, money, PROFORMA, Setup, TENDER, useBi, useL, useLive, useSetup, ymd } from './crm';
import { ErrorBar, PAGE, Skeleton } from './parts';
import { Empty, ExcelButton, Head, pairs, Params, Select, TabBar, useFilters, Views } from './table';
import { Charts } from './InsightsPage';

/** Reports: each one is worked out on the server, and the Excel file holds exactly the same rows. */
interface About { key: string; name: Bi; about: Bi; filters: string[] }
interface Column { key: string; name: Bi; kind: 'text' | 'money' | 'number' | 'date' | 'percent' }
type Cell = string | number | boolean | null | undefined | Bi;
interface Report extends About { month?: boolean; columns: Column[]; rows: (Record<string, Cell> & { link?: string })[]; totals?: Record<string, Cell>; note?: Bi; total: number; page: number; pages: number; size: number }

function filterOptions(key: string, setup: Setup, b: (x: Bi) => string, L: (a: string, b: string) => string): { name: string; options: [string, string][] } | null {
  const list = (k: 'units' | 'sources' | 'orgTypes' | 'statuses') => setup.lists[k].map((x) => [x.key, b(x)] as [string, string]);
  return ({
    ownerId: { name: L('Any salesperson', 'ማንኛውም ሽያጭ ሠራተኛ'), options: setup.owners.map((o) => [o._id, o.name] as [string, string]) }, unit: { name: L('Any business unit', 'ማንኛውም የሥራ ክፍል'), options: list('units') }, source: { name: L('Any source', 'ማንኛውም ምንጭ'), options: list('sources') }, orgType: { name: L('Any organization', 'ማንኛውም ድርጅት'), options: list('orgTypes') },
    stage: { name: L('Any stage', 'ማንኛውም ደረጃ'), options: setup.pipeline.stages.map((s) => [s.key, b(s.name)] as [string, string]) }, accountStatus: { name: L('Any client status', 'ማንኛውም የደንበኛ ሁኔታ'), options: list('statuses') }, result: { name: L('Won and lost', 'የተሳኩ እና ያልተሳኩ'), options: [['WON', L('Won', 'የተሳኩ')], ['LOST', L('Lost', 'ያልተሳኩ')]] as [string, string][] },
    proformaStatus: { name: L('Any proforma status', 'ማንኛውም የፕሮፎርማ ሁኔታ'), options: pairs(PROFORMA, b) }, tenderState: { name: L('Any tender status', 'ማንኛውም የጨረታ ሁኔታ'), options: pairs(TENDER, b) }, contractState: { name: L('Any agreement status', 'ማንኛውም የውል ሁኔታ'), options: pairs(CONTRACT, b) },
  } as Record<string, { name: string; options: [string, string][] }>)[key] ?? null;
}

export default function ReportsPage() {
  const L = useL(); const b = useBi(); const { setup, error } = useSetup(); const [sp, setSp] = useSearchParams(); const tab = sp.get('tab') === 'charts' ? 'charts' : 'reports'; const { data, error: failed } = useLive(() => crm.get<About[]>('/reports'), []);
  if (!setup) return <div className={PAGE}><ErrorBar text={error} />{!error && <Skeleton rows={4} />}</div>;
  return <div className={PAGE}><Head title={L('Reports and insights', 'ሪፖርቶች እና ትንታኔ')} purpose={L('Lists with exact numbers, and charts that show the direction.', 'ትክክለኛ ቁጥር ያላቸው ዝርዝሮች እና አቅጣጫን የሚያሳዩ ገበታዎች።')} help={[L('Open a report, choose dates and filters, sort by any column, and download it to Excel. The file has the same rows as the page.', 'ሪፖርት ይክፈቱ፣ ቀኖችን እና ማጣሪያዎችን ይምረጡ፣ በማንኛውም ዓምድ ይደርድሩ፣ ወደ Excel ያውርዱ። ፋይሉ ከገጹ ጋር ተመሳሳይ ረድፎች አሉት።'), L('Pipeline values are estimates. Signed agreements are what clients agreed to pay. Money that was really received is not kept in this system.', 'የሂደት ዋጋዎች ግምቶች ናቸው። የተፈረሙ ውሎች ደንበኞች ለመክፈል የተስማሙት ነው። በእርግጥ የተቀበልነው ገንዘብ በዚህ ሲስተም አይመዘገብም።')]} />
    <TabBar label={L('Reports', 'ሪፖርቶች')} value={tab} onPick={(k) => setSp(k === 'charts' ? { tab: k } : {}, { replace: true })} tabs={[['reports', L('Reports', 'ሪፖርቶች')], ['charts', L('Charts', 'ገበታዎች')]]} />
    {tab === 'charts' ? <Charts setup={setup} /> : <><ErrorBar text={failed} />{data ? <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">{data.map((r) => <li key={r.key}><Link to={`/crm/reports/${r.key}`} className="v-card-interactive p-4 block h-full"><span className="flex items-center gap-2 text-sm font-semibold text-ink"><FileBarChart className="w-4 h-4 text-primary-600 shrink-0" />{b(r.name)}</span><span className="block text-xs text-muted mt-1.5">{b(r.about)}</span></Link></li>)}</ul> : !failed && <Skeleton rows={3} />}</>}</div>;
}

/** A period most people ask for, as two days. */
function periods(L: (a: string, b: string) => string): [string, string, string, string][] {
  const n = new Date(); const y = n.getFullYear(); const m = n.getMonth(); const q = Math.floor(m / 3) * 3; const d = (a: number, c: number, e: number) => ymd(new Date(a, c, e));
  return [['month', L('This month', 'ይህ ወር'), d(y, m, 1), d(y, m + 1, 0)], ['last', L('Last month', 'ያለፈው ወር'), d(y, m - 1, 1), d(y, m, 0)], ['quarter', L('This quarter', 'ይህ ሩብ ዓመት'), d(y, q, 1), d(y, q + 3, 0)], ['year', L('This year', 'ይህ ዓመት'), d(y, 0, 1), d(y, 12, 0)], ['before', L('Last year', 'ያለፈው ዓመት'), d(y - 1, 0, 1), d(y - 1, 12, 0)]];
}
/** Dates as one choice. "Own dates" opens the two date boxes. */
export function PeriodPicker({ from, to, onChange, any }: { from: string; to: string; onChange: (from: string, to: string) => void; any: string }) {
  const L = useL(); const list = periods(L); const now = list.find(([, , f, t]) => f === from && t === to)?.[0] ?? (from || to ? 'own' : ''); const [own, setOwn] = useState(now === 'own'); useEffect(() => { if (now === 'own') setOwn(true); }, [now]); const shown = own && (now === 'own' || !now) ? 'own' : now;
  return <><Select name={L('Period', 'ጊዜ')} value={shown} any={any} options={[...list.filter(([, n]) => n !== any).map(([k, n]) => [k, n] as [string, string]), ['own', L('Own dates…', 'የራስዎ ቀኖች…')]]} onChange={(k) => { if (k === 'own') { setOwn(true); return; } setOwn(false); const p = list.find(([x]) => x === k); onChange(p?.[2] ?? '', p?.[3] ?? ''); }} />{shown === 'own' && <><div className="w-40"><DateInput ariaLabel={L('From', 'ከ')} value={from} max={to || undefined} onChange={(v: string) => onChange(v, to)} hideHint /></div><span className="text-sm text-muted">–</span><div className="w-40"><DateInput ariaLabel={L('Until', 'እስከ')} value={to} min={from || undefined} onChange={(v: string) => onChange(from, v)} hideHint /></div></>}</>;
}

export function ReportPage() {
  const { key = '' } = useParams(); const L = useL(); const b = useBi(); const { setup, error: setupError } = useSetup(); const { sp, get, set } = useFilters(); const query = sp.toString(); const params: Params = Object.fromEntries([...sp.entries()].filter(([, v]) => v)); const { data: r, error, reload } = useLive(() => crm.get<Report>(`/reports/${key}`, { page: '1', ...params }), [key, query]);
  if (!setup || !r) return <div className={PAGE}><ErrorBar text={error || setupError} />{error ? <Button variant="outline" onClick={() => void reload()}><RefreshCw className="w-4 h-4" />{L('Try again', 'እንደገና ሞክር')}</Button> : <Skeleton rows={4} />}</div>;
  const show = (v: Cell, kind: Column['kind']) => { if (v === null || v === undefined || v === '') return null; const x = typeof v === 'object' ? b(v) : v; return kind === 'money' ? money(Number(x)) : kind === 'percent' ? `${x}%` : kind === 'number' ? Number(x).toLocaleString('en-US') : kind === 'date' ? <DateText value={String(x)} /> : String(x); }; const right = (c: Column) => ['money', 'number', 'percent'].includes(c.kind);
  const active = [...sp.keys()].filter((k) => !['page', 'limit', 'sort', 'dir'].includes(k) && get(k)); const clear = () => set(Object.fromEntries(active.map((k) => [k, '']))); const from = r.total ? (r.page - 1) * r.size + 1 : 0; const sort = (k: string) => set(get('sort') === k ? { dir: get('dir') === 'desc' ? '' : 'desc' } : { sort: k, dir: '' });
  return <div className={PAGE}><Head back={{ to: '/crm/reports', name: L('Reports', 'ሪፖርቶች') }} title={b(r.name)} purpose={b(r.about)} /><ErrorBar text={error} />
    <div className="flex flex-wrap items-center gap-2 mb-4"><PeriodPicker from={get('from')} to={get('to')} any={r.month ? L('This month', 'ይህ ወር') : L('All time', 'ሁልጊዜ')} onChange={(f, t) => set({ from: f, to: t })} />{r.filters.map((k) => { const o = filterOptions(k, setup, b, L); return o && <Select key={k} name={o.name} any={o.name} value={get(k)} options={o.options} onChange={(v) => set({ [k]: v })} />; })}{active.length > 0 && <button onClick={clear} className="inline-flex items-center gap-1 text-xs font-medium text-primary-600 px-1.5"><X className="w-3 h-3" />{L('Clear all', 'ሁሉንም አጽዳ')}</button>}
      <span className="ml-auto inline-flex gap-2"><Views page={`report:${key}`} now={Object.fromEntries([...sp.entries()].filter(([k]) => k !== 'page'))} onPick={(f) => set({ ...Object.fromEntries([...sp.keys()].map((k) => [k, ''])), ...f })} />{setup.can.export && <ExcelButton path={`/export/report/${key}`} params={params} />}</span></div>
    {r.note && <p className="mb-3 text-sm text-muted">{b(r.note)}</p>}
    <div className="bg-surface border border-line rounded-2xl overflow-hidden">{!r.rows.length ? <Empty icon={<FileBarChart className="w-6 h-6" />} title={L('Nothing in this report', 'በዚህ ሪፖርት ምንም የለም')} text={active.length ? L('Try fewer filters or a longer period.', 'ማጣሪያዎችን ይቀንሱ ወይም ረዘም ያለ ጊዜ ይምረጡ።') : L('It fills as you work in the CRM.', 'በCRM ውስጥ ሲሠሩ ይሞላል።')} action={active.length > 0 && <Button size="sm" variant="outline" onClick={clear}>{L('Clear all', 'ሁሉንም አጽዳ')}</Button>} />
      : <div className="overflow-x-auto"><table className="min-w-full text-sm"><thead className="bg-canvas border-b border-line"><tr className="text-left text-xs text-muted">{r.columns.map((c) => { const on = get('sort') === c.key; return <th key={c.key} scope="col" aria-sort={on ? (get('dir') === 'desc' ? 'descending' : 'ascending') : undefined} className={`px-4 py-2.5 font-semibold whitespace-nowrap ${right(c) ? 'text-right' : ''}`}><button className={`inline-flex items-center gap-1 hover:text-ink ${on ? 'text-ink' : ''}`} onClick={() => sort(c.key)}>{b(c.name)}{on && (get('dir') === 'desc' ? <ArrowDown className="w-3 h-3" /> : <ArrowUp className="w-3 h-3" />)}</button></th>; })}</tr></thead>
        <tbody>{r.rows.map((row, i) => <tr key={i} className="border-b border-line last:border-0">{r.columns.map((c, j) => <td key={c.key} className={`px-4 py-2 align-top text-ink ${right(c) ? 'text-right tabular-nums whitespace-nowrap' : ''}`}>{j === 0 && row.link ? <Link className="text-primary-600 hover:underline" to={row.link}>{show(row[c.key], c.kind)}</Link> : show(row[c.key], c.kind)}</td>)}</tr>)}</tbody>
        {r.totals && <tfoot className="border-t-2 border-line bg-canvas"><tr className="font-semibold text-ink">{r.columns.map((c, j) => <td key={c.key} className={`px-4 py-2.5 ${right(c) ? 'text-right tabular-nums whitespace-nowrap' : ''}`}>{j === 0 ? L('Total', 'ድምር') : show(r.totals![c.key], c.kind)}</td>)}</tr></tfoot>}</table></div>}
      {r.total > 0 && <div className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-2.5 text-xs text-muted"><span role="status">{L(`${from}–${from + r.rows.length - 1} of ${r.total}`, `ከ${r.total} ውስጥ ${from}–${from + r.rows.length - 1}`)}{r.totals && r.pages > 1 && ` · ${L('the total covers all pages', 'ድምሩ ሁሉንም ገጾች ያካትታል')}`}</span>{r.pages > 1 && <span className="ml-auto inline-flex items-center gap-2"><Button size="sm" variant="outline" disabled={r.page <= 1} onClick={() => set({ page: String(r.page - 1) })}>{L('Back', 'ተመለስ')}</Button>{r.page} / {r.pages}<Button size="sm" variant="outline" disabled={r.page >= r.pages} onClick={() => set({ page: String(r.page + 1) })}>{L('Next', 'ቀጣይ')}</Button></span>}</div>}</div></div>;
}

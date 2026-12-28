import { FormEvent, ReactNode, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, Bot, CalendarClock, CheckCircle2, ClipboardPaste, Loader2, Plus, Search, Sparkles, Target, TrendingUp, Users } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { useAuthStore } from '../../stores/authStore';
import { Action, Activity, crm, Deal, Draft, errorText, many, MonthForecast, money, Renewal, short, useBi, useL, useLive, useSetup } from './crm';
import { CaptureModal, Chip, DealForm, DraftCard, ErrorBar, PAGE, Ring, Section, Skeleton, Suggestion, When } from './parts';

interface Today { month: MonthForecast; target: number; open: { count: number; value: number; monthly: number }; atRisk: Deal[]; atRiskCount: number; clients: number; deals: number; tasks: Activity[]; actions: Action[]; renewals: Renewal[]; renewalCount: number; lastAgentRunAt?: string | null }
interface Query { intent: string; status: string; atRisk: boolean; mine: boolean; minValue: number; maxValue: number; quietDays: number; stage: string; closing: string; words: string; draft: boolean }
interface Answer { query: Query; deals?: Deal[]; renewals?: Renewal[]; activities?: Activity[] }

function Tile({ icon, label, value, hint, to }: { icon: ReactNode; label: string; value: string; hint?: ReactNode; to?: string }) {
  const body = <><div className="flex items-center gap-2 text-xs text-muted">{icon}{label}</div><p className="text-2xl font-bold text-ink mt-1.5 tabular-nums">{value}</p>{hint && <div className="text-xs text-muted mt-1">{hint}</div>}</>;
  return to ? <Link to={to} className="v-card-interactive p-4 block">{body}</Link> : <div className="bg-surface border border-line rounded-2xl shadow-card p-4">{body}</div>;
}
export function DealRow({ d }: { d: Deal }) {
  const L = useL(); const b = useBi();
  return <Link to={`/crm/deals/${d._id}`} className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-surface-hover transition-colors"><Ring value={d.chance} size={36} label={L('Win chance', 'የማሸነፍ ዕድል')} />
    <span className="flex-1 min-w-0"><span className="block text-sm font-medium text-ink truncate">{d.title}</span><span className="block text-xs text-muted truncate">{d.account?.name} · {b(d.stageName)}{d.risks[0] ? ` · ${b(d.risks[0].text)}` : ''}</span></span><span className="text-sm font-semibold text-ink tabular-nums">{short(d.value)}</span></Link>;
}
function RenewalRow({ r }: { r: Renewal }) {
  const L = useL();
  return <Link to={`/crm/clients/${r.accountId}`} className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-surface-hover transition-colors"><Ring value={r.score} size={36} label={L('Client health', 'የደንበኛ ጤንነት')} /><span className="flex-1 min-w-0"><span className="block text-sm font-medium text-ink truncate">{r.name}</span><span className="block text-xs text-muted">{r.actual}/{r.agreed} {L('guards', 'ጥበቃዎች')}{r.renewing ? ` · ${L('renewal started', 'እድሳት ተጀምሯል')}` : ''}</span></span>
    <Chip tone={r.daysLeft < 0 ? 'bad' : r.daysLeft <= 30 ? 'warn' : 'plain'}>{r.daysLeft < 0 ? L(`ended ${-r.daysLeft} days ago`, `ከ${-r.daysLeft} ቀን በፊት አልቋል`) : L(`${r.daysLeft} days left`, `${r.daysLeft} ቀን ቀርቷል`)}</Chip></Link>;
}

function CommandBar({ canWrite, onDrafts }: { canWrite: boolean; onDrafts: () => void }) {
  const L = useL(); const b = useBi(); const { setup } = useSetup(); const [text, setText] = useState(''); const [busy, setBusy] = useState(false); const [a, setA] = useState<Answer | null>(null); const [error, setError] = useState(''); const [made, setMade] = useState('');
  const examples = [L('At-risk deals over 500k', 'ስጋት ላይ ያሉ ከ500k በላይ'), L('Deals quiet for 7 days, draft follow-ups', 'ለ7 ቀን ዝም ያሉ፣ ረቂቅ ጻፍ'), L('Agreements ending soon', 'በቅርቡ የሚያልቁ ውሎች'), L('What was said about price?', 'ስለ ዋጋ ምን ተባለ?')];
  const ask = async (q: string) => { if (!q.trim()) return; setText(q); setBusy(true); setError(''); setMade(''); try { setA(await crm.post<Answer>('/ask', { text: q })); } catch (e) { setError(errorText(e)); } finally { setBusy(false); } };
  const q = a?.query; const stage = setup?.pipeline.stages.find((s) => s.key === q?.stage);
  const chips = !q || q.intent !== 'DEALS' ? [] : [q.status === 'WON' ? L('Won', 'የተሳኩ') : q.status === 'LOST' ? L('Lost', 'ያልተሳኩ') : L('Open', 'ክፍት'), q.atRisk && L('at risk', 'ስጋት ላይ'), q.mine && L('mine', 'የእኔ'), q.minValue && `≥ ${money(q.minValue)}`, q.maxValue && `≤ ${money(q.maxValue)}`, q.quietDays && L(`quiet ${q.quietDays}+ days`, `${q.quietDays}+ ቀን ዝም ያሉ`), stage && b(stage.name), q.closing && { THIS_MONTH: L('closing this month', 'በዚህ ወር የሚዘጉ'), NEXT_MONTH: L('closing next month', 'በሚቀጥለው ወር የሚዘጉ'), OVERDUE: L('close date passed', 'የመዝጊያ ቀን ያለፈ') }[q.closing], q.words && `"${q.words}"`].filter(Boolean) as string[];
  const drafts = async () => { if (!a?.deals) return; setBusy(true); try { const r = await crm.post<{ made: number; skipped: number }>('/drafts', { dealIds: a.deals.slice(0, 25).map((d) => d._id) }); setMade(L(`${!r.made ? 'No new drafts.' : `${r.made === 1 ? '1 draft is' : `${r.made} drafts are`} ready below.`}${r.skipped ? ` ${r.skipped} skipped: a draft is already waiting, or the person cannot be contacted.` : ''}`, `${r.made} ረቂቆች ከታች ተዘጋጅተዋል።${r.skipped ? ` ${r.skipped} ታልፈዋል።` : ''}`)); onDrafts(); } catch (e) { setError(errorText(e)); } finally { setBusy(false); } };
  const empty = a && !(a.deals?.length || a.renewals?.length || a.activities?.length);
  return <div className="rounded-2xl p-5 sm:p-6 mb-5 bg-gradient-to-br from-navy-900 via-navy-850 to-primary-800 text-white shadow-card">
    <form onSubmit={(e: FormEvent) => { e.preventDefault(); void ask(text); }} className="flex items-center gap-2 rounded-xl bg-white/10 border border-white/20 focus-within:border-white/60 px-3"><Search className="w-4 h-4 opacity-70 shrink-0" /><input aria-label={L('Ask about your deals', 'ስለ ስምምነቶች ይጠይቁ')} value={text} onChange={(e) => setText(e.target.value)} placeholder={L('Ask in your own words, in English or Amharic…', 'በራስዎ ቃላት ይጠይቁ፣ በአማርኛ ወይም በእንግሊዝኛ…')} className="flex-1 min-w-0 bg-transparent py-3 text-sm outline-none placeholder:text-white/60" /><button disabled={busy || !text.trim()} className="px-3 py-1.5 rounded-lg bg-white text-navy-900 text-xs font-semibold disabled:opacity-50">{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : L('Ask', 'ጠይቅ')}</button></form>
    <div className="flex flex-wrap gap-2 mt-3">{examples.map((x) => <button key={x} onClick={() => void ask(x)} className="text-xs rounded-full border border-white/20 px-3 py-1 text-white/85 hover:bg-white/10">{x}</button>)}</div>
    {error && <p className="mt-3 text-sm text-red-200">{error}</p>}
    {a && <div className="mt-4 rounded-xl bg-surface text-ink p-3"><div className="flex flex-wrap items-center gap-2 px-1 pb-2">{chips.length > 0 && <span className="text-xs text-muted">{L('I looked for:', 'የፈለግሁት፦')}</span>}{chips.map((c) => <Chip key={c} tone="info">{c}</Chip>)}{a.deals && <span className="text-xs text-muted">{L(many(a.deals.length, 'deal'), `${a.deals.length} ስምምነቶች`)} · {money(a.deals.reduce((s, d) => s + d.value, 0))} {L('ETB', 'ብር')}</span>}
      <button className="ml-auto text-xs text-muted hover:text-ink" onClick={() => setA(null)}>{L('Close', 'ዝጋ')}</button></div>
      {empty && <p className="px-1 py-3 text-sm text-muted">{L('Nothing matches. Try fewer words.', 'የሚዛመድ የለም። በጥቂት ቃላት ይሞክሩ።')}</p>}
      <div className="max-h-80 overflow-y-auto">{a.deals?.map((d) => <DealRow key={d._id} d={d} />)}{a.renewals?.map((r) => <RenewalRow key={r.accountId} r={r} />)}
        {a.activities?.map((x) => <Link key={x._id} to={x.dealId ? `/crm/deals/${x.dealId}` : `/crm/clients/${x.accountId}`} className="block px-3 py-2.5 rounded-xl hover:bg-surface-hover"><p className="text-sm text-ink"><b className="font-medium">{x.accountName}</b> · {x.subject || x.body.slice(0, 90)}</p>{x.subject && x.body && <p className="text-xs text-muted line-clamp-2">{x.body}</p>}<p className="text-[11px] text-muted mt-0.5"><When date={x.at} /></p></Link>)}</div>
      {q?.draft && canWrite && !!a.deals?.length && !made && <div className="flex justify-end pt-2"><Button size="sm" disabled={busy} onClick={() => void drafts()}><Sparkles className="w-3.5 h-3.5" />{L(`Write ${many(Math.min(25, a.deals.length), 'draft')}`, `${Math.min(25, a.deals.length)} ረቂቆች ጻፍ`)}</Button></div>}{made && <p className="px-1 pt-2 text-sm text-success-text">{made}</p>}</div>}
  </div>;
}

export default function TodayPage() {
  const L = useL(); const nav = useNavigate(); const user = useAuthStore((s) => s.user); const { setup, error: setupError } = useSetup();
  const { data, error, reload } = useLive(() => crm.get<Today>('/today'), []); const drafts = useLive(() => crm.get<Draft[]>('/drafts'), []);
  const [modal, setModal] = useState<'' | 'note' | 'deal'>(''); const [running, setRunning] = useState(false); const [note, setNote] = useState(''); const [fail, setFail] = useState('');
  const refresh = () => { void reload(); void drafts.reload(); };
  if (!data || !setup) return <div className={PAGE}><ErrorBar text={error || setupError} /><Skeleton rows={4} /></div>;
  const w = setup.can.write; const reached = data.target ? Math.min(100, Math.round((data.month.won / data.target) * 100)) : 0;
  const runAgents = async () => { setRunning(true); setFail(''); try { const r = await crm.post<{ proposed?: number; created?: number }>('/actions/run'); setNote(L('The agents checked everything.', 'ረዳቶቹ ሁሉንም አረጋግጠዋል።')); void r; refresh(); } catch (e) { setFail(errorText(e)); } finally { setRunning(false); } };
  const done = async (id: string) => { try { await crm.put(`/activities/${id}`, { done: true }); void reload(); } catch (e) { setFail(errorText(e)); } };
  return <div className={PAGE}>
    <div className="flex flex-wrap items-center justify-between gap-3 mb-4"><div><h1 className="text-xl font-bold text-ink">{L(`Hello ${user?.firstName ?? ''}`, `ሰላም ${user?.firstName ?? ''}`)}</h1><p className="text-sm text-muted">{L(`${many(data.tasks.length, 'task')} this week, ${many(data.actions.length, 'suggestion')} waiting`, `በዚህ ሳምንት ${data.tasks.length} ተግባራት፣ ${data.actions.length} ሐሳቦች ይጠብቃሉ`)}</p></div>
      <div className="flex gap-2">{w && <Button variant="outline" onClick={() => setModal('note')}><ClipboardPaste className="w-4 h-4" />{L('Add from a note', 'ከማስታወሻ ጨምር')}</Button>}{setup.can.deal && <Button onClick={() => setModal('deal')}><Plus className="w-4 h-4" />{L('New deal', 'አዲስ ስምምነት')}</Button>}</div></div>
    <ErrorBar text={fail || error} onClose={() => setFail('')} />
    {!data.deals && !data.clients && setup.can.manage && <div className="mb-5 rounded-2xl border border-info-line bg-info-subtle/50 p-4 flex flex-wrap items-center gap-3"><Sparkles className="w-5 h-5 text-info-text" /><p className="flex-1 text-sm text-ink">{L('Start with what you already have: bring your companies and open proformas in from the ERP. It takes one click and changes nothing there.', 'ባለዎት ይጀምሩ፦ ድርጅቶችዎን እና ክፍት ፕሮፎርማዎችን ከሲስተሙ ያስገቡ። አንድ ጠቅታ ብቻ ነው፣ እዚያ ምንም አይቀይርም።')}</p><Link to="/crm/settings?tab=import"><Button size="sm">{L('Import from the ERP', 'ከሲስተሙ አስገባ')}</Button></Link></div>}
    <CommandBar canWrite={w} onDrafts={refresh} />
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
      <Tile icon={<Target className="w-4 h-4" />} label={L('Won this month', 'በዚህ ወር የተሳካ')} value={short(data.month.won)} hint={data.target ? <><div className="h-1.5 rounded-full bg-subtle-hover overflow-hidden mt-1.5 mb-1"><div className="h-full bg-primary-600 rounded-full" style={{ width: `${reached}%` }} /></div>{L(`${reached}% of ${short(data.target)}`, `ከ${short(data.target)} ውስጥ ${reached}%`)}</> : L('contract value, ETB', 'የውል ዋጋ፣ ብር')} />
      <Tile icon={<TrendingUp className="w-4 h-4" />} label={L('Expected this month', 'በዚህ ወር የሚጠበቅ')} value={short(data.month.expected)} hint={L(`likely between ${short(data.month.low)} and ${short(data.month.high)}`, `ምናልባት ከ${short(data.month.low)} እስከ ${short(data.month.high)}`)} to="/crm/insights" />
      <Tile icon={<Users className="w-4 h-4" />} label={L('Open deals', 'ክፍት ስምምነቶች')} value={String(data.open.count)} hint={L(`${short(data.open.monthly)} a month if all are won`, `ሁሉም ከተሳኩ በወር ${short(data.open.monthly)}`)} to="/crm/pipeline" />
      <Tile icon={<AlertTriangle className="w-4 h-4" />} label={L('Need attention', 'ትኩረት የሚሹ')} value={String(data.atRiskCount)} hint={L(data.atRiskCount === 1 ? 'deal at risk' : 'deals at risk', 'ስጋት ላይ ያሉ ስምምነቶች')} to="/crm/pipeline?risk=1" />
    </div>
    <div className="grid lg:grid-cols-5 gap-5">
      <div className="lg:col-span-3 space-y-5">
        <Section title={<span className="flex items-center gap-2"><Bot className="w-4 h-4 text-primary-600" />{L('Your agents suggest', 'ረዳቶችዎ ይመክራሉ')}</span>} hint={L('Nothing happens until you agree.', 'እርስዎ ካልተስማሙ ምንም አይሆንም።')} action={setup.can.agent && <Button size="sm" variant="outline" disabled={running} onClick={() => void runAgents()}>{running ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}{L('Check now', 'አሁን ፈትሽ')}</Button>}>
          {note && <p className="text-xs text-success-text mb-2">{note}</p>}
          <div className="space-y-2.5">{data.actions.slice(0, 8).map((a) => <Suggestion key={a._id} a={a} setup={setup} onDone={(m) => { setNote(m === 'draft' ? L('The draft is ready below.', 'ረቂቁ ከታች ተዘጋጅቷል።') : m ? L('Done.', 'ተከናውኗል።') : ''); refresh(); }} />)}
            {!data.actions.length && <p className="text-sm text-muted py-6 text-center">{L('Nothing to suggest. Everything is up to date.', 'ምንም ሐሳብ የለም። ሁሉም ወቅታዊ ነው።')}</p>}{data.actions.length > 8 && <p className="text-xs text-muted text-center">{L(`${data.actions.length - 8} more will show as you go.`, `ተጨማሪ ${data.actions.length - 8} ይከተላሉ።`)}</p>}</div>
        </Section>
        {!!drafts.data?.length && <Section title={L(`Drafts waiting to be sent (${drafts.data.length})`, `ለመላክ የሚጠብቁ ረቂቆች (${drafts.data.length})`)} hint={L('You send them from your own email or WhatsApp.', 'ከራስዎ ኢሜይል ወይም WhatsApp ይልካሉ።')}><div className="space-y-3">{drafts.data.slice(0, 10).map((d) => <div key={d._id}><p className="text-xs font-medium text-ink mb-1">{d.accountName}</p><DraftCard d={d} canWrite={w} onChange={refresh} /></div>)}</div></Section>}
      </div>
      <div className="lg:col-span-2 space-y-5">
        <Section title={L('My tasks', 'የእኔ ተግባራት')}>{data.tasks.length ? <ul className="space-y-1">{data.tasks.map((t) => { const late = !!t.dueAt && new Date(t.dueAt) < new Date(new Date().toDateString()); return <li key={t._id} className="flex items-start gap-2.5 py-1.5">{w && <button aria-label={L(`Mark "${t.subject}" as done`, `"${t.subject}" ተከናውኗል`)} onClick={() => void done(t._id)} className="mt-0.5 text-muted hover:text-success"><CheckCircle2 className="w-5 h-5" /></button>}<Link to={t.dealId ? `/crm/deals/${t.dealId}` : `/crm/clients/${t.accountId}`} className="flex-1 min-w-0"><span className="block text-sm text-ink break-words">{t.subject}</span><span className={`block text-xs ${late ? 'text-danger-text font-medium' : 'text-muted'}`}>{t.accountName} · <When date={t.dueAt} /></span></Link></li>; })}</ul> : <p className="text-sm text-muted">{L('No tasks for the next 7 days.', 'ለሚቀጥሉት 7 ቀናት ተግባር የለም።')}</p>}</Section>
        <Section title={<span className="flex items-center gap-2"><CalendarClock className="w-4 h-4" />{L('Agreements ending', 'የሚያልቁ ውሎች')}</span>} hint={L('From your company and site records', 'ከድርጅት እና ሳይት መዝገብዎ')}>{data.renewals.length ? <div className="-mx-2">{data.renewals.map((r) => <RenewalRow key={r.accountId} r={r} />)}{data.renewalCount > data.renewals.length && <p className="px-3 pt-1 text-xs text-muted">{L(`and ${data.renewalCount - data.renewals.length} more`, `እና ${data.renewalCount - data.renewals.length} ተጨማሪ`)}</p>}</div> : <p className="text-sm text-muted">{L('No agreement is ending soon.', 'በቅርቡ የሚያልቅ ውል የለም።')}</p>}</Section>
        {!!data.atRisk.length && <Section title={L('Deals at risk', 'ስጋት ላይ ያሉ ስምምነቶች')}><div className="-mx-2">{data.atRisk.map((d) => <DealRow key={d._id} d={d} />)}</div></Section>}
      </div>
    </div>
    {modal === 'note' && <CaptureModal onClose={() => setModal('')} onSaved={(d, a) => nav(d ? `/crm/deals/${d}` : `/crm/clients/${a}`)} />}{modal === 'deal' && <DealForm setup={setup} onClose={() => setModal('')} onSaved={(id) => nav(`/crm/deals/${id}`)} />}
  </div>;
}

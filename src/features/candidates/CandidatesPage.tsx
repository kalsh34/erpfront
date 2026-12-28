import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../../lib/api';
import { useT } from '../../i18n';
import { useAuthStore, can } from '../../stores/authStore';
import { downloadCsv } from '../payroll-shared/export';
import { Button, LoadingSpinner, Modal } from '../../components/ui';

type Candidate = {
  _id: string; firstName: string; lastName: string; email?: string; phone?: string;
  position: string; department?: string; stage: string; appliedDate: string;
  notes?: string; rejectionReason?: string; stageHistory: { stage: string; date: string; notes?: string }[];
};
const STAGES = ['APPLICATION', 'SCREENING', 'INTERVIEW', 'EXAM', 'OFFER', 'HIRED', 'REJECTED'];
const cls = 'h-10 rounded-lg border border-line bg-surface px-3 text-sm text-ink';

export default function CandidatesPage() {
  const t = useT();
  const user = useAuthStore((s) => s.user);
  const canManage = can(user?.permissions, 'candidate.manage');
  const requestSeq = useRef(0);
  const [rows, setRows] = useState<Candidate[]>([]);
  const [stageCounts, setStageCounts] = useState<Record<string, number>>({});
  const [statsUnavailable, setStatsUnavailable] = useState(false);
  const [total, setTotal] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [stage, setStage] = useState('');
  const [appliedFrom, setAppliedFrom] = useState('');
  const [appliedTo, setAppliedTo] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<Candidate | null>(null);
  const [stageDraft, setStageDraft] = useState('');
  const [notesDraft, setNotesDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [newCandidate, setNewCandidate] = useState({ firstName: '', lastName: '', position: '', department: '', email: '', phone: '', appliedDate: new Date().toISOString().slice(0, 10) });

  useEffect(() => { const timer = setTimeout(() => { setSearch(searchInput); setPage(1); }, 300); return () => clearTimeout(timer); }, [searchInput]);

  const filterParams = useCallback(() => {
    const params: Record<string, string | number> = {};
    if (search) params.search = search;
    if (stage) params.stage = stage;
    if (appliedFrom) params.appliedFrom = appliedFrom;
    if (appliedTo) params.appliedTo = appliedTo;
    return params;
  }, [search, stage, appliedFrom, appliedTo]);

  const load = useCallback(async () => {
    const seq = ++requestSeq.current;
    setLoading(true); setError('');
    try {
      const [list, stats] = await Promise.all([
        api.get('/candidates', { params: { ...filterParams(), page, limit: 20 } }),
        api.get('/candidates/stats').catch(() => null),
      ]);
      if (seq !== requestSeq.current) return;
      setRows(list.data.data || []);
      setPages(list.data.pagination?.totalPages || 1);
      setTotal(list.data.pagination?.total || 0);
      setStatsUnavailable(!stats);
      if (stats) setStageCounts(stats.data.data || {});
    } catch (e: any) {
      if (seq !== requestSeq.current) return;
      setRows([]); setTotal(0); setPages(1); setError(e.response?.data?.message || 'Could not load candidates. Try again.');
    }
    finally { if (seq === requestSeq.current) setLoading(false); }
  }, [filterParams, page]);
  useEffect(() => { load(); }, [load]);

  const updateStage = async () => {
    if (!selected || !stageDraft || !canManage) return;
    setSaving(true);
    try { await api.put(`/candidates/${selected._id}/stage`, { stage: stageDraft, notes: notesDraft }); setSelected(null); await load(); }
    catch (e: any) { setError(e.response?.data?.message || 'Could not update the candidate stage.'); }
    finally { setSaving(false); }
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true);
    try { await api.post('/candidates', { ...newCandidate, stage: 'APPLICATION' }); setShowCreate(false); setNewCandidate({ firstName: '', lastName: '', position: '', department: '', email: '', phone: '', appliedDate: new Date().toISOString().slice(0, 10) }); await load(); }
    catch (err: any) { setError(err.response?.data?.message || 'Could not save the candidate.'); }
    finally { setSaving(false); }
  };

  const reset = () => { setSearchInput(''); setSearch(''); setStage(''); setAppliedFrom(''); setAppliedTo(''); setPage(1); };
  const activeChips = [
    search.trim() && `Search: ${search.trim()}`, stage && `Stage: ${stage.replace('_', ' ')}`, appliedFrom && `Applied from: ${appliedFrom}`, appliedTo && `Applied to: ${appliedTo}`,
  ].filter((value): value is string => !!value);
  const exportCsv = async () => {
    if (!total) return;
    setExporting(true);
    try {
      const all: Candidate[] = [];
      for (let p = 1; ; p += 1) {
        const res = await api.get('/candidates', { params: { ...filterParams(), page: p, limit: 1000 } });
        all.push(...(res.data.data || []));
        if (p >= (res.data.pagination?.totalPages || 1)) break;
      }
      const fields: { key: keyof Candidate; label: string }[] = [
        { key: 'firstName', label: 'First Name' }, { key: 'lastName', label: 'Last Name' }, { key: 'position', label: 'Position' },
        { key: 'department', label: 'Department' }, { key: 'stage', label: 'Stage' }, { key: 'appliedDate', label: 'Applied Date' },
        { key: 'email', label: 'Email' }, { key: 'phone', label: 'Phone' },
      ];
      const rowsOut: (string | number)[][] = [
        ['Candidate Pipeline Report'], ['Generated', new Date().toISOString()],
        ['Filters', JSON.stringify(filterParams())], ['Record Count', all.length], [], fields.map((f) => f.label),
        ...all.map((r) => fields.map((f) => {
          const value = r[f.key];
          if (f.key === 'appliedDate' && value) return new Date(value as string).toISOString().slice(0, 10);
          return value == null ? '' : String(value);
        })),
      ];
      downloadCsv(`candidate-pipeline-${new Date().toISOString().slice(0, 10)}.csv`, rowsOut);
    } catch (e: any) {
      setError(e.response?.data?.message || 'Could not export candidates. Try again.');
    } finally { setExporting(false); }
  };

  return <div className="p-6 space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-xl font-bold text-ink">Recruitment pipeline</h1><p className="text-sm text-muted">Review candidates and record stage history. Showing {total.toLocaleString()} matching candidate{total === 1 ? '' : 's'}.</p></div><div className="flex gap-2"><Button variant="secondary" onClick={exportCsv} disabled={!total || exporting}>{exporting ? 'Exporting…' : 'Export CSV (all matches)'}</Button>{canManage && <Button onClick={() => setShowCreate(true)}>Add candidate</Button>}</div></div>
    <p className="text-xs text-muted">All candidates by stage{statsUnavailable ? ' — stage totals unavailable' : ''}</p>
    <div className="flex flex-wrap gap-2">{STAGES.map((s) => <button key={s} type="button" onClick={() => { setStage(stage === s ? '' : s); setPage(1); }} className={`rounded-full border px-3 py-1 text-xs ${stage === s ? 'border-primary-600 bg-primary-500/10 text-primary-700' : 'border-line text-muted'}`}>{s.replace('_',' ')}: {statsUnavailable ? '—' : (stageCounts[s] || 0)}</button>)}</div>
    <div className="flex flex-wrap items-center gap-2"><input className={cls} placeholder="Search name, email, phone or role" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} /><label className="text-xs text-muted">Applied from <input className={cls} type="date" value={appliedFrom} onChange={(e) => { setAppliedFrom(e.target.value); setPage(1); }} /></label><label className="text-xs text-muted">Applied to <input className={cls} type="date" value={appliedTo} onChange={(e) => { setAppliedTo(e.target.value); setPage(1); }} /></label><Button variant="outline" onClick={reset}>Reset filters</Button></div>
    {activeChips.length > 0 && <div className="flex flex-wrap gap-2" aria-label="Active candidate filters">{activeChips.map((chip) => <span key={chip} className="rounded-full border border-primary-200 bg-primary-50 px-3 py-1 text-xs text-primary-700 dark:border-primary-900 dark:bg-primary-950/40 dark:text-primary-300">{chip}</span>)}</div>}
    {error && <div role="alert" className="rounded-lg border border-danger-line bg-danger-subtle p-3 text-sm text-danger-text">{error}<button className="ml-3 underline" onClick={load}>Retry</button></div>}
    <div className="overflow-x-auto rounded-xl border border-line bg-surface">{loading ? <div className="p-12"><LoadingSpinner /></div> : rows.length === 0 ? <div className="p-12 text-center"><p className="text-sm text-muted">No candidates match these filters.</p>{activeChips.length > 0 && <button className="mt-2 text-sm text-primary-600 underline" onClick={reset}>Reset filters</button>}</div> : <table className="w-full text-sm"><thead className="bg-subtle text-left text-xs text-muted"><tr>{['Candidate','Position','Department','Stage','Applied','Action'].map((h) => <th key={h} className="px-4 py-3">{h}</th>)}</tr></thead><tbody className="divide-y divide-line">{rows.map((r) => <tr key={r._id}><td className="px-4 py-3"><b>{r.firstName} {r.lastName}</b><div className="text-xs text-muted">{r.email || r.phone || ''}</div></td><td className="px-4 py-3">{r.position}</td><td className="px-4 py-3">{r.department || '—'}</td><td className="px-4 py-3"><span className="rounded-full bg-info-subtle px-2 py-1 text-xs">{r.stage.replace('_',' ')}</span></td><td className="px-4 py-3">{String(r.appliedDate || '').slice(0,10)}</td><td className="px-4 py-3"><button className="text-primary-600 underline" onClick={() => { setSelected(r); setStageDraft(r.stage); setNotesDraft(''); }}>{t('view')} history</button></td></tr>)}</tbody></table>}</div>
    <div className="flex items-center justify-between text-sm text-muted"><span>Page {page} of {pages} · {total.toLocaleString()} candidates</span><div className="flex gap-2"><Button variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button><Button variant="outline" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Next</Button></div></div>
    <Modal open={!!selected} onClose={() => setSelected(null)} title={selected ? `${selected.firstName} ${selected.lastName}` : ''} size="md">{selected && <div className="space-y-4"><h3 className="font-semibold text-ink">Stage history</h3>{(selected.stageHistory || []).length === 0 ? <p className="text-sm text-muted">No stage history recorded.</p> : <ol className="space-y-2">{(selected.stageHistory || []).map((h, i) => <li key={`${h.date}-${i}`} className="border-l-2 border-primary-300 pl-3 text-sm"><b>{h.stage.replace('_',' ')}</b><span className="ml-2 text-xs text-muted">{new Date(h.date).toLocaleDateString()}</span>{h.notes && <p className="text-muted">{h.notes}</p>}</li>)}</ol>}{canManage ? <><label className="block text-sm">New stage<select className={`${cls} mt-1 w-full`} value={stageDraft} onChange={(e) => setStageDraft(e.target.value)}>{STAGES.map((s) => <option key={s}>{s}</option>)}</select></label><textarea className="w-full rounded-lg border border-line bg-surface p-3 text-sm" placeholder="Update note" value={notesDraft} onChange={(e) => setNotesDraft(e.target.value)} /><Button disabled={saving} onClick={updateStage}>{saving ? 'Saving…' : 'Save stage'}</Button></> : <p className="text-xs text-muted">Your role can view candidates and history but cannot change stages.</p>}</div>}</Modal>
    {canManage && <Modal open={showCreate} onClose={() => !saving && setShowCreate(false)} title="Add candidate" size="md"><form onSubmit={create} className="space-y-3">{(['firstName','lastName','position','department','email','phone'] as const).map((f) => <label key={f} className="block text-sm capitalize">{f}<input className={`${cls} mt-1 w-full`} required={['firstName','lastName','position'].includes(f)} type={f === 'email' ? 'email' : 'text'} value={newCandidate[f]} onChange={(e) => setNewCandidate((v) => ({ ...v, [f]: e.target.value }))} /></label>)}<label className="block text-sm">Applied date<input className={`${cls} mt-1 w-full`} type="date" value={newCandidate.appliedDate} onChange={(e) => setNewCandidate((v) => ({ ...v, appliedDate: e.target.value }))} /></label><div className="flex justify-end"><Button disabled={saving}>{saving ? 'Saving…' : 'Save candidate'}</Button></div></form></Modal>}
  </div>;
}

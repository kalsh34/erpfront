import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Download, FileSpreadsheet, Landmark } from 'lucide-react';
import api from '../../lib/api';
import { ETHIOPIAN_BANKS } from '../../lib/ethiopianBanks';
import { useLang } from '../../i18n';
import { Badge, Button, Card, Modal, Select } from '../../components/ui';
import { downloadReport } from '../payroll-shared/export';

type Status = 'NEW' | 'CHECK' | 'CHANGE' | 'SAME' | 'EMPTY' | 'INVALID';
interface Note { code: string; params?: Record<string, string> }
interface BankRow {
  row: number;
  employeeCode: string;
  guardName: string;
  nameInFile: string;
  bankName: string;
  accountNumber: string;
  current: { bankName: string; accountNumber: string } | null;
  status: Status;
  notes: Note[];
}
interface Preview { digest: string; counts: Record<Status, number>; rows: BankRow[] }
interface Overview { guards: number; withAccount: number; withoutAccount: number }
interface Result { saved: number; failed: { employeeCode: string; message: string }[]; overview: Overview }
type Say = (en: string, am: string) => string;

const ORDER: Status[] = ['NEW', 'CHECK', 'CHANGE', 'INVALID', 'SAME', 'EMPTY'];
const TONE: Record<Status, 'success' | 'warning' | 'danger' | 'info' | 'default'> = {
  NEW: 'success', CHECK: 'warning', CHANGE: 'info', INVALID: 'danger', SAME: 'default', EMPTY: 'default',
};
const canSave = (r: BankRow) => r.status === 'NEW' || r.status === 'CHECK' || r.status === 'CHANGE';

const statusName = (status: Status, say: Say) => ({
  NEW: say('New', 'አዲስ'),
  CHECK: say('Please check', 'ያረጋግጡ'),
  CHANGE: say('Replaces an account', 'ነባር ሂሳብ ይቀይራል'),
  INVALID: say('Cannot be saved', 'ሊቀመጥ አይችልም'),
  SAME: say('Already saved', 'አስቀድሞ ተቀምጧል'),
  EMPTY: say('No account in the file', 'በፋይሉ ሂሳብ የለም'),
}[status]);

function noteText({ code, params: p = {} }: Note, say: Say): string {
  switch (code) {
    case 'NO_CODE': return say('The guard code is missing.', 'የጠባቂው ኮድ የለም።');
    case 'UNKNOWN_GUARD': return say('No guard has this code.', 'በዚህ ኮድ ጠባቂ የለም።');
    case 'GUARD_TWICE': return say(`This guard is in the file more than once (rows ${p.rows}).`, `ይህ ጠባቂ በፋይሉ ከአንድ ጊዜ በላይ አለ (ረድፍ ${p.rows})።`);
    case 'NO_BANK': return say('The bank is missing. Fill it in, or choose one above.', 'ባንኩ አልተገለጸም። ይሙሉት፣ ወይም ከላይ ይምረጡ።');
    case 'UNKNOWN_BANK': return say(`“${p.bank}” is not a bank in the list.`, `“${p.bank}” በዝርዝሩ ውስጥ ያለ ባንክ አይደለም።`);
    case 'BAD_ACCOUNT': return say(`An account number has ${p.min} to ${p.max} digits and nothing else.`, `የሂሳብ ቁጥር ከ${p.min} እስከ ${p.max} አሃዝ ብቻ ነው።`);
    case 'NUMBER_CUT': return say('Excel saved this as a number and lost some digits. Format the column as Text and type it again.', 'ኤክሴል እንደ ቁጥር አስቀምጦት አሃዞች ጠፍተዋል። አምዱን Text አድርገው እንደገና ይጻፉ።');
    case 'ACCOUNT_TWICE': return say(`The same account is also given to ${p.codes}.`, `ይኸው ሂሳብ ለ${p.codes} ም ተሰጥቷል።`);
    case 'ACCOUNT_OWNED': return say(`This account already belongs to ${p.code}.`, `ይህ ሂሳብ አስቀድሞ የ${p.code} ነው።`);
    case 'LENGTH': return say(`${p.digits} digits; most accounts of this bank here have ${p.usual}. Is one missing?`, `${p.digits} አሃዝ ነው፤ የዚህ ባንክ አብዛኞቹ ${p.usual} ናቸው። የጎደለ አለ?`);
    case 'START': return say(`Starts differently: most here start with ${p.usual}.`, `አጀማመሩ ይለያል፤ አብዛኞቹ በ${p.usual} ይጀምራሉ።`);
    case 'STORED_AS_NUMBER': return say('Excel saved this as a number, so a zero in front may be missing.', 'ኤክሴል እንደ ቁጥር ስላስቀመጠው ከፊት ያለ ዜሮ ጠፍቶ ሊሆን ይችላል።');
    case 'NAME': return say('The name in the file is different from the name in the system.', 'በፋይሉ ያለው ስም በሲስተሙ ካለው ይለያል።');
    case 'NOT_WORKING': return say(`This guard is not active (${p.status}).`, `ይህ ጠባቂ በሥራ ላይ አይደለም (${p.status})።`);
    default: return code;
  }
}

export default function GuardBankAccountsPage() {
  const am = useLang() === 'am';
  const say: Say = useCallback((en, amharic) => (am ? amharic : en), [am]);
  const input = useRef<HTMLInputElement>(null);

  const [overview, setOverview] = useState<Overview | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [bank, setBank] = useState('');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const [show, setShow] = useState<Status | 'ALL'>('ALL');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState<'' | 'list' | 'check' | 'save'>('');
  const [error, setError] = useState('');
  const [result, setResult] = useState<Result | null>(null);

  const reason = useCallback((e: any, en: string, amharic: string) => setError(e?.response?.data?.message || say(en, amharic)), [say]);

  useEffect(() => {
    api.get('/guards/bank-accounts').then((r) => setOverview(r.data.data)).catch(() => setOverview(null));
  }, []);

  /** A different file or bank gives a different list: what was ticked no longer counts. */
  const startOver = () => { setPreview(null); setTicked(new Set()); setResult(null); setError(''); setShow('ALL'); };
  const choose = (chosen?: File | null) => { if (chosen) { startOver(); setFile(chosen); } };

  const form = () => {
    const data = new FormData();
    data.append('file', file!);
    data.append('bankForEmpty', bank);
    return data;
  };
  const multipart = { headers: { 'Content-Type': 'multipart/form-data' } };

  const check = async () => {
    if (!file) return;
    startOver(); setBusy('check');
    try {
      const data: Preview = (await api.post('/guards/bank-accounts/preview', form(), multipart)).data.data;
      setPreview(data);
      setTicked(new Set(data.rows.filter((r) => r.status === 'NEW').map((r) => r.employeeCode)));
    } catch (e) { reason(e, 'The file could not be checked. Try again.', 'ፋይሉን ማረጋገጥ አልተቻለም። እንደገና ይሞክሩ።'); }
    finally { setBusy(''); }
  };

  const save = async () => {
    if (!file || !preview) return;
    setBusy('save'); setError('');
    try {
      const data = form();
      data.append('digest', preview.digest);
      data.append('codes', JSON.stringify([...ticked]));
      data.append('fileName', file.name);
      const done: Result = (await api.post('/guards/bank-accounts/save', data, multipart)).data.data;
      setResult(done); setOverview(done.overview); setPreview(null); setTicked(new Set()); setFile(null);
      if (input.current) input.current.value = '';
    } catch (e) { reason(e, 'The accounts could not be saved. Check the list again.', 'ሂሳቦቹን ማስቀመጥ አልተቻለም። ዝርዝሩን እንደገና ያረጋግጡ።'); }
    finally { setBusy(''); setConfirming(false); }
  };

  const downloadList = async () => {
    setBusy('list'); setError('');
    try { await downloadReport('/guards/bank-accounts/empty-list', 'guards-without-bank-account.xlsx'); }
    catch { setError(say('The list could not be downloaded.', 'ዝርዝሩን ማውረድ አልተቻለም።')); }
    finally { setBusy(''); }
  };

  const rows = useMemo(() => (preview?.rows ?? [])
    .filter((r) => show === 'ALL' || r.status === show)
    .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || a.row - b.row), [preview, show]);
  // "Tick all" under All takes only the rows without a remark. Rows to check or
  // replace are ticked one by one, or together after opening their own group.
  const together = rows.filter((r) => (show === 'ALL' ? r.status === 'NEW' : canSave(r)));
  const allTicked = together.length > 0 && together.every((r) => ticked.has(r.employeeCode));
  const tick = (codes: string[], on: boolean) => setTicked((now) => {
    const next = new Set(now);
    codes.forEach((c) => (on ? next.add(c) : next.delete(c)));
    return next;
  });
  const chosen = (status: Status) => (preview?.rows ?? []).filter((r) => r.status === status && ticked.has(r.employeeCode)).length;

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5">
      <div>
        <Link to="/guards" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink mb-3">
          <ArrowLeft className="w-4 h-4" />{say('Guards', 'ጠባቂዎች')}
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <div className="mr-auto">
            <h1 className="text-xl font-bold text-ink">{say('Guard bank accounts', 'የጠባቂዎች የባንክ ሂሳብ')}</h1>
            <p className="text-sm text-muted mt-0.5">{say('Upload a list, check it, then confirm. Nothing is saved before you confirm.', 'ዝርዝር ያስገቡ፣ ያረጋግጡ፣ ከዚያ ያጽድቁ። ሳያጸድቁ ምንም አይቀመጥም።')}</p>
          </div>
          {overview && (
            <p className="text-sm text-ink flex items-center gap-2">
              <Landmark className="w-4 h-4 text-muted" />
              {say(`${overview.withAccount} of ${overview.guards} guards have an account`, `ከ${overview.guards} ጠባቂዎች ${overview.withAccount} ሂሳብ አላቸው`)}
            </p>
          )}
        </div>
      </div>

      {error && <div role="alert" className="p-3 rounded-xl border bg-danger-subtle border-danger-line text-sm text-danger-text">{error}</div>}

      {result && (
        <div role="status" className="p-4 rounded-xl border bg-success-subtle border-success-line text-sm text-success-text space-y-1">
          <p className="font-semibold flex items-center gap-2"><CheckCircle2 className="w-4 h-4" />{say(`${result.saved} bank accounts saved.`, `${result.saved} የባንክ ሂሳቦች ተቀምጠዋል።`)}</p>
          <p>{say('Submitted payrolls that had no account now use these in the bank file. A site that is calculated but not submitted must be calculated again.', 'ሂሳብ ያልነበራቸው የቀረቡ ደመወዞች በባንክ ፋይሉ እነዚህን ይጠቀማሉ። ተሰልቶ ያልቀረበ ጣቢያ እንደገና መሰላት አለበት።')}</p>
          {result.failed.map((f) => <p key={f.employeeCode} className="text-danger-text">{f.employeeCode}: {f.message}</p>)}
        </div>
      )}

      <Card>
        <div className="grid gap-5 lg:grid-cols-[1fr_18rem]">
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); choose(e.dataTransfer.files?.[0]); }}
            className="border-2 border-dashed border-line rounded-xl p-5 flex flex-wrap items-center gap-4"
          >
            <FileSpreadsheet className="w-8 h-8 text-muted" />
            <div className="flex-1 min-w-[12rem]">
              <p className="text-sm font-semibold text-ink break-all">{file ? file.name : say('Drop the Excel file here, or choose it', 'የኤክሴል ፋይሉን እዚህ ይጣሉ፣ ወይም ይምረጡ')}</p>
              <p className="text-xs text-muted mt-0.5">{say('Headings needed: Guard code, Bank, Account number (.xlsx, .xls or .csv)', 'የሚያስፈልጉ ርዕሶች፦ Guard code, Bank, Account number (.xlsx, .xls ወይም .csv)')}</p>
            </div>
            <input ref={input} type="file" accept=".xlsx,.xls,.csv" className="hidden" aria-label={say('File with the bank accounts', 'የባንክ ሂሳቦች ፋይል')}
              onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ''; }} />
            <Button variant="outline" onClick={() => input.current?.click()}>{file ? say('Choose another', 'ሌላ ይምረጡ') : say('Choose file', 'ፋይል ይምረጡ')}</Button>
          </div>
          <div className="space-y-3">
            <Select id="bank-for-empty" label={say('Bank, where the file does not say', 'ባንክ፣ በፋይሉ ካልተገለጸ')} value={bank} onChange={(e) => { startOver(); setBank(e.target.value); }}>
              <option value="">{say('None: every row must name its bank', 'የለም፦ እያንዳንዱ ረድፍ ባንኩን ይግለጽ')}</option>
              {ETHIOPIAN_BANKS.map((b) => <option key={b.value} value={b.value}>{b.fullName}</option>)}
            </Select>
            <Button className="w-full" disabled={!file || !!busy} onClick={check}>{busy === 'check' ? say('Checking…', 'በማረጋገጥ ላይ…') : say('Check the list', 'ዝርዝሩን አረጋግጥ')}</Button>
          </div>
        </div>
        <button type="button" onClick={downloadList} disabled={!!busy} className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary-600 hover:underline disabled:opacity-50">
          <Download className="w-4 h-4" />{say('Download the guards without an account, ready to fill in', 'ሂሳብ የሌላቸውን ጠባቂዎች ለመሙላት ያውርዱ')}
        </button>
      </Card>

      {preview && (
        <Card padding={false}>
          <div className="p-4 flex flex-wrap items-center gap-2 border-b border-line">
            {(['ALL', ...ORDER] as const).filter((s) => s === 'ALL' || preview.counts[s] > 0).map((s) => (
              <button key={s} type="button" aria-pressed={show === s} onClick={() => setShow(s)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${show === s ? 'bg-primary-600 text-white border-primary-600' : 'bg-surface text-ink border-line hover:bg-subtle'}`}>
                {s === 'ALL' ? say('All', 'ሁሉም') : statusName(s, say)} ({s === 'ALL' ? preview.rows.length : preview.counts[s]})
              </button>
            ))}
            <Button className="ml-auto" disabled={!ticked.size || !!busy} onClick={() => setConfirming(true)}>{say(`Save ${ticked.size} accounts`, `${ticked.size} ሂሳቦችን አስቀምጥ`)}</Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-subtle text-xs text-muted text-left">
                <tr>
                  <th className="px-4 py-3 w-10">
                    {together.length > 0 && <input type="checkbox" checked={allTicked} aria-label={show === 'ALL' ? say('Tick all new rows', 'ሁሉንም አዲስ ረድፎች ምረጥ') : say('Tick all rows shown', 'የሚታዩትን ሁሉ ምረጥ')}
                      onChange={(e) => tick(together.map((r) => r.employeeCode), e.target.checked)} />}
                  </th>
                  <th className="px-4 py-3">{say('Guard', 'ጠባቂ')}</th>
                  <th className="px-4 py-3">{say('Bank', 'ባንክ')}</th>
                  <th className="px-4 py-3">{say('Account number', 'የሂሳብ ቁጥር')}</th>
                  <th className="px-4 py-3">{say('Saved now', 'አሁን ያለው')}</th>
                  <th className="px-4 py-3">{say('Result', 'ውጤት')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.row} className="border-t border-line align-top">
                    <td className="px-4 py-3">
                      {canSave(r) && <input type="checkbox" checked={ticked.has(r.employeeCode)} aria-label={say(`Save the account of ${r.employeeCode}`, `የ${r.employeeCode} ሂሳብ አስቀምጥ`)}
                        onChange={(e) => tick([r.employeeCode], e.target.checked)} />}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-ink">{r.guardName || r.nameInFile || '—'}</p>
                      <p className="text-xs text-muted">{r.employeeCode || say('no code', 'ኮድ የለም')} · {say(`row ${r.row}`, `ረድፍ ${r.row}`)}</p>
                      {r.notes.some((n) => n.code === 'NAME') && <p className="text-xs text-warning-text">{say('In the file:', 'በፋይሉ፦')} {r.nameInFile}</p>}
                    </td>
                    <td className="px-4 py-3 text-ink">{r.bankName || '—'}</td>
                    <td className="px-4 py-3 font-mono text-ink whitespace-nowrap">{r.accountNumber || '—'}</td>
                    <td className="px-4 py-3 text-muted whitespace-nowrap">{r.current ? `${r.current.bankName || '—'} ${r.current.accountNumber}` : '—'}</td>
                    <td className="px-4 py-3">
                      <Badge variant={TONE[r.status]}>{statusName(r.status, say)}</Badge>
                      {r.notes.map((n) => <p key={n.code} className="text-xs text-muted mt-1 max-w-xs">{noteText(n, say)}</p>)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal open={confirming} onClose={() => { if (busy !== 'save') setConfirming(false); }} title={say(`Save ${ticked.size} bank accounts?`, `${ticked.size} የባንክ ሂሳቦች ይቀመጡ?`)}
        footer={<div className="flex justify-end gap-2">
          <Button variant="outline" disabled={busy === 'save'} onClick={() => setConfirming(false)}>{say('Go back', 'ተመለስ')}</Button>
          <Button disabled={busy === 'save'} onClick={save}>{busy === 'save' ? say('Saving…', 'በማስቀመጥ ላይ…') : say('Yes, save them', 'አዎ፣ አስቀምጥ')}</Button>
        </div>}>
        <div className="space-y-2 text-sm text-ink">
          <p>{say('These guards will be paid to these accounts.', 'እነዚህ ጠባቂዎች በእነዚህ ሂሳቦች ይከፈላቸዋል።')}</p>
          <ul className="list-disc pl-5 space-y-1 text-muted">
            {chosen('NEW') > 0 && <li>{say(`${chosen('NEW')} new`, `${chosen('NEW')} አዲስ`)}</li>}
            {chosen('CHECK') > 0 && <li className="text-warning-text">{say(`${chosen('CHECK')} with a remark that you checked`, `${chosen('CHECK')} ማስታወሻ ያላቸውና ያረጋገጧቸው`)}</li>}
            {chosen('CHANGE') > 0 && <li className="text-warning-text">{say(`${chosen('CHANGE')} replace the account saved now`, `${chosen('CHANGE')} አሁን ያለውን ሂሳብ ይቀይራሉ`)}</li>}
          </ul>
        </div>
      </Modal>
    </div>
  );
}

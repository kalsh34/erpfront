import { useCallback, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Download, FileSpreadsheet } from 'lucide-react';
import api from '../../lib/api';
import { formatDisplayDate } from '../../lib/dates';
import { ETHIOPIAN_BANKS } from '../../lib/ethiopianBanks';
import { formatEthiopianDate } from '../../lib/ethiopianDate';
import { useLang } from '../../i18n';
import { Badge, Button, Card, DateInput, Modal, Select } from '../../components/ui';
import { downloadReport } from '../payroll-shared/export';
import { noteText, statusName, type Say, type StaffNote, type StaffStatus } from './staffImportText';

interface StaffRow {
  row: number;
  status: StaffStatus;
  notes: StaffNote[];
  employeeCode: string;
  firstName: string;
  middleName: string;
  lastName: string;
  phone: string;
  department: string;
  position: string;
  start: string;
  pay: { basic: number; responsibility: number; telephone: number; taxable: number; nonTaxable: number } | null;
  pension: boolean;
  bankName: string;
  accountNumber: string;
  guarantor: { name: string; phone: string } | null;
}
interface Preview {
  sheetName: string;
  otherSheets: string[];
  digest: string;
  counts: Record<StaffStatus, number>;
  rows: StaffRow[];
  questions: ('START' | 'BANK' | 'TRANSPORT')[];
  unused: string[];
  leftOut: ('PAY' | 'BANK' | 'GUARANTOR')[];
  newDepartments: string[];
  newPositions: string[];
  looksLikeGuards: boolean;
}
interface Result { added: { employeeCode: string; name: string; contract: boolean }[]; failed: { row: number; name: string; message: string }[] }
interface Answers { calendar: string; startForEmpty: string; bankForEmpty: string; transport: string }

const ORDER: StaffStatus[] = ['NEW', 'CHECK', 'INVALID', 'EXISTS'];
const TONE = { NEW: 'success', CHECK: 'warning', INVALID: 'danger', EXISTS: 'default' } as const;
const NO_ANSWERS: Answers = { calendar: 'GREGORIAN', startForEmpty: '', bankForEmpty: '', transport: '' };
const canAdd = (r: StaffRow) => r.status === 'NEW' || r.status === 'CHECK';
const nameOf = (r: StaffRow) => [r.firstName, r.middleName, r.lastName].filter(Boolean).join(' ');
const money = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 2 });

export default function StaffImportPage() {
  const lang = useLang();
  const say: Say = useCallback((en, am) => (lang === 'am' ? am : en), [lang]);
  const input = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [answers, setAnswers] = useState<Answers>(NO_ANSWERS);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [ticked, setTicked] = useState<Set<number>>(new Set());
  const [show, setShow] = useState<StaffStatus | 'ALL'>('ALL');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState<'' | 'list' | 'check' | 'save'>('');
  const [error, setError] = useState('');
  const [result, setResult] = useState<Result | null>(null);

  const reason = (e: any, en: string, am: string) => setError(e?.response?.data?.message || say(en, am));
  const multipart = { headers: { 'Content-Type': 'multipart/form-data' } };
  const form = (given: Answers) => {
    const data = new FormData();
    data.append('file', file!);
    Object.entries(given).forEach(([k, v]) => data.append(k, v));
    return data;
  };

  /** Another file is another list: nothing of the previous one counts any more. */
  const choose = (chosen?: File | null) => {
    if (!chosen) return;
    setFile(chosen); setAnswers((a) => ({ ...NO_ANSWERS, calendar: a.calendar }));
    setPreview(null); setTicked(new Set()); setResult(null); setError(''); setShow('ALL');
  };

  const check = async (given: Answers, before: Preview | null = null) => {
    if (!file) return;
    setBusy('check'); setError(''); setResult(null);
    try {
      const data: Preview = (await api.post('/employees/import/preview', form(given), multipart)).data.data;
      // After an answer, a row that could already be added keeps its tick or its missing tick.
      const had = new Set((before?.rows ?? []).filter(canAdd).map((r) => r.row));
      setTicked((now) => new Set(data.rows.filter((r) => canAdd(r) && (had.has(r.row) ? now.has(r.row) : r.status === 'NEW' && !data.looksLikeGuards)).map((r) => r.row)));
      setPreview(data);
      if (!before) setShow('ALL');
    } catch (e) { setPreview(null); reason(e, 'The file could not be checked. Try again.', 'ፋይሉን ማረጋገጥ አልተቻለም። እንደገና ይሞክሩ።'); }
    finally { setBusy(''); }
  };

  const answer = (change: Partial<Answers>) => {
    const next = { ...answers, ...change };
    setAnswers(next);
    if (preview) void check(next, preview);
  };

  const save = async () => {
    if (!file || !preview) return;
    setBusy('save'); setError('');
    try {
      const data = form(answers);
      data.append('digest', preview.digest);
      data.append('rows', JSON.stringify([...ticked]));
      data.append('fileName', file.name);
      setResult((await api.post('/employees/import/save', data, multipart)).data.data);
      setPreview(null); setTicked(new Set()); setFile(null);
    } catch (e) { reason(e, 'The staff could not be added. Check the list again.', 'ሰራተኞቹን ማስገባት አልተቻለም። ዝርዝሩን እንደገና ያረጋግጡ።'); }
    finally { setBusy(''); setConfirming(false); }
  };

  const downloadList = async () => {
    setBusy('list'); setError('');
    try { await downloadReport('/employees/import/template', 'staff-to-import.xlsx'); }
    catch { setError(say('The empty list could not be downloaded.', 'ባዶውን ዝርዝር ማውረድ አልተቻለም።')); }
    finally { setBusy(''); }
  };

  const rows = useMemo(() => (preview?.rows ?? [])
    .filter((r) => show === 'ALL' || r.status === show)
    .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || a.row - b.row), [preview, show]);
  // "Tick all" under All takes only the rows without a remark; rows to check are
  // ticked one by one, or together after opening their own group.
  const together = rows.filter((r) => (show === 'ALL' ? r.status === 'NEW' : canAdd(r)));
  const allTicked = together.length > 0 && together.every((r) => ticked.has(r.row));
  const tick = (which: number[], on: boolean) => setTicked((now) => {
    const next = new Set(now);
    which.forEach((n) => (on ? next.add(n) : next.delete(n)));
    return next;
  });
  const chosen = (preview?.rows ?? []).filter((r) => ticked.has(r.row));
  const withPay = chosen.filter((r) => r.pay).length;
  const checked = chosen.filter((r) => r.status === 'CHECK').length;
  const freshDepartments = (preview?.newDepartments ?? []).filter((d) => chosen.some((r) => r.department === d));
  const freshPositions = (preview?.newPositions ?? []).filter((p) => chosen.some((r) => r.position === p));

  const dateText = (iso: string) => {
    return answers.calendar === 'ETHIOPIAN' ? [formatEthiopianDate(iso, lang), formatDisplayDate(iso)] : [formatDisplayDate(iso)];
  };
  const leftOutName = { PAY: say('salaries', 'ደመወዝ'), BANK: say('bank accounts', 'የባንክ ሂሳብ'), GUARANTOR: say('guarantors', 'ዋሶች') };
  const remarks = preview ? [
    preview.looksLikeGuards && say('This list has a site column, like a guard list. Everybody you add here becomes office staff. To add guards, use “Import guards” on the Employees page.', 'ይህ ዝርዝር እንደ ጠባቂ ዝርዝር የሳይት ዓምድ አለው። እዚህ የሚያስገቡት ሁሉ የቢሮ ሰራተኛ ይሆናል። ጠባቂዎችን ለማስገባት በሰራተኞች ገጽ “ጠባቂዎች አስገባ” ይጠቀሙ።'),
    preview.leftOut.length > 0 && say(`Left out, because your account may not enter them: ${preview.leftOut.map((x) => leftOutName[x]).join(', ')}.`, `መለያዎ ማስገባት ስለማይችል የማይገቡ፦ ${preview.leftOut.map((x) => leftOutName[x]).join('፣ ')}።`),
    preview.otherSheets.length > 0 && say(`Only the sheet “${preview.sheetName}” was read. Not read: ${preview.otherSheets.join(', ')}.`, `“${preview.sheetName}” ሉህ ብቻ ተነቧል። ያልተነበቡ፦ ${preview.otherSheets.join('፣ ')}።`),
    preview.unused.length > 0 && say(`Columns that are not used: ${preview.unused.join(', ')}.`, `ጥቅም ላይ ያልዋሉ ዓምዶች፦ ${preview.unused.join('፣ ')}።`),
  ].filter(Boolean) as string[] : [];

  return (
    <>
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5">
      <div>
        <Link to="/employees" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink mb-3">
          <ArrowLeft className="w-4 h-4" />{say('Employees', 'ሰራተኞች')}
        </Link>
        <h1 className="text-xl font-bold text-ink">{say('Import office staff', 'የቢሮ ሰራተኞችን ከኤክሴል ማስገባት')}</h1>
        <p className="text-sm text-muted mt-0.5">{say('Upload a list, check it, then confirm. Nobody is added before you confirm.', 'ዝርዝር ያስገቡ፣ ያረጋግጡ፣ ከዚያ ያጽድቁ። ሳያጸድቁ ማንም አይገባም።')}</p>
      </div>

      {error && <div role="alert" className="p-3 rounded-xl border bg-danger-subtle border-danger-line text-sm text-danger-text">{error}</div>}

      {result && (
        <div role="status" className="p-4 rounded-xl border bg-success-subtle border-success-line text-sm text-success-text space-y-2">
          <p className="font-semibold flex items-center gap-2"><CheckCircle2 className="w-4 h-4" />{say(`${result.added.length} staff added.`, `${result.added.length} ሰራተኞች ገብተዋል።`)}</p>
          {result.added.length > 0 && <p className="break-words">{result.added.map((a) => `${a.employeeCode} ${a.name}`).join(' · ')}</p>}
          {result.added.some((a) => a.contract) && <p>{say('A staff payroll that was already calculated must be calculated again to include them.', 'አስቀድሞ የተሰላ የሰራተኞች ደመወዝ እነሱን እንዲያካትት እንደገና መሰላት አለበት።')}</p>}
          {result.failed.map((f) => <p key={f.row} className="text-danger-text">{say(`Not added: row ${f.row}, ${f.name}.`, `አልገባም፦ ረድፍ ${f.row}፣ ${f.name}።`)} {f.message}</p>)}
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
              <p className="text-sm font-semibold text-ink break-all">{file ? file.name : say('Drop the Excel file here, or choose it', 'የኤክሴል ፋይሉን ጎትተው እዚህ ያስቀምጡ፣ ወይም ይምረጡ')}</p>
              <p className="text-xs text-muted mt-0.5">{say('Full name is needed. Add a start date and basic salary so payroll can pay the person.', 'ሙሉ ስም ያስፈልጋል። ደመወዝ እንዲከፈል የተቀጠረበትን ቀን እና መሠረታዊ ደመወዝ ይጨምሩ።')}</p>
            </div>
            <input ref={input} type="file" accept=".xlsx,.xls,.csv" className="hidden" aria-label={say('File with the staff', 'የሰራተኞች ፋይል')}
              onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ''; }} />
            <Button variant="outline" disabled={!!busy} onClick={() => input.current?.click()}>{file ? say('Choose another', 'ሌላ ይምረጡ') : say('Choose file', 'ፋይል ይምረጡ')}</Button>
          </div>
          <div className="space-y-3">
            <Select id="staff-calendar" label={say('Dates in the file are written in', 'በፋይሉ ያሉ ቀኖች የተጻፉት')} value={answers.calendar} disabled={!!busy} onChange={(e) => answer({ calendar: e.target.value })}>
              <option value="GREGORIAN">{say('Gregorian calendar (2026)', 'በጎርጎርዮስ (2026)')}</option>
              <option value="ETHIOPIAN">{say('Ethiopian calendar (2019)', 'በኢትዮጵያ (2019)')}</option>
            </Select>
            <Button className="w-full" disabled={!file || !!busy} onClick={() => void check(answers)}>{busy === 'check' ? say('Checking…', 'በማረጋገጥ ላይ…') : say('Check the list', 'ዝርዝሩን አረጋግጥ')}</Button>
          </div>
        </div>
        <button type="button" onClick={downloadList} disabled={!!busy} className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary-600 hover:underline disabled:opacity-50">
          <Download className="w-4 h-4" />{say('Download an empty list to fill in', 'ለመሙላት ባዶ ዝርዝር ያውርዱ')}
        </button>
      </Card>

      {preview && preview.questions.length > 0 && (
        <Card>
          <p className="text-sm font-semibold text-ink mb-3">{say('The file does not say this. Choose it for the rows it concerns:', 'ፋይሉ ይህን አይገልጽም። ለሚመለከታቸው ረድፎች ይምረጡ፦')}</p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {preview.questions.includes('START') && <DateInput id="staff-start" label={say('Start date, where it is missing', 'የተቀጠረበት ቀን፣ ከሌለ')} value={answers.startForEmpty} disabled={!!busy} onChange={(v) => answer({ startForEmpty: v })} />}
            {preview.questions.includes('TRANSPORT') && (
              <Select id="staff-transport" label={say('The “Transport” column is', '“ትራንስፖርት” የሚለው ዓምድ')} value={answers.transport} disabled={!!busy} onChange={(e) => answer({ transport: e.target.value })}>
                <option value="">{say('Choose…', 'ይምረጡ…')}</option>
                <option value="NON_TAXABLE">{say('Without tax', 'ግብር የማይከፈልበት')}</option>
                <option value="TAXABLE">{say('Taxed', 'ግብር የሚከፈልበት')}</option>
              </Select>
            )}
            {preview.questions.includes('BANK') && (
              <Select id="staff-bank" label={say('Bank, where it is missing', 'ባንክ፣ ካልተገለጸ')} value={answers.bankForEmpty} disabled={!!busy} onChange={(e) => answer({ bankForEmpty: e.target.value })}>
                <option value="">{say('Choose…', 'ይምረጡ…')}</option>
                {ETHIOPIAN_BANKS.map((b) => <option key={b.value} value={b.value}>{b.fullName}</option>)}
              </Select>
            )}
          </div>
        </Card>
      )}

      {remarks.length > 0 && (
        <ul className="p-3 rounded-xl border bg-warning-subtle border-warning-line text-sm text-warning-text space-y-1">
          {remarks.map((r) => <li key={r} className="break-words">{r}</li>)}
        </ul>
      )}

      {preview && (
        <Card padding={false}>
          <div className="p-4 flex flex-wrap items-center gap-2 border-b border-line">
            {(['ALL', ...ORDER] as const).filter((s) => s === 'ALL' || preview.counts[s] > 0).map((s) => (
              <button key={s} type="button" aria-pressed={show === s} onClick={() => setShow(s)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${show === s ? 'bg-primary-600 text-white border-primary-600' : 'bg-surface text-ink border-line hover:bg-subtle'}`}>
                {s === 'ALL' ? say('All', 'ሁሉም') : statusName(s, say)} ({s === 'ALL' ? preview.rows.length : preview.counts[s]})
              </button>
            ))}
            <Button className="ml-auto" disabled={!ticked.size || !!busy} onClick={() => setConfirming(true)}>{say(`Add ${ticked.size} staff`, `${ticked.size} ሰራተኞችን አስገባ`)}</Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-subtle text-xs text-muted text-left">
                <tr>
                  <th className="px-4 py-3 w-10">
                    {together.length > 0 && <input type="checkbox" checked={allTicked} aria-label={show === 'ALL' ? say('Tick all new people', 'ሁሉንም አዲስ ሰዎች ምረጥ') : say('Tick all rows shown', 'የሚታዩትን ሁሉ ምረጥ')}
                      onChange={(e) => tick(together.map((r) => r.row), e.target.checked)} />}
                  </th>
                  <th className="px-4 py-3">{say('Person', 'ሰራተኛ')}</th>
                  <th className="px-4 py-3">{say('Work', 'ሥራ')}</th>
                  <th className="px-4 py-3">{say('Started', 'የተቀጠረበት')}</th>
                  <th className="px-4 py-3 text-right">{say('Monthly pay', 'የወር ክፍያ')}</th>
                  <th className="px-4 py-3">{say('Bank account', 'የባንክ ሂሳብ')}</th>
                  <th className="px-4 py-3">{say('Result', 'ውጤት')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const extra = r.pay ? r.pay.responsibility + r.pay.telephone + r.pay.taxable + r.pay.nonTaxable : 0;
                  const allowances = r.pay ? ([
                    [say('responsibility', 'ኃላፊነት'), r.pay.responsibility], [say('telephone', 'ስልክ'), r.pay.telephone],
                    [say('taxed transport', 'ግብር ያለው ትራንስፖርት'), r.pay.taxable], [say('transport without tax', 'ግብር የሌለው ትራንስፖርት'), r.pay.nonTaxable],
                  ] as [string, number][]).filter(([, n]) => n > 0) : [];
                  return (
                    <tr key={r.row} className="border-t border-line align-top">
                      <td className="px-4 py-3">
                        {canAdd(r) && <input type="checkbox" checked={ticked.has(r.row)} aria-label={say(`Add ${nameOf(r)}`, `${nameOf(r)} አስገባ`)} onChange={(e) => tick([r.row], e.target.checked)} />}
                      </td>
                      <td className="px-4 py-3 min-w-[12rem]">
                        <p className="font-medium text-ink">{nameOf(r) || '—'}</p>
                        <p className="text-xs text-muted">{r.employeeCode || (canAdd(r) ? say('gets the next code', 'ቀጣዩን ኮድ ያገኛል') : '')}{(r.employeeCode || canAdd(r)) && ' · '}{say(`row ${r.row}`, `ረድፍ ${r.row}`)}</p>
                        {r.phone && <p className="text-xs text-muted">{r.phone}</p>}
                        {r.guarantor && <p className="text-xs text-muted">{say('Guarantor:', 'ዋስ፦')} {r.guarantor.name} {r.guarantor.phone}</p>}
                      </td>
                      <td className="px-4 py-3 text-ink">{r.position || '—'}{r.department && <p className="text-xs text-muted">{r.department}</p>}</td>
                      <td className="px-4 py-3 whitespace-nowrap text-ink">{r.start ? dateText(r.start).map((d, i) => <p key={d} className={i ? 'text-xs text-muted' : ''}>{d}</p>) : '—'}</td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {r.pay ? <>
                          <p className="font-medium text-ink tabular-nums">{money(r.pay.basic + extra)}</p>
                          {extra > 0 && <p className="text-xs text-muted tabular-nums">{say('basic', 'መሠረታዊ')} {money(r.pay.basic)}</p>}
                          {allowances.map(([label, n]) => <p key={label} className="text-xs text-muted tabular-nums">{label} {money(n)}</p>)}
                          {!r.pension && <p className="text-xs text-muted">{say('no pension', 'ጡረታ የለም')}</p>}
                        </> : '—'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-ink">{r.accountNumber ? <><p>{r.bankName || '—'}</p><p className="font-mono text-xs">{r.accountNumber}</p></> : '—'}</td>
                      <td className="px-4 py-3 min-w-[14rem]">
                        <Badge variant={TONE[r.status]}>{statusName(r.status, say)}</Badge>
                        {r.notes.map((n, i) => <p key={`${n.code}${i}`} className="text-xs text-muted mt-1 max-w-xs">{noteText(n, say)}</p>)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

    </div>

      <Modal open={confirming} onClose={() => { if (busy !== 'save') setConfirming(false); }} title={say(`Add ${ticked.size} office staff?`, `${ticked.size} የቢሮ ሰራተኞች ይግቡ?`)}
        footer={<div className="flex justify-end gap-2">
          <Button variant="outline" disabled={busy === 'save'} onClick={() => setConfirming(false)}>{say('Go back', 'ተመለስ')}</Button>
          <Button disabled={busy === 'save'} onClick={save}>{busy === 'save' ? say('Adding…', 'በማስገባት ላይ…') : say('Yes, add them', 'አዎ፣ አስገባ')}</Button>
        </div>}>
        <ul className="list-disc pl-5 space-y-1.5 text-sm text-ink">
          {withPay > 0 && <li>{say(`With a contract and the salary from the file: ${withPay}. Staff payroll pays the full month from the month they started, even if they started late in it.`, `በፋይሉ ባለው ደመወዝ ውል የሚፈጠርላቸው፦ ${withPay}። ከተቀጠሩበት ወር ጀምሮ፣ በወሩ መጨረሻ ቢቀጠሩም፣ የሙሉ ወር ደመወዝ ይከፈላቸዋል።`)}</li>}
          {chosen.length > withPay && <li>{say(`Without a contract: ${chosen.length - withPay}. Payroll does not pay them until you make one.`, `ያለ ውል የሚገቡ፦ ${chosen.length - withPay}። ውል እስኪፈጠር ደመወዝ አይከፈላቸውም።`)}</li>}
          {checked > 0 && <li className="text-warning-text">{say(`Ticked although marked “Please check”: ${checked}.`, `“ያረጋግጡ” ቢልም የተመረጡ፦ ${checked}።`)}</li>}
          {freshDepartments.length > 0 && <li>{say('New departments:', 'አዲስ ክፍሎች፦')} {freshDepartments.join(', ')}</li>}
          {freshPositions.length > 0 && <li>{say('New positions:', 'አዲስ መደቦች፦')} {freshPositions.join(', ')}</li>}
          {chosen.some((r) => r.guarantor) && <li>{say('Guarantors are added as pending. Verify them on the Employees page.', 'ዋሶች ያልተረጋገጡ ሆነው ይገባሉ። በሰራተኞች ገጽ ያረጋግጧቸው።')}</li>}
        </ul>
      </Modal>
    </>
  );
}

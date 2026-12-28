import { FormEvent, ReactNode, useEffect, useState } from 'react';
import api from '../../../lib/api';
import { useLang } from '../../../i18n';
import { FormField, Modal } from '../../../components/ui';
import { Button } from '../../../components/ui/Button';
import { DateText } from '../../../components/ui/CalendarDate';
import { errorText, useL, type Account, type Catalog } from './model';
import { Notice, PasswordField, Spinner, useRoleName } from './parts';

interface DialogProps { account: Account; onClose: () => void; onDone: (message: string) => void }

function FormDialog({ title, subtitle, submit, danger, run, onClose, children }: {
  title: string; subtitle?: string; submit: string; danger?: boolean; run: () => Promise<void>; onClose: () => void; children: ReactNode;
}) {
  const L = useL();
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const go = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setError('');
    try { await run(); } catch (err) { setError(errorText(err, L)); setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title={title} subtitle={subtitle}>
      <form onSubmit={go} className="space-y-4">
        {error && <Notice tone="bad">{error}</Notice>}
        {children}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>{L('Cancel', 'ሰርዝ')}</Button>
          <Button type="submit" variant={danger ? 'danger' : 'primary'} disabled={busy}>{submit}</Button>
        </div>
      </form>
    </Modal>
  );
}

export function EditDetails({ account, onClose, onDone }: DialogProps) {
  const L = useL();
  const [form, setForm] = useState({ firstName: account.firstName, lastName: account.lastName, email: account.email });
  const field = (key: keyof typeof form) => ({ value: form[key], onChange: (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value }) });
  return (
    <FormDialog title={L('Name and email', 'ስም እና ኢሜይል')} submit={L('Save', 'አስቀምጥ')} onClose={onClose}
      run={async () => { await api.put(`/users/${account._id}`, form); onDone(L('The account was saved.', 'መለያው ተቀምጧል።')); }}>
      <FormField id="ed-first" label={L('First name', 'ስም')} required {...field('firstName')} />
      <FormField id="ed-last" label={L('Last name', 'የአባት ስም')} required {...field('lastName')} />
      <FormField id="ed-email" type="email" label={L('Email (used to sign in)', 'ኢሜይል (ለመግቢያ)')} required {...field('email')} />
    </FormDialog>
  );
}

export function ResetPassword({ account, onClose, onDone }: DialogProps) {
  const L = useL();
  const [password, setPassword] = useState('');
  return (
    <FormDialog title={L('Reset password', 'የይለፍ ቃል ቀይር')} subtitle={`${account.firstName} ${account.lastName} · ${account.email}`} submit={L('Set the new password', 'አዲሱን የይለፍ ቃል አስቀምጥ')} onClose={onClose}
      run={async () => {
        await api.put(`/users/${account._id}/password`, { password });
        onDone(L(`The password of ${account.firstName} was changed. They were signed out everywhere and must use the new one.`, `የ${account.firstName} የይለፍ ቃል ተቀይሯል። ከሁሉም ቦታ ወጥተዋል፣ አዲሱን መጠቀም አለባቸው።`));
      }}>
      <PasswordField id="reset-password" value={password} onChange={setPassword} />
    </FormDialog>
  );
}

/** One question for deactivating, activating and deleting, each saying what really happens. */
export function ConfirmChange({ account, kind, onClose, onDone }: DialogProps & { kind: 'activate' | 'deactivate' | 'delete' }) {
  const L = useL();
  const who = `${account.firstName} ${account.lastName}`;
  const TEXT = {
    activate: [L('Activate the account', 'መለያውን ክፈት'), L(`${who} will be able to sign in again, with the same access as before.`, `${who} ቀድሞ በነበረው መዳረሻ እንደገና መግባት ይችላል።`), L(`${who} can sign in again.`, `${who} እንደገና መግባት ይችላል።`)],
    deactivate: [L('Deactivate the account', 'መለያውን እገድ'), L(`${who} will be signed out now and cannot sign in until you activate the account again. Nothing is deleted.`, `${who} አሁን ይወጣል፣ መለያውን እንደገና እስኪከፍቱ ድረስ መግባት አይችልም። ምንም አይሰረዝም።`), L(`${who} can no longer sign in.`, `${who} ከእንግዲህ መግባት አይችልም።`)],
    delete: [L('Delete the account', 'መለያውን ሰርዝ'), L(`The login of ${who} (${account.email}) will be removed for good. This cannot be undone. The records they made stay. To only stop them signing in, deactivate the account instead.`, `የ${who} (${account.email}) መግቢያ ለዘለቄታው ይሰረዛል። መመለስ አይቻልም። የሰሯቸው መዝገቦች ይቀራሉ። እንዳይገቡ ብቻ ከፈለጉ መለያውን ያግዱ።`), L(`The account of ${who} was deleted.`, `የ${who} መለያ ተሰርዟል።`)],
  }[kind];
  return (
    <FormDialog title={TEXT[0]} submit={TEXT[0]} danger={kind !== 'activate'} onClose={onClose}
      run={async () => { if (kind === 'delete') await api.delete(`/users/${account._id}`); else await api.put(`/users/${account._id}/${kind}`); onDone(TEXT[2]); }}>
      <p className="text-sm text-ink">{TEXT[1]}</p>
    </FormDialog>
  );
}

interface HistoryRow { _id: string; action: string; createdAt: string; userId?: { firstName?: string; lastName?: string }; oldValues?: Record<string, unknown>; newValues?: Record<string, unknown> }

export function History({ account, cat, onClose }: { account: Account; cat: Catalog; onClose: () => void }) {
  const L = useL();
  const am = useLang() === 'am';
  const roleName = useRoleName();
  const [rows, setRows] = useState<HistoryRow[] | null>(null), [error, setError] = useState('');
  useEffect(() => { api.get(`/users/${account._id}/history`).then((r) => setRows(r.data.data)).catch((e) => setError(errorText(e, L))); }, [account._id, L]);
  const TITLE: Record<string, string> = {
    USER_CREATE: L('Account created', 'መለያው ተፈጠረ'), USER_UPDATE: L('Details changed', 'መረጃው ተቀየረ'), USER_ACCESS: L('Access changed', 'መዳረሻው ተቀየረ'),
    USER_PASSWORD_RESET: L('Password reset', 'የይለፍ ቃል ተቀየረ'), USER_ACTIVATE: L('Activated', 'ተከፈተ'), USER_DEACTIVATE: L('Deactivated', 'ታገደ'),
  };
  const names = (keys: unknown) => (Array.isArray(keys) ? keys : []).map((k) => { const x = cat.item.get(String(k)); return x ? `${am ? x.group.am : x.group.en}: ${am ? x.am : x.en}` : String(k); });
  const list = (label: string, items: string[]) => items.length > 0 && (
    <details className="mt-1" open={items.length <= 4}>
      <summary className="cursor-pointer text-xs text-muted">{label} ({items.length})</summary>
      <ul className="mt-1 ml-4 list-disc text-xs text-ink space-y-0.5">{items.map((x) => <li key={x}>{x}</li>)}</ul>
    </details>
  );
  return (
    <Modal open onClose={onClose} title={L('History of the account', 'የመለያው ታሪክ')} subtitle={`${account.firstName} ${account.lastName}`} size="lg">
      {error && <Notice tone="bad">{error}</Notice>}
      {!rows && !error && <Spinner text={L('Loading…', 'በመጫን ላይ…')} />}
      {rows?.length === 0 && <p className="text-sm text-muted">{L('No changes are recorded for this account.', 'ለዚህ መለያ የተመዘገበ ለውጥ የለም።')}</p>}
      <ol className="space-y-3">
        {rows?.map((r) => {
          const by = `${r.userId?.firstName ?? ''} ${r.userId?.lastName ?? ''}`.trim();
          const roles = [r.oldValues?.role, r.newValues?.role].map((x) => (x ? roleName(String(x)) : ''));
          return (
            <li key={r._id} className="border-l-2 border-line pl-3">
              <p className="text-sm font-medium text-ink">{TITLE[r.action] ?? r.action}</p>
              <p className="text-xs text-muted"><DateText value={r.createdAt} /> {new Date(r.createdAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}{by && <> · {by}</>}</p>
              {r.action === 'USER_ACCESS' && <>
                {roles[0] !== roles[1] && <p className="text-xs text-ink mt-1">{L('Role', 'የስራ ድርሻ')}: {roles[0]} → {roles[1]}</p>}
                {list(L('Added', 'የተጨመሩ'), names(r.newValues?.added))}
                {list(L('Taken away', 'የተነሱ'), names(r.oldValues?.removed))}
              </>}
              {r.action === 'USER_CREATE' && list(L('First access', 'የመጀመሪያ መዳረሻ'), names(r.newValues?.accessActions))}
            </li>
          );
        })}
      </ol>
    </Modal>
  );
}

import { ReactNode, useMemo, useState } from 'react';
import { History as HistoryIcon, KeyRound, Pencil, Plus, Power, Search, ShieldCheck, Trash2 } from 'lucide-react';
import { useLang, useT } from '../../../i18n';
import { Button } from '../../../components/ui/Button';
import { DateText } from '../../../components/ui/CalendarDate';
import { useAuthStore, useCan } from '../../../stores/authStore';
import { UserRole } from '../../../types';
import { conflictsOf, moduleSummary, readOnly, useL, type Account, type Catalog } from './model';
import { ConfirmChange, EditDetails, History, ResetPassword } from './AccountDialogs';
import { Chip, RoleChip, useRoleName } from './parts';

type State = 'all' | 'active' | 'inactive' | 'open' | 'read' | 'both';
type Dialog = { kind: 'edit' | 'password' | 'activate' | 'deactivate' | 'delete' | 'history'; account: Account } | null;

export function AccountsTab({ cat, accounts, onOpen, onCreate, onDone }: {
  cat: Catalog; accounts: Account[]; onOpen: (account: Account) => void; onCreate: () => void; onDone: (message: string) => void;
}) {
  const L = useL();
  const t = useT();
  const am = useLang() === 'am';
  const may = useCan();
  const roleName = useRoleName();
  const me = useAuthStore((s) => s.user);
  const [search, setSearch] = useState(''), [role, setRole] = useState(''), [state, setState] = useState<State>('all');
  const [dialog, setDialog] = useState<Dialog>(null);

  const isOpen = (a: Account) => !a.access.set && !a.access.everything && a.role !== UserRole.GUARD;
  const TEST: Record<State, (a: Account) => boolean> = {
    all: () => true, active: (a) => a.isActive, inactive: (a) => !a.isActive, open: isOpen,
    read: (a) => !a.access.everything && readOnly(cat, a.access.actions), both: (a) => !a.access.everything && conflictsOf(cat, a.access.actions).length > 0,
  };
  const STATES: [State, string][] = [
    ['all', L('All', 'ሁሉም')], ['active', L('Active', 'ንቁ')], ['inactive', L('Deactivated', 'የታገዱ')],
    ['open', L('Not set up yet', 'ገና ያልተዘጋጁ')], ['read', L('Read only', 'ማየት ብቻ')], ['both', L('Can prepare and approve', 'ማዘጋጀትም ማጽደቅም የሚችሉ')],
  ];
  const shown = useMemo(() => {
    const words = search.toLowerCase().split(/\s+/).filter(Boolean);
    return accounts.filter((a) => (!role || a.role === role) && TEST[state](a) && words.every((w) => `${a.firstName} ${a.lastName} ${a.email} ${roleName(a.role)}`.toLowerCase().includes(w)));
  }, [accounts, search, role, state]); // eslint-disable-line react-hooks/exhaustive-deps

  const what = (a: Account) => {
    if (a.access.everything) return <Chip tone="info">{L('Everything', 'ሁሉንም')}</Chip>;
    const list = moduleSummary(cat, a.access).filter((x) => x.have);
    if (!list.length) return <Chip tone="warn">{L('No access', 'መዳረሻ የለውም')}</Chip>;
    const both = conflictsOf(cat, a.access.actions);
    return (
      <div className="flex flex-wrap gap-1 max-w-xl">
        {isOpen(a) && <Chip tone="warn" title={L('Its access has not been set on this page yet, so it still follows the role.', 'መዳረሻው እዚህ ገጽ ላይ ገና አልተዘጋጀም፣ አሁንም የስራ ድርሻውን ይከተላል።')}>{L('Follows the role', 'የስራ ድርሻውን ይከተላል')}</Chip>}
        {readOnly(cat, a.access.actions) && <Chip tone="good">{L('Read only', 'ማየት ብቻ')}</Chip>}
        {both.length > 0 && <Chip tone="warn" title={both.map((c) => (am ? c.am : c.en)).join(', ')}>{L('Prepares and approves', 'ያዘጋጃል እና ያጸድቃል')}</Chip>}
        {list.map(({ module, have, all, view }) => (
          <Chip key={module.key} title={L(`${have} of ${all} actions`, `ከ${all} ተግባራት ${have}`)}>{am ? module.am : module.en} · {view ? L('view', 'ማየት') : have === all ? L('all', 'ሁሉም') : `${have}/${all}`}</Chip>
        ))}
      </div>
    );
  };

  const iconButton = (show: boolean, label: string, icon: ReactNode, kind: NonNullable<Dialog>['kind'], account: Account, bad = false) => show && (
    <button type="button" title={label} aria-label={`${label}: ${account.firstName} ${account.lastName}`} onClick={() => setDialog({ kind, account })}
      className={`p-2 rounded-lg border border-line text-muted hover:bg-subtle ${bad ? 'hover:text-danger-text' : 'hover:text-ink'}`}>{icon}</button>
  );
  const close = () => setDialog(null);
  const done = (message: string) => { setDialog(null); onDone(message); };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[14rem]">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted pointer-events-none" />
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={L('Search by name, email or role', 'በስም፣ ኢሜይል ወይም የስራ ድርሻ ይፈልጉ')} aria-label={L('Search accounts', 'መለያ ፈልግ')} className="v-input !pl-10" />
        </div>
        <select value={role} onChange={(e) => setRole(e.target.value)} aria-label={L('Role', 'የስራ ድርሻ')} className="v-input !w-auto">
          <option value="">{L('Every role', 'ሁሉም የስራ ድርሻ')}</option>
          {Object.values(UserRole).filter((r) => accounts.some((a) => a.role === r)).map((r) => <option key={r} value={r}>{roleName(r)}</option>)}
        </select>
        {may('user.create') && <Button onClick={onCreate}><Plus className="w-4 h-4" />{L('Add account', 'መለያ ጨምር')}</Button>}
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label={L('Show', 'አሳይ')}>
        {STATES.map(([key, label]) => {
          const n = accounts.filter(TEST[key]).length;
          return (
            <button key={key} type="button" aria-pressed={state === key} onClick={() => setState(key)} className={`px-3 py-1.5 rounded-full border text-xs font-medium ${state === key ? 'bg-primary-600 border-primary-600 text-white' : 'border-line text-muted hover:text-ink hover:bg-subtle'}`}>{label} ({n})</button>
          );
        })}
      </div>

      <div className="bg-surface rounded-xl border border-line overflow-hidden">
        <div className="px-5 py-4 border-b border-line"><h3 className="text-base font-semibold text-ink">{t('settingsUsersTableTitle')}</h3></div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs font-semibold text-subtext">
                <th className="px-5 py-3">{L('Account', 'መለያ')}</th>
                <th className="px-4 py-3">{L('What it can do', 'ማድረግ የሚችለው')}</th>
                <th className="px-4 py-3">{L('Last sign-in', 'የመጨረሻ መግቢያ')}</th>
                <th className="px-4 py-3 text-right">{L('Change', 'ቀይር')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {!shown.length && <tr><td colSpan={4} className="py-14 text-center text-muted">{L('No account matches.', 'የሚመሳሰል መለያ የለም።')}</td></tr>}
              {shown.map((a) => {
                const self = a._id === me?._id, above = a.access.everything && me?.role !== UserRole.SUPER_ADMIN;
                return (
                  <tr key={a._id} className="align-top hover:bg-surface-hover">
                    <td className="px-5 py-4">
                      <p className="font-medium text-ink">{a.firstName} {a.lastName}{self && <span className="text-muted font-normal"> ({L('you', 'እርስዎ')})</span>}</p>
                      <p className="text-xs text-muted">{a.email}</p>
                      <div className="mt-1.5 flex flex-wrap gap-1"><RoleChip role={a.role} />{!a.isActive && <Chip tone="bad">{L('Deactivated', 'የታገደ')}</Chip>}</div>
                    </td>
                    <td className="px-4 py-4">{what(a)}</td>
                    <td className="px-4 py-4 text-muted whitespace-nowrap">{a.lastLogin ? <DateText value={a.lastLogin} /> : L('Never', 'ገብቶ አያውቅም')}</td>
                    <td className="px-4 py-4">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {may('user.access') && !self && !above && <Button size="sm" variant="outline" onClick={() => onOpen(a)}><ShieldCheck className="w-4 h-4" />{L('Access', 'መዳረሻ')}</Button>}
                        {iconButton(may('user.update') && !above, L('Edit name and email', 'ስም እና ኢሜይል አስተካክል'), <Pencil className="w-4 h-4" />, 'edit', a)}
                        {iconButton(may('user.password') && !self && !above, L('Reset password', 'የይለፍ ቃል ቀይር'), <KeyRound className="w-4 h-4" />, 'password', a)}
                        {iconButton(may('user.read'), L('History', 'ታሪክ'), <HistoryIcon className="w-4 h-4" />, 'history', a)}
                        {iconButton(may('user.status') && !self && !above, a.isActive ? L('Deactivate', 'እገድ') : L('Activate', 'ክፈት'), <Power className="w-4 h-4" />, a.isActive ? 'deactivate' : 'activate', a, a.isActive)}
                        {iconButton(may('user.delete') && !self && !above, L('Delete', 'ሰርዝ'), <Trash2 className="w-4 h-4" />, 'delete', a, true)}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {dialog?.kind === 'edit' && <EditDetails account={dialog.account} onClose={close} onDone={done} />}
      {dialog?.kind === 'password' && <ResetPassword account={dialog.account} onClose={close} onDone={done} />}
      {dialog?.kind === 'history' && <History account={dialog.account} cat={cat} onClose={close} />}
      {(dialog?.kind === 'activate' || dialog?.kind === 'deactivate' || dialog?.kind === 'delete') && <ConfirmChange account={dialog.account} kind={dialog.kind} onClose={close} onDone={done} />}
    </div>
  );
}

import { FormEvent, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Copy, Wand2 } from 'lucide-react';
import api from '../../../lib/api';
import { fullName } from '../../../lib/personName';
import { useLang } from '../../../i18n';
import { FormField, Select } from '../../../components/ui';
import { Button } from '../../../components/ui/Button';
import { useCan, useAuthStore } from '../../../stores/authStore';
import { UserRole } from '../../../types';
import { AccessPicker } from './AccessPicker';
import { blockOf, errorText, limitsFor, NOTHING, readOnly, sameSet, setModule, tick, useL, type Account, type Catalog, type Choice } from './model';
import { Chip, Notice, PasswordField, useRoleName } from './parts';

interface GuardRow { employee: { _id: string; firstName: string; lastName: string; employeeCode?: string } }

/**
 * One account on its own page: a new one with its first access, or the access
 * of one that exists. Nothing is sent before Save.
 */
export function AccountPage({ cat, account, accounts, onBack, onSaved }: {
  cat: Catalog; account: Account | null; accounts: Account[]; onBack: () => void; onSaved: (message: string) => void;
}) {
  const L = useL();
  const am = useLang() === 'am';
  const may = useCan();
  const roleName = useRoleName();
  const isSuper = useAuthStore((s) => s.user?.role) === UserRole.SUPER_ADMIN;
  const had = useMemo<Choice>(() => (account && !account.access.everything ? { modules: account.access.modules, actions: account.access.actions } : NOTHING), [account]);
  const [role, setRole] = useState<UserRole>(account?.role ?? UserRole.HR_ADMIN);
  const [choice, setChoice] = useState<Choice>(had);
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', password: '', employeeId: '' });
  const [guards, setGuards] = useState<GuardRow['employee'][]>([]);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const limits = useMemo(() => limitsFor(cat, role, had.actions), [cat, role, had]);
  const isGuard = role === UserRole.GUARD, everything = role === UserRole.SUPER_ADMIN;
  const mayGive = may('user.access');
  const added = choice.actions.filter((k) => !had.actions.includes(k)), removed = had.actions.filter((k) => !choice.actions.includes(k));
  const dirty = account
    ? role !== account.role || !!added.length || !!removed.length || !sameSet(choice.modules, had.modules)
    : Object.values(form).some(Boolean) || !!choice.modules.length;

  useEffect(() => {
    if (account || !isGuard || guards.length) return;
    const taken = new Set(accounts.map((a) => a.employeeId).filter(Boolean));
    api.get('/guards').then((r) => setGuards(((r.data.data ?? []) as GuardRow[]).map((g) => g.employee).filter((g) => !taken.has(g._id)))).catch((e) => setError(errorText(e, L)));
  }, [account, accounts, guards.length, isGuard, L]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  /** Starts from a list of actions; says so when some are closed here. */
  const start = (actions: string[], modules: string[] = []) => {
    const open = actions.filter((k) => !blockOf(cat, limits, k));
    setChoice(tick(cat, limits, modules.reduce((c, m) => setModule(cat, c, m, true), NOTHING), open));
    setNote(open.length === actions.length ? '' : L(`${actions.length - open.length} actions were left out: they are closed for this role, or above your own access.`, `${actions.length - open.length} ተግባራት ቀርተዋል፦ ለዚህ የስራ ድርሻ ዝግ ናቸው፣ ወይም ከእርስዎ መብት በላይ ናቸው።`));
  };
  const changeRole = (next: UserRole) => {
    const l = limitsFor(cat, next, had.actions);
    const keep = choice.actions.filter((k) => !blockOf(cat, l, k));
    setRole(next);
    setChoice(tick(cat, l, choice.modules.filter((m) => !!cat.modules.find((x) => x.key === m)?.portal === (next === UserRole.GUARD)).reduce((c, m) => setModule(cat, c, m, true), NOTHING), keep));
    setNote(keep.length === choice.actions.length || next === UserRole.SUPER_ADMIN ? '' : L(`${choice.actions.length - keep.length} ticks were taken away: they are closed for this role.`, `${choice.actions.length - keep.length} ምልክቶች ተነስተዋል፦ ለዚህ የስራ ድርሻ ዝግ ናቸው።`));
  };
  const back = () => { if (!dirty || window.confirm(L('Leave without saving? Your changes will be lost.', 'ሳያስቀምጡ ይወጣሉ? ለውጦቹ ይጠፋሉ።'))) onBack(); };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (account && everything && account.role !== role && !window.confirm(L(`Make ${account.firstName} a Super Admin? A Super Admin can do everything, including changing other accounts.`, `${account.firstName} ዋና አስተዳዳሪ ይሁኑ? ዋና አስተዳዳሪ የሌሎችን መለያ መቀየርን ጨምሮ ሁሉንም ማድረግ ይችላል።`))) return;
    setBusy(true); setError('');
    try {
      if (account) {
        await api.put(`/users/${account._id}/access`, { role, ...choice, seen: account.accessUpdatedAt ?? null });
        onSaved(L(`The access of ${account.firstName} ${account.lastName} was saved. It works from now on.`, `የ${account.firstName} ${account.lastName} መዳረሻ ተቀምጧል። ከአሁን ጀምሮ ይሰራል።`));
      } else {
        await api.post('/users', {
          firstName: form.firstName, lastName: form.lastName, email: form.email, password: form.password, role,
          ...(isGuard ? { employeeId: form.employeeId } : everything || !mayGive ? {} : { access: choice }),
        });
        onSaved(L(`The account of ${form.firstName} ${form.lastName} was created.`, `የ${form.firstName} ${form.lastName} መለያ ተፈጥሯል።`));
      }
    } catch (err) { setError(errorText(err, L)); setBusy(false); }
  };
  const field = (key: keyof typeof form) => ({ value: form[key], onChange: (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value }) });
  const others = accounts.filter((a) => a._id !== account?._id && !a.access.everything && a.role !== UserRole.GUARD && a.access.actions.length);

  return (
    <form onSubmit={save} className="space-y-4 pb-24">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={back} className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink"><ArrowLeft className="w-4 h-4" />{L('All accounts', 'ሁሉም መለያዎች')}</button>
        <h2 className="text-lg font-semibold text-ink">{account ? `${account.firstName} ${account.lastName}` : L('New account', 'አዲስ መለያ')}</h2>
        {account && <span className="text-sm text-muted">{account.email}</span>}
        {account && !account.isActive && <Chip tone="bad">{L('Deactivated', 'የታገደ')}</Chip>}
      </div>

      {account && !account.access.set && !account.access.everything && !isGuard && (
        <Notice tone="info">{L(
          'This account has not been set up here yet, so it still follows its role. The ticks show everything it can do today. Untick what it should not do and save: from then on it can do exactly what is ticked.',
          'ይህ መለያ እዚህ ገና አልተዘጋጀም፣ ስለዚህ አሁንም የስራ ድርሻውን ይከተላል። ምልክቶቹ ዛሬ ማድረግ የሚችለውን ሁሉ ያሳያሉ። ማድረግ የሌለበትን ያጥፉ እና ያስቀምጡ፦ ከዚያ በኋላ የተመረጠውን ብቻ ማድረግ ይችላል።')}</Notice>
      )}

      <section className="bg-surface rounded-xl border border-line p-4 sm:p-5 space-y-4">
        {!account && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField id="acc-first" label={L('First name', 'ስም')} required {...field('firstName')} />
            <FormField id="acc-last" label={L('Last name', 'የአባት ስም')} required {...field('lastName')} />
            <FormField id="acc-email" type="email" label={L('Email (used to sign in)', 'ኢሜይል (ለመግቢያ)')} required autoComplete="off" {...field('email')} />
            <PasswordField id="acc-password" value={form.password} onChange={(password) => setForm({ ...form, password })} />
          </div>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Select id="acc-role" label={L('Role in the company', 'በድርጅቱ ውስጥ ያለው የስራ ድርሻ')} value={role} onChange={(e) => changeRole(e.target.value as UserRole)} disabled={!!account && !mayGive}>
              {Object.values(UserRole)
                .filter((r) => r === role || ((r !== UserRole.SUPER_ADMIN || isSuper) && !(account && r === UserRole.GUARD && !account.employeeId)))
                .map((r) => <option key={r} value={r}>{roleName(r)}</option>)}
            </Select>
            <p className="mt-1 text-xs text-muted">{everything
              ? L('A Super Admin can always do everything, so there is nothing to tick.', 'ዋና አስተዳዳሪ ሁልጊዜ ሁሉንም ማድረግ ይችላል፣ የሚመረጥ ነገር የለም።')
              : L('The role is only the title. What the account can do is decided by the ticks below.', 'የስራ ድርሻው መጠሪያ ብቻ ነው። መለያው ምን ማድረግ እንደሚችል የሚወስኑት ከታች ያሉት ምልክቶች ናቸው።')}</p>
          </div>
          {!account && isGuard && (
            <Select id="acc-guard" label={L('Guard this login belongs to', 'መግቢያው የማን ጠባቂ ነው')} required {...field('employeeId')}>
              <option value="">{L('Choose a guard', 'ጠባቂ ይምረጡ')}</option>
              {guards.map((g) => <option key={g._id} value={g._id}>{fullName(g)}{g.employeeCode ? ` (${g.employeeCode})` : ''}</option>)}
            </Select>
          )}
        </div>
      </section>

      {!everything && mayGive && (account || !isGuard) && (
        <section className="space-y-3">
          <div>
            <h3 className="text-base font-semibold text-ink">{L('What this account can do', 'ይህ መለያ ማድረግ የሚችለው')}</h3>
            <p className="text-sm text-muted">{L('Grant a module first, then tick each action in it. What is not ticked is hidden and refused.', 'መጀመሪያ ሞጁሉን ይፍቀዱ፣ ከዚያ በውስጡ ያለውን እያንዳንዱን ተግባር ይምረጡ። ያልተመረጠው አይታይም፣ አይፈቀድምም።')}</p>
          </div>
          {!isGuard && (
            <div className="bg-surface rounded-xl border border-line p-4 space-y-3">
              <p className="text-xs font-semibold text-ink flex items-center gap-1.5"><Wand2 className="w-3.5 h-3.5" />{L('Start from a ready-made choice (replaces the ticks below)', 'ከተዘጋጀ ምርጫ ይጀምሩ (ከታች ያሉትን ምልክቶች ይተካል)')}</p>
              <div className="flex flex-wrap gap-2">
                {cat.presets.map((p) => (
                  <button key={p.key} type="button" title={am ? p.noteAm : p.noteEn} onClick={() => start(p.actions)} className="px-3 py-1.5 rounded-lg border border-line text-xs font-medium text-ink hover:border-primary-400 hover:bg-subtle">{am ? p.am : p.en}</button>
                ))}
                <button type="button" onClick={() => start(cat.usual[role] ?? [])} className="px-3 py-1.5 rounded-lg border border-line text-xs font-medium text-ink hover:border-primary-400 hover:bg-subtle">{L(`Usual access of ${roleName(role)}`, `የ${roleName(role)} የተለመደ መዳረሻ`)}</button>
              </div>
              {others.length > 0 && (
                <label className="flex flex-wrap items-center gap-2 text-xs text-muted">
                  <Copy className="w-3.5 h-3.5" />{L('Copy from another account', 'ከሌላ መለያ ቅዳ')}
                  <select className="v-input !h-9 !py-1 !w-auto max-w-full text-xs" value="" onChange={(e) => { const from = others.find((a) => a._id === e.target.value); if (from) start(from.access.actions, from.access.modules.filter((m) => !cat.modules.find((x) => x.key === m)?.portal)); }}>
                    <option value="">{L('Choose…', 'ይምረጡ…')}</option>
                    {others.map((a) => <option key={a._id} value={a._id}>{a.firstName} {a.lastName} ({roleName(a.role)})</option>)}
                  </select>
                </label>
              )}
            </div>
          )}
          {note && <Notice tone="info" onClose={() => setNote('')}>{note}</Notice>}
          <AccessPicker cat={cat} role={role} limits={limits} choice={choice} onChange={setChoice} />
        </section>
      )}

      <div className="fixed bottom-0 inset-x-0 z-30 bg-surface border-t border-line pl-4 sm:pl-6 pr-24 py-3">
        <div className="max-w-[1400px] mx-auto space-y-2">
          {error && <Notice tone="bad" onClose={() => setError('')}>{error}</Notice>}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted" role="status">
              {everything ? L('Can do everything', 'ሁሉንም ማድረግ ይችላል')
                : !mayGive || (!account && isGuard) ? ''
                  : !choice.actions.length ? L('Nothing ticked: this account will not be able to open anything.', 'ምንም አልተመረጠም፦ ይህ መለያ ምንም መክፈት አይችልም።')
                    : <>{L(`${choice.actions.length} actions allowed`, `${choice.actions.length} ተግባራት ተፈቅደዋል`)}{readOnly(cat, choice.actions) && <> · {L('read only', 'ማየት ብቻ')}</>}{account && dirty && <> · {L(`${added.length} added, ${removed.length} taken away`, `${added.length} ተጨምሯል፣ ${removed.length} ተነስቷል`)}</>}</>}
            </p>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={back}>{L('Cancel', 'ሰርዝ')}</Button>
              <Button type="submit" disabled={busy || (!!account && !mayGive)}>{busy ? L('Saving…', 'በማስቀመጥ ላይ…') : account ? L('Save access', 'መዳረሻውን አስቀምጥ') : L('Create account', 'መለያ ፍጠር')}</Button>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}

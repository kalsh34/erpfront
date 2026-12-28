import { useState } from 'react';
import api from '../../../lib/api';
import { useLang } from '../../../i18n';
import { useAuthStore, useCan } from '../../../stores/authStore';
import { UserRole } from '../../../types';
import { errorText, useL, type Account, type Catalog } from './model';
import { Chip, KindChip, Notice, Switch } from './parts';

/** The same access seen from the other side: for every action, the people who can do it. */
export function WhoCanTab({ cat, accounts, onOpen, onRule }: { cat: Catalog; accounts: Account[]; onOpen: (account: Account) => void; onRule: (on: boolean) => void }) {
  const L = useL();
  const am = useLang() === 'am';
  const may = useCan();
  const me = useAuthStore((s) => s.user);
  const [module, setModule] = useState('payroll'), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const name = (x: { en: string; am: string }) => (am ? x.am : x.en);

  const people = accounts.filter((a) => a.isActive && a.role !== UserRole.GUARD);
  const supers = people.filter((a) => a.access.everything), others = people.filter((a) => !a.access.everything);
  const holds = (a: Account, keys: string[]) => a.access.everything || keys.some((k) => a.access.actions.includes(k));
  const list = (who: Account[]) => who.map((a) => `${a.firstName} ${a.lastName}`).join(', ');
  const person = (a: Account) => (
    may('user.access') && a._id !== me?._id
      ? <button key={a._id} type="button" onClick={() => onOpen(a)} className="rounded-full border border-line px-2 py-0.5 text-xs text-ink hover:border-primary-400 hover:bg-subtle">{a.firstName} {a.lastName}</button>
      : <span key={a._id} className="rounded-full border border-line px-2 py-0.5 text-xs text-ink">{a.firstName} {a.lastName}</span>
  );

  const change = async (on: boolean) => {
    if (!on && !window.confirm(L('Switch the two-person rule off? One person will then be able to prepare and approve the same payroll, order, fuel entry or schedule alone.', 'የሁለት ሰው ደንብ ይጥፋ? ከዚያ አንድ ሰው ብቻውን አንድን ደመወዝ፣ ትዕዛዝ፣ ነዳጅ ወይም መርሃ ግብር አዘጋጅቶ ማጽደቅ ይችላል።'))) return;
    setBusy(true); setError('');
    try { await api.put('/users/access-policy', { twoPersonRule: on }); onRule(on); } catch (e) { setError(errorText(e, L)); }
    setBusy(false);
  };

  return (
    <div className="space-y-5">
      {error && <Notice tone="bad" onClose={() => setError('')}>{error}</Notice>}
      <section className="bg-surface rounded-xl border border-line p-4 sm:p-5">
        <div className="flex items-start gap-4">
          <Switch on={cat.twoPersonRule} disabled={busy || me?.role !== UserRole.SUPER_ADMIN} onChange={(on) => void change(on)} label={L('Two-person rule', 'የሁለት ሰው ደንብ')} />
          <div>
            <h3 className="text-base font-semibold text-ink">{L('Two-person rule', 'የሁለት ሰው ደንብ')}: {cat.twoPersonRule ? L('on', 'በርቷል') : L('off', 'ጠፍቷል')}</h3>
            <p className="text-sm text-muted mt-0.5">{L('Whoever prepared or submitted a payroll, order, quotation request, fuel entry or schedule cannot check or approve the same one, even a Super Admin.', 'ደመወዝ፣ ትዕዛዝ፣ የዋጋ ጥያቄ፣ ነዳጅ ወይም መርሃ ግብር ያዘጋጀ ወይም ያቀረበ ሰው ያንኑ ማረጋገጥ ወይም ማጽደቅ አይችልም፣ ዋና አስተዳዳሪም ቢሆን።')}{me?.role !== UserRole.SUPER_ADMIN && <> {L('Only a Super Admin can change this.', 'ይህን የሚቀይረው ዋና አስተዳዳሪ ብቻ ነው።')}</>}</p>
          </div>
        </div>
      </section>

      <section className="bg-surface rounded-xl border border-line overflow-hidden">
        <div className="px-5 py-4 border-b border-line">
          <h3 className="text-base font-semibold text-ink">{L('Who prepares and who approves', 'ማን ያዘጋጃል፣ ማን ያጸድቃል')}</h3>
          <p className="text-sm text-muted">{L('Active accounts only.', 'ንቁ መለያዎች ብቻ።')}</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-line text-left text-xs font-semibold text-subtext"><th className="px-5 py-2.5">{L('Work', 'ስራ')}</th><th className="px-4 py-2.5">{L('Prepares', 'ያዘጋጃል')}</th><th className="px-4 py-2.5">{L('Approves', 'ያጸድቃል')}</th><th className="px-4 py-2.5">{L('Result', 'ውጤት')}</th></tr></thead>
            <tbody className="divide-y divide-line">
              {cat.conflicts.map((c) => {
                const prepare = people.filter((a) => holds(a, c.prepare)), approve = people.filter((a) => holds(a, c.approve));
                const pair = prepare.some((p) => approve.some((a) => a._id !== p._id));
                const both = others.filter((a) => holds(a, c.prepare) && holds(a, c.approve));
                return (
                  <tr key={c.key} className="align-top">
                    <td className="px-5 py-3 font-medium text-ink first-letter:uppercase">{name(c)}</td>
                    <td className="px-4 py-3"><div className="flex flex-wrap gap-1">{prepare.map(person)}</div></td>
                    <td className="px-4 py-3"><div className="flex flex-wrap gap-1">{approve.map(person)}</div></td>
                    <td className="px-4 py-3">
                      {!pair ? <Chip tone="bad">{L('Needs a second account', 'ሁለተኛ መለያ ያስፈልጋል')}</Chip>
                        : both.length ? <Chip tone="warn" title={list(both)}>{L(`${both.length} can do both`, `${both.length} ሁለቱንም ይችላሉ`)}</Chip>
                          : <Chip tone="good">{L('Separated', 'ተለይቷል')}</Chip>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="bg-surface rounded-xl border border-line overflow-hidden">
        <div className="px-5 py-4 border-b border-line flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-ink">{L('Who can do what', 'ማን ምን ማድረግ ይችላል')}</h3>
            {supers.length > 0 && <p className="text-sm text-muted">{L('Super Admins can do everything:', 'ዋና አስተዳዳሪዎች ሁሉንም ማድረግ ይችላሉ፦')} {list(supers)}</p>}
          </div>
          <select value={module} onChange={(e) => setModule(e.target.value)} aria-label={L('Module', 'ሞጁል')} className="v-input !w-auto">
            {cat.modules.filter((m) => !m.portal).map((m) => <option key={m.key} value={m.key}>{name(m)}</option>)}
          </select>
        </div>
        <div className="divide-y divide-line">
          {cat.modules.find((m) => m.key === module)?.groups.filter((g) => !g.off).map((g) => (
            <div key={g.key}>
              <p className="px-5 py-2 text-xs font-semibold text-muted bg-subtle/50">{name(g)}</p>
              {g.actions.map((x) => {
                const who = others.filter((a) => a.access.actions.includes(x.key));
                return (
                  <div key={x.key} className="px-5 py-2.5 flex flex-wrap items-start gap-x-4 gap-y-1.5 border-t border-line/60">
                    <div className="w-72 max-w-full flex items-start justify-between gap-2"><span className="text-sm text-ink">{name(x)}</span><KindChip kind={x.kind} /></div>
                    <div className="flex-1 min-w-[12rem] flex flex-wrap gap-1">{who.length ? who.map(person) : <span className="text-xs text-muted">{L('Super Admins only', 'ዋና አስተዳዳሪዎች ብቻ')}</span>}</div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

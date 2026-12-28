import { useRef, useState } from 'react';
import { ChevronDown, Lock } from 'lucide-react';
import { useLang } from '../../../i18n';
import { UserRole } from '../../../types';
import { blockOf, conflictsOf, setLevel, setModule, tick, untick, useL, type Catalog, type Choice, type Level, type Limits, type Module } from './model';
import { Chip, KindChip, Notice, Switch } from './parts';

/**
 * Module first, then every action in it. Nothing outside a granted module can
 * be ticked; ticking an action also ticks what it cannot work without.
 */
export function AccessPicker({ cat, role, limits, choice, onChange }: { cat: Catalog; role: string; limits: Limits; choice: Choice; onChange: (next: Choice) => void }) {
  const L = useL();
  const am = useLang() === 'am';
  const name = (x: { en: string; am: string }) => (am ? x.am : x.en);
  // Only the guard's own portal for guard logins, and never that portal for anybody else.
  const modules = cat.modules.filter((m) => !!m.portal === (role === UserRole.GUARD));
  const [open, setOpen] = useState<string[]>(() => (choice.modules.length <= 2 ? choice.modules : []));
  // Ticks of a module switched off by mistake come back when it is switched on again.
  const parked = useRef<Record<string, string[]>>({});
  const conflicts = conflictsOf(cat, choice.actions);

  const grant = (module: Module, on: boolean) => {
    if (on) {
      const back = parked.current[module.key];
      const next = setModule(cat, choice, module.key, true);
      onChange(back?.length ? tick(cat, limits, next, back) : next);
      setOpen((x) => [...new Set([...x, module.key])]);
      return;
    }
    parked.current[module.key] = choice.actions.filter((k) => cat.item.get(k)?.module.key === module.key);
    onChange(setModule(cat, choice, module.key, false));
    setOpen((x) => x.filter((k) => k !== module.key));
  };

  const LEVELS: [Level, string, string][] = [
    ['view', L('View only', 'ማየት ብቻ'), L('Opens the pages, changes nothing', 'ገጾቹን ይከፍታል፣ ምንም አይቀይርም')],
    ['work', L('View and work', 'ማየት እና መስራት'), L('Prepares and records. No approving, deleting or settings', 'ያዘጋጃል እና ይመዘግባል። ማጽደቅ፣ መሰረዝ ወይም ቅንብር የለም')],
    ['all', L('Everything', 'ሁሉንም'), L('Every action of this module', 'የዚህ ሞጁል ሁሉም ተግባር')],
    ['none', L('Clear', 'አጥፋ'), L('Untick every action', 'ሁሉንም ምልክት አጥፋ')],
  ];

  return (
    <div className="space-y-3">
      {conflicts.length > 0 && (
        <Notice tone="warn">
          <p className="font-semibold">{L('This account can both prepare and approve', 'ይህ መለያ ማዘጋጀትም ማጽደቅም ይችላል')}: {conflicts.map(name).join(', ')}</p>
          <p className="mt-0.5">{cat.twoPersonRule
            ? L('It still cannot approve what it prepared itself. For a clear split, give approving to another account.', 'ራሱ ያዘጋጀውን ግን ማጽደቅ አይችልም። ስራውን ለመለየት ማጽደቁን ለሌላ መለያ ይስጡ።')
            : L('The two-person rule is off, so one person could do both steps alone. Give approving to another account.', 'የሁለት ሰው ደንብ ጠፍቷል፣ ስለዚህ አንድ ሰው ብቻውን ሁለቱንም ማድረግ ይችላል። ማጽደቁን ለሌላ መለያ ይስጡ።')}</p>
        </Notice>
      )}
      {modules.map((module) => {
        const granted = choice.modules.includes(module.key), isOpen = open.includes(module.key);
        const inUse = module.groups.filter((g) => !g.off).flatMap((g) => g.actions);
        const count = inUse.filter((x) => choice.actions.includes(x.key)).length;
        const anyFree = inUse.some((x) => !blockOf(cat, limits, x.key));
        return (
          <section key={module.key} aria-label={name(module)} className={`rounded-xl border bg-surface ${granted ? 'border-primary-300 dark:border-primary-500/40' : 'border-line'}`}>
            <div className="flex items-center gap-3 px-4 py-3">
              <Switch on={granted} disabled={!granted && !anyFree} onChange={(on) => grant(module, on)} label={`${L('Grant the module', 'ሞጁሉን ፍቀድ')}: ${name(module)}`} />
              <button type="button" disabled={!granted} aria-expanded={granted && isOpen} onClick={() => setOpen((x) => (isOpen ? x.filter((k) => k !== module.key) : [...x, module.key]))} className="flex-1 min-w-0 flex items-center justify-between gap-3 text-left">
                <span className="min-w-0">
                  <span className={`block text-sm font-semibold ${granted ? 'text-ink' : 'text-muted'}`}>{name(module)}</span>
                  <span className="block text-xs text-muted">
                    {!granted ? L('Not granted: this account cannot see it', 'አልተፈቀደም፡ ይህ መለያ አያየውም')
                      : count ? L(`${count} of ${inUse.length} actions allowed`, `ከ${inUse.length} ተግባራት ${count} ተፈቅደዋል`)
                        : L('Granted, but no action is ticked yet, so nothing opens', 'ተፈቅዷል፣ ግን ምንም ተግባር አልተመረጠም፣ ስለዚህ ምንም አይከፈትም')}
                  </span>
                </span>
                {granted && <ChevronDown className={`w-4 h-4 text-muted shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />}
              </button>
            </div>
            {granted && isOpen && (
              <div className="border-t border-line px-4 py-3 space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  {LEVELS.map(([level, label, title]) => (
                    <button key={level} type="button" title={title} onClick={() => onChange(setLevel(cat, limits, choice, module.key, level))} className="px-3 py-1.5 rounded-lg border border-line text-xs font-medium text-ink hover:bg-subtle">{label}</button>
                  ))}
                </div>
                {module.groups.map((group) => (
                  <fieldset key={group.key}>
                    <legend className="text-xs font-semibold text-ink mb-1.5 flex items-center gap-2">
                      {name(group)}
                      {group.off && <Chip title={L('The ticks are kept, but the page is not in the menu now.', 'ምልክቶቹ ይቀመጣሉ፣ ገጹ ግን አሁን በማውጫው ውስጥ የለም።')}>{L('page switched off', 'ገጹ ጠፍቷል')}</Chip>}
                    </legend>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6">
                      {group.actions.map((action) => {
                        const on = choice.actions.includes(action.key), block = blockOf(cat, limits, action.key);
                        const waits = !on && !block && !!action.needsAny && !action.needsAny.some((k) => choice.actions.includes(k));
                        const why = block === 'locked' ? L(`Closed for this role`, `ለዚህ የስራ ድርሻ ዝግ ነው`)
                          : block === 'above' ? L('You do not have this yourself', 'ይህ መብት እርስዎም የለዎትም')
                            : waits ? L(`First tick: ${action.needsAny!.map((k) => name(cat.item.get(k)!)).join(' / ')}`, `መጀመሪያ ይምረጡ፦ ${action.needsAny!.map((k) => name(cat.item.get(k)!)).join(' / ')}`) : '';
                        const shut = !on && (!!block || waits);
                        return (
                          <label key={action.key} className={`flex items-start gap-2.5 py-1.5 text-sm ${shut ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}>
                            <input type="checkbox" checked={on} disabled={shut} onChange={() => onChange(on ? untick(cat, choice, action.key) : tick(cat, limits, choice, [action.key]))} className="mt-0.5 w-4 h-4 accent-primary-600 shrink-0" />
                            <span className="flex-1 min-w-0 text-ink">
                              {name(action)}
                              {why && <span className="flex items-center gap-1 text-[11px] text-muted">{block && <Lock className="w-3 h-3" />}{why}</span>}
                            </span>
                            <KindChip kind={action.kind} />
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

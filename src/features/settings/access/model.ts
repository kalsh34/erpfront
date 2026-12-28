import { useCallback } from 'react';
import { useLang, type DictKey } from '../../../i18n';
import { UserRole } from '../../../types';

/** `const L = useL(); L('Accounts', 'መለያዎች')` keeps both languages next to each other. */
export function useL() {
  const lang = useLang();
  return useCallback((en: string, am: string) => (lang === 'am' ? am : en), [lang]);
}
export type L = ReturnType<typeof useL>;

export type Kind = 'view' | 'work' | 'approve' | 'remove' | 'setup';
export interface Action { key: string; kind: Kind; en: string; am: string; needs?: string[]; needsAny?: string[] }
export interface Group { key: string; en: string; am: string; off?: boolean; actions: Action[] }
export interface Module { key: string; en: string; am: string; portal?: boolean; groups: Group[] }
export interface Conflict { key: string; en: string; am: string; prepare: string[]; approve: string[] }
export interface Preset { key: string; en: string; am: string; noteEn: string; noteAm: string; actions: string[] }

/** What GET /users/access-catalog answers. */
export interface CatalogData {
  modules: Module[];
  conflicts: Conflict[];
  presets: Preset[];
  /** Actions a role can never hold. */
  locked: Record<string, string[]>;
  /** What each role could do before access was ticked per account. */
  usual: Record<string, string[]>;
  /** What the signed-in administrator may hand out. */
  mine: string[];
  twoPersonRule: boolean;
}
export interface Access { set: boolean; everything: boolean; modules: string[]; actions: string[] }
export interface Account {
  _id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  employeeId?: string | null;
  isActive: boolean;
  lastLogin?: string;
  createdAt: string;
  accessUpdatedAt?: string;
  access: Access;
}

export interface Item extends Action { module: Module; group: Group }
export interface Catalog extends CatalogData { item: Map<string, Item> }
export const indexCatalog = (data: CatalogData): Catalog => ({
  ...data,
  item: new Map(data.modules.flatMap((module) => module.groups.flatMap((group) => group.actions.map((x) => [x.key, { ...x, module, group }] as const)))),
});

export const ROLE_LABEL_KEY: Record<string, DictKey> = {
  [UserRole.SUPER_ADMIN]: 'settingsRoleSuperAdmin',
  [UserRole.SYSTEM_ADMIN]: 'settingsRoleSystemAdmin',
  [UserRole.HR_ADMIN]: 'settingsRoleHrAdmin',
  [UserRole.FINANCE_OFFICER]: 'settingsRoleFinanceOfficer',
  [UserRole.OPERATIONS]: 'settingsRoleOperations',
  [UserRole.GUARD]: 'guard',
  [UserRole.HEAD]: 'settingsRoleHead',
  [UserRole.CEO]: 'settingsRoleCeo',
};

/** The server's own reason when it gave one, otherwise a plain sentence. */
export function errorText(error: unknown, l: L): string {
  const res = (error as { response?: { status?: number; data?: { message?: unknown } } })?.response;
  if (!res) return l('The server could not be reached. Check the connection and try again.', 'አገልጋዩን ማግኘት አልተቻለም። ግንኙነትዎን አረጋግጠው እንደገና ይሞክሩ።');
  return typeof res.data?.message === 'string' && res.data.message && (res.status ?? 500) < 500
    ? res.data.message
    : l('Something went wrong. Nothing was changed.', 'ስህተት ተፈጥሯል። ምንም አልተቀየረም።');
}

// ── choosing access ─────────────────────────────────────────────────────────
/** What is ticked: the modules granted, and the actions inside them. */
export interface Choice { modules: string[]; actions: string[] }
export const NOTHING: Choice = { modules: [], actions: [] };

/** Who is choosing, and for which role: decides which ticks are open. */
export interface Limits { locked: Set<string>; may: (key: string) => boolean }
export function limitsFor(cat: Catalog, role: string, had: string[] = []): Limits {
  const locked = new Set(cat.locked[role] ?? []), mine = new Set([...cat.mine, ...had]);
  return { locked, may: (key) => !locked.has(key) && mine.has(key) };
}

export type Block = 'locked' | 'above' | null;
/** Why an action cannot be ticked at all: closed for this role, or above the administrator's own access. */
export function blockOf(cat: Catalog, limits: Limits, key: string): Block {
  const item = cat.item.get(key);
  if (!item) return 'locked';
  const chain = [key, ...(item.needs ?? [])];
  if (chain.some((k) => limits.locked.has(k))) return 'locked';
  return chain.every((k) => limits.may(k)) ? null : 'above';
}

const standing = (cat: Catalog, have: Set<string>, key: string) => {
  const item = cat.item.get(key)!;
  return (item.needs ?? []).every((n) => have.has(n)) && (!item.needsAny || item.needsAny.some((n) => have.has(n)));
};

/** Drops actions that lost what they rest on, and keeps the order of the page. */
function settle(cat: Catalog, modules: Iterable<string>, actions: Iterable<string>): Choice {
  const mods = new Set(modules), have = new Set([...actions].filter((k) => cat.item.has(k) && mods.has(cat.item.get(k)!.module.key)));
  for (let before = -1; before !== have.size;) {
    before = have.size;
    for (const k of [...have]) if (!standing(cat, have, k)) have.delete(k);
  }
  return { modules: cat.modules.map((m) => m.key).filter((m) => mods.has(m)), actions: [...cat.item.keys()].filter((k) => have.has(k)) };
}

/** Ticks actions together with everything they need, granting those modules too. */
export function tick(cat: Catalog, limits: Limits, choice: Choice, keys: string[]): Choice {
  const modules = new Set(choice.modules), actions = new Set(choice.actions);
  const add = (key: string) => {
    const item = cat.item.get(key);
    if (!item || blockOf(cat, limits, key)) return;
    (item.needs ?? []).forEach(add);
    modules.add(item.module.key);
    actions.add(key);
  };
  keys.forEach(add);
  return settle(cat, modules, actions);
}

export const untick = (cat: Catalog, choice: Choice, key: string): Choice => settle(cat, choice.modules, choice.actions.filter((k) => k !== key));

export function setModule(cat: Catalog, choice: Choice, module: string, on: boolean): Choice {
  return settle(cat, on ? [...choice.modules, module] : choice.modules.filter((m) => m !== module), choice.actions);
}

export type Level = 'none' | 'view' | 'work' | 'all';
/** The quick buttons of a module. Pages switched off in the app are left as they are. */
export function setLevel(cat: Catalog, limits: Limits, choice: Choice, module: string, level: Level): Choice {
  const kinds: Kind[] = level === 'none' ? [] : level === 'view' ? ['view'] : level === 'work' ? ['view', 'work'] : ['view', 'work', 'approve', 'remove', 'setup'];
  const own = [...cat.item.values()].filter((x) => x.module.key === module && !x.group.off);
  const rest = choice.actions.filter((k) => !own.some((x) => x.key === k));
  return tick(cat, limits, settle(cat, [...choice.modules, module], rest), own.filter((x) => kinds.includes(x.kind)).map((x) => x.key));
}

/** Prepare and approve held together, for example both sides of a payroll. */
export const conflictsOf = (cat: Catalog, actions: string[]) =>
  cat.conflicts.filter((c) => c.prepare.some((k) => actions.includes(k)) && c.approve.some((k) => actions.includes(k)));

export const readOnly = (cat: Catalog, actions: string[]) => actions.length > 0 && actions.every((k) => cat.item.get(k)?.kind === 'view');

/** How much of each granted module an account has, for the short text in the list. */
export function moduleSummary(cat: Catalog, access: Choice) {
  return cat.modules.filter((m) => access.modules.includes(m.key)).map((module) => {
    const all = module.groups.filter((g) => !g.off).flatMap((g) => g.actions.map((x) => x.key));
    const have = all.filter((k) => access.actions.includes(k));
    return { module, have: have.length, all: all.length, view: readOnly(cat, have) };
  });
}

export const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

/** A password the administrator can read out once: no look-alike characters. */
export function newPassword(length = 14): string {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  return [...crypto.getRandomValues(new Uint32Array(length))].map((n) => letters[n % letters.length]).join('');
}

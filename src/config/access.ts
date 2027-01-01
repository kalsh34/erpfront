import { MODULE_GROUPS, MODULES, type ModuleDef } from './modules';
import { can } from '../stores/authStore';
import type { UserRole } from '../types';

export interface AccessUser {
  role: string;
  permissions?: string[];
  moduleGrants?: string[];
}

/**
 * What an account must hold to open each page: any one of `needs`. First match
 * wins, so a longer address stands above the page it belongs to. Menus, tiles,
 * dashboard cards and routes all read this list. The server checks every
 * request again on its own.
 */
const PAGES: { at: RegExp; needs: string[]; module: string }[] = [
  { at: /^\/employees\/new/, needs: ['employee.create'], module: 'hr' },
  { at: /^\/employees\/import/, needs: ['employee.import'], module: 'hr' },
  { at: /^\/employees\/[^/]+\/edit/, needs: ['employee.update'], module: 'hr' },
  { at: /^\/employees\/[^/]+\/guarantor/, needs: ['guarantor.read'], module: 'hr' },
  { at: /^\/employees/, needs: ['employee.read'], module: 'hr' },
  { at: /^\/contracts/, needs: ['contract.read'], module: 'hr' },
  { at: /^\/candidates/, needs: ['candidate.read'], module: 'hr' },
  { at: /^\/departments/, needs: ['organization.read'], module: 'hr' },
  { at: /^\/companies/, needs: ['company.read'], module: 'company' },
  { at: /^\/sites/, needs: ['site.read'], module: 'company' },
  // Also needs employee.update, asked for by the route itself.
  { at: /^\/guards\/bank-accounts/, needs: ['contract.read'], module: 'hr' },
  { at: /^\/guards/, needs: ['guard.read'], module: 'operations' },
  { at: /^\/attendance/, needs: ['guard-attendance.read'], module: 'operations' },
  { at: /^\/rotations\/new/, needs: ['rotation.manage'], module: 'operations' },
  { at: /^\/rotations/, needs: ['rotation.read'], module: 'operations' },
  { at: /^\/staff-payroll/, needs: ['office-payroll.read'], module: 'payroll' },
  { at: /^\/guard-payroll/, needs: ['guard-payroll.read'], module: 'payroll' },
  { at: /^\/purchase\/suppliers/, needs: ['contact.read'], module: 'procurement' },
  { at: /^\/purchase\/products/, needs: ['product.read'], module: 'procurement' },
  { at: /^\/purchase/, needs: ['purchase.read'], module: 'procurement' },
  { at: /^\/fleet/, needs: ['fleet.read'], module: 'fleet' },
  { at: /^\/marketing\/proformas\/new/, needs: ['proforma.write'], module: 'marketing' },
  { at: /^\/marketing/, needs: ['service.read'], module: 'marketing' },
  { at: /^\/crm\/settings/, needs: ['crm.settings'], module: 'crm' },
  // Operations opens this one without any other CRM right.
  { at: /^\/crm\/handovers/, needs: ['crm.handover'], module: 'operations' },
  { at: /^\/crm\/contracts/, needs: ['crm.contract.read', 'crm.contract', 'crm.contract.approve'], module: 'crm' },
  { at: /^\/crm\/email/, needs: ['crm.email', 'crm.campaign', 'crm.campaign.approve'], module: 'crm' },
  { at: /^\/crm\/(reports|insights)/, needs: ['crm.report'], module: 'crm' },
  { at: /^\/crm/, needs: ['crm.read'], module: 'crm' },
  { at: /^\/reports/, needs: ['report.read'], module: 'reports' },
  { at: /^\/assistant/, needs: ['assistant.use'], module: 'assistant' },
  { at: /^\/settings/, needs: ['user.read', 'audit.read', 'settings.read'], module: 'administration' },
];

/** Access was ticked on the accounts page: from then on the role opens nothing by itself. */
export const isSetUp = (user?: AccessUser | null) => can(user?.permissions, 'access.custom');

/**
 * An account that has not been set up yet still follows the page's own role
 * list, or a module given to it the old way.
 */
const listed = (user: AccessUser, roles?: UserRole[] | string[], module?: string) =>
  !roles || isSetUp(user) || (roles as string[]).includes(user.role) || (!!module && !!user.moduleGrants?.includes(module));

export function mayOpen(user: AccessUser | null | undefined, path: string, roles?: UserRole[] | string[]): boolean {
  if (!user) return false;
  const page = PAGES.find((p) => p.at.test(path));
  if (page && !can(user.permissions, ...page.needs)) return false;
  return listed(user, roles, page?.module);
}

/**
 * Where a module's tile leads: its own page, or the first page of that module
 * the account may open (Recruitment without Employees, for example).
 * `undefined` hides the tile.
 */
export function tileRoute(user: AccessUser | null | undefined, tile: ModuleDef): string | null | undefined {
  if (!user) return undefined;
  if (!tile.route) return listed(user, tile.roles) ? null : undefined;
  if (mayOpen(user, tile.route, tile.roles)) return tile.route;
  if (!listed(user, tile.roles, PAGES.find((p) => p.at.test(tile.route!))?.module)) return undefined;
  const group = MODULE_GROUPS.find((g) => g.subFeatures.some((s) => s.route === tile.route));
  return group?.subFeatures.find((s) => !MODULES.some((m) => m.route === s.route) && mayOpen(user, s.route, s.roles ?? group.roles))?.route;
}

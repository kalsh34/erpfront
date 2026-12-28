import { isSetUp, type AccessUser } from '../config/access';
import { can } from '../stores/authStore';
import type { UserRole } from '../types';
import { SOP_DOCS } from './registry';
import type { SopDoc } from './types';

/** The right behind each document's module: an account set up on the accounts page follows these, not its role. */
const DOC_NEEDS: Record<string, string[]> = {
  admin: ['user.read', 'settings.read', 'audit.read'],
  hr: ['employee.read', 'contract.read', 'candidate.read', 'organization.read'],
  company: ['company.read', 'site.read'],
  'ops-guards': ['guard.read'],
  'ops-rotations': ['rotation.read'],
  'ops-attendance': ['guard-attendance.read'],
  'ops-staff-attendance': ['staff-attendance.read'],
  'pay-staff': ['office-payroll.read'],
  'pay-guards': ['guard-payroll.read'],
  reports: ['report.read'],
  purchasing: ['purchase.read', 'contact.read', 'product.read'],
  proforma: ['service.read'],
  assistant: ['assistant.use'],
  crm: ['crm.read'],
  fleet: ['fleet.read'],
  'guard-portal': ['guard.read'],
};

/** Whether this account may read and print a document. */
export function mayReadSop(user: AccessUser | null | undefined, doc: SopDoc): boolean {
  if (!user) return false;
  return isSetUp(user) ? can(user.permissions, ...(DOC_NEEDS[doc.id] ?? [])) : doc.roles.includes(user.role as UserRole);
}

/** Documents an account may read and print. */
export function sopDocsFor(user?: AccessUser | null): SopDoc[] {
  return SOP_DOCS.filter((d) => mayReadSop(user, d));
}

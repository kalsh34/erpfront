/** Shared types + helpers for the Staff Payroll v2 UI (mirrors backend snapshots). */

export interface StaffRunTotals {
  employees: number;
  grossEarnings: number;
  employeePension: number;
  employerPension: number;
  incomeTax: number;
  totalDeductions: number;
  netPay: number;
  bonus: number;
  finalAmountPaid: number;
}

export interface StaffProblem {
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  code: 'NO_ACTIVE_CONTRACT' | 'MULTIPLE_ACTIVE_CONTRACTS' | 'LEFT_DURING_MONTH';
  message: string;
}

export interface StaffRun {
  _id: string;
  periodKey: string;
  status: string;
  calculatedAt?: string;
  submittedAt?: string;
  checkedAt?: string;
  approvedAt?: string;
  paidAt?: string;
  paymentRef?: string;
  problems: StaffProblem[];
  returnHistory: { reason: string; at: string; fromStatus?: string }[];
  totals: StaffRunTotals;
}

export interface StaffRecord {
  _id: string;
  periodKey: string;
  employeeId: string | { _id: string };
  snapshot: {
    employeeCode: string;
    fullName: string;
    department?: string;
    jobPosition?: string;
    contractId: string;
    contractType?: string;
    basic: number;
    responsibilityAllowance: number;
    teleAllowance: number;
    taxableTransport: number;
    nonTaxableTransport: number;
    pensionEnrolled: boolean;
  };
  overtimeAmount: number;
  /** One line per overtime type used in this month. */
  otBreakdown?: { type: string; hours: number | null; hourlyRate: number | null; multiplier: number | null; amount: number }[];
  bonusAmount: number;
  grossEarnings: number;
  taxableEarnings: number;
  employeePension: number;
  employerPension: number;
  incomeTax: number;
  deductions: { deductionId: string; type: string; label: string; amount: number }[];
  totalDeductions: number;
  netPay: number;
  bonus: number;
  finalAmountPaid: number;
  warnings: string[];
}

export interface StaffOvertimeEntry {
  _id: string;
  employeeId: { _id: string; employeeCode: string; firstName: string; lastName: string } | string;
  periodKey: string;
  /** Overtime type; MANUAL = a typed amount. */
  type?: string;
  amount: number;
  hours?: number | null;
  /** Contract wage / standard monthly hours at entry time. */
  hourlyRate?: number | null;
  /** Multiplier used for this type. */
  multiplier?: number | null;
  /** The payroll officer typed the amount instead of the computed one. */
  amountOverride?: number | null;
  notes?: string;
  status: string;
}

/** Overtime type list, matching the backend StaffOvertimeType. */
export const STAFF_OT_TYPES: { value: string; label: string; multiplier: number }[] = [
  { value: 'NORMAL', label: 'Normal overtime', multiplier: 1.25 },
  { value: 'REST_DAY', label: 'Rest-day overtime', multiplier: 1.5 },
  { value: 'PUBLIC_HOLIDAY', label: 'Public-holiday overtime', multiplier: 2 },
  { value: 'NIGHT', label: 'Night overtime', multiplier: 1.5 },
  { value: 'REST_DAY_NIGHT', label: 'Rest-day night overtime', multiplier: 2.25 },
  { value: 'PUBLIC_HOLIDAY_NIGHT', label: 'Public-holiday night overtime', multiplier: 2.5 },
];

export const staffOtLabel = (type?: string | null) =>
  STAFF_OT_TYPES.find((t) => t.value === type)?.label || (type === 'MANUAL' ? 'Entered amount' : type || '—');

export interface StaffBonusEntry {
  _id: string;
  employeeId: { _id: string; employeeCode: string; firstName: string; lastName: string } | string;
  periodKey: string;
  amount: number;
  label: string;
  status: string;
}

export const fmtMoney = (n: number | undefined | null) =>
  (n ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Status → Badge variant for the payroll lifecycle (same as guard payroll). */
export const statusVariant = (status: string): 'default' | 'success' | 'warning' | 'danger' | 'info' => {
  switch (status) {
    case 'APPROVED':
    case 'PAID':
      return 'success';
    case 'SUBMITTED':
      return 'warning';
    case 'CHECKED':
      return 'info';
    case 'RETURNED':
      return 'danger';
    default:
      return 'default';
  }
};

import { fullName } from '../../lib/personName';

export const staffName = (e: StaffOvertimeEntry['employeeId'] | StaffBonusEntry['employeeId']) =>
  typeof e === 'object' ? `${fullName(e)} (${e.employeeCode})` : '—';

export const monthNameOf = (m: number) =>
  ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m - 1];

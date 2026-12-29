import { UserRole } from '../types';
import type { SopDoc } from './types';

/**
 * THE SOP REGISTRY — one controlled document per module.
 *
 * Content rule: a document's procedure is composed from the page guides in
 * `../help/registry.ts` (listed in `guideIds`). Edit the guide, and the
 * printed SOP follows. Only Purchasing, Proforma and Fleet have no guides
 * yet, so their steps live on the document itself (`procedure`).
 *
 * Change control: when a procedure changes, bump `version`, move
 * `effectiveDate` forward, extend `reviewDate` by a year and append a row to
 * `revisions`. Never rewrite history — a printed copy must stay traceable.
 */

/** Human "where in the app" label for each page guide, in nav language. */
export const SCREEN_LABELS: Record<string, string> = {
  login: 'Sign In',
  dashboard: 'Dashboard',
  employees: 'HR & People → Employees',
  'employee-form': 'HR & People → Employees → New / Edit',
  guarantor: 'HR & People → Employees → Guarantor',
  contract: 'HR & People → Employees → Contract',
  companies: 'Company → Companies',
  sites: 'Company → Sites',
  'site-detail': 'Company → Sites → Site detail',
  'site-qr-codes': 'Company → Sites → QR Codes',
  guards: 'Operations → Guards',
  'guard-bank-accounts': 'Operations → Guards → Bank accounts',
  rotations: 'Operations → Rotations',
  'rotation-wizard': 'Operations → Rotations → New rotation',
  'rotation-detail': 'Operations → Rotations → Rotation detail',
  'staff-attendance': 'HR & People → Staff Attendance',
  'guard-attendance': 'Operations → Attendance',
  departments: 'HR & People → Departments & Positions',
  'staff-payroll': 'Payroll → Staff Payroll',
  'guard-payroll': 'Payroll → Guard Payroll',
  profile: 'My Profile',
  settings: 'Administration → Settings',
  reports: 'Reports',
  'guard-dashboard': 'Guard Portal → Dashboard',
  'guard-scan': 'Guard Portal → Scan QR',
  'guard-shifts': 'Guard Portal → My Shifts',
  'guard-my-sites': 'Guard Portal → My Sites',
  'guard-my-profile': 'Guard Portal → My Profile',
};

export const SOP_MODULE_LABELS: Record<string, string> = {
  admin: 'Administration',
  hr: 'HR & People',
  company: 'Company',
  ops: 'Operations',
  payroll: 'Payroll',
  reports: 'Reports',
  procurement: 'Purchasing',
  marketing: 'Proforma',
  crm: 'Sales & CRM',
  assistant: 'Ask Vital',
  guard: 'Guard Portal',
};

const ISSUE_DATE = '2026-12-04';
const NEXT_REVIEW = '2027-12-04';

const ADMIN_ROLES = [
  UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN,
  UserRole.FINANCE_OFFICER, UserRole.OPERATIONS, UserRole.HEAD, UserRole.CEO,
];
const HR_ROLES = [
  UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN,
  UserRole.FINANCE_OFFICER, UserRole.CEO,
];
const COMPANY_ROLES = [
  UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN,
  UserRole.FINANCE_OFFICER, UserRole.OPERATIONS, UserRole.CEO,
];
const OPS_ROLES = [
  UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN,
  UserRole.OPERATIONS, UserRole.CEO,
];
const SCHEDULING_ROLES = [
  UserRole.SUPER_ADMIN, UserRole.HR_ADMIN, UserRole.OPERATIONS, UserRole.HEAD, UserRole.CEO,
];
const PAYROLL_ROLES = [
  UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN,
  UserRole.FINANCE_OFFICER, UserRole.HEAD, UserRole.CEO,
];
const SETTINGS_ROLES = [
  UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.FINANCE_OFFICER, UserRole.CEO,
];
const PURCHASING_ROLES = [
  UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN,
  UserRole.FINANCE_OFFICER, UserRole.HEAD, UserRole.CEO,
];

const STANDARD_ESCALATION = [
  'In-app first: the round ? button on the page opens that page\u2019s guide, and the Help Center searches every guide, tour and concept article.',
  'If the procedure cannot be completed because data is missing, correct the source module (employee, site, assignment, contract) — do not work around it.',
  'If a screen behaves differently from this document, stop and report it to the procedure owner; the document is the controlled version.',
];

export const SOP_DOCS: SopDoc[] = [
  // ── Administration ────────────────────────────────────────────────────────
  {
    id: 'admin',
    code: 'SOP-ADM-001',
    title: 'Administration, Users and Access Control',
    moduleId: 'admin',
    version: '1.1',
    effectiveDate: '2026-12-27',
    reviewDate: '2027-12-27',
    ownerRole: 'System Admin',
    roles: SETTINGS_ROLES,
    purpose:
      'Defines how accounts are created, how each account is given its modules and the single actions inside them, how preparing and approving are kept with different people, and how the audit log is used to answer “who changed what”.',
    scope: [
      'Creating staff accounts and changing what each may do.',
      'Checking who prepares and who approves each kind of work, and reading the audit log.',
      'A user\u2019s own account settings (name, photo, password).',
      'Not covered: changing a person\u2019s employment data (see SOP-HR-001) or payroll configuration (see SOP-PAY-001 / SOP-PAY-002).',
    ],
    definitions: [
      { term: 'Role', meaning: 'The position of the account (Super Admin, System Admin, HR Admin, Finance Officer, Operations, Head, CEO, Guard). It limits what the account can be given; it opens nothing by itself once the account is set up.' },
      { term: 'Module', meaning: 'A part of the system, such as Payroll. It must be given before any action inside it.' },
      { term: 'Action', meaning: 'One function or button, such as Submit staff payroll. Each is given separately. What is not given is hidden and refused.' },
      { term: 'Two-person rule', meaning: 'Whoever prepared or submitted a record cannot approve the same one. Only a Super Admin can switch it.' },
      { term: 'Read-only account', meaning: 'An account that may view, use Reports and Ask Vital, and change nothing.' },
    ],
    guideIds: ['settings', 'profile'],
    escalation: STANDARD_ESCALATION,
    revisions: [
      { version: '1.0', date: ISSUE_DATE, note: 'Initial issue — generated from the Administration page guides.' },
      { version: '1.1', date: '2026-12-27', note: 'Access is given per module and per action; two-person rule and read-only accounts added.' },
    ],
  },

  // ── HR & People ───────────────────────────────────────────────────────────
  {
    id: 'hr',
    code: 'SOP-HR-001',
    title: 'Employees, Guarantors and Contracts',
    moduleId: 'hr',
    version: '1.0',
    effectiveDate: ISSUE_DATE,
    reviewDate: NEXT_REVIEW,
    ownerRole: 'HR Admin',
    roles: HR_ROLES,
    purpose:
      'The complete onboarding and maintenance path for a person: register the employee, attach and verify the guarantor, record the contract, and keep departments, positions and pay grades usable by the rest of the system.',
    scope: [
      'Hiring a new employee and keeping an existing record current.',
      'Guarantor registration, verification and rejection.',
      'Employment contracts, salary lines and pension participation.',
      'Departments, positions and pay grades used as contract salary structures.',
      'Not covered: assigning a guard to a site (SOP-OPS-001) or running payroll (SOP-PAY-001 / SOP-PAY-002).',
    ],
    definitions: [
      { term: 'INACTIVE hire', meaning: 'Every new employee starts INACTIVE. They become ACTIVE only with an active contract and a verified guarantor on file.' },
      { term: 'Category', meaning: 'Guard or Office Staff. It decides which payroll system the person enters and is not meant to be flipped later.' },
      { term: 'Pension opt-out', meaning: 'A contract with “participates in pension” unticked. No employee (7%) or employer (11%) contribution is computed for that person.' },
      { term: 'Contract snapshot', meaning: 'The contract values copied into each payroll run. Later contract edits never rewrite a past payslip.' },
    ],
    guideIds: ['employees', 'employee-form', 'guarantor', 'contract', 'departments'],
    escalation: STANDARD_ESCALATION,
    revisions: [
      { version: '1.0', date: ISSUE_DATE, note: 'Initial issue — generated from the HR & People page guides.' },
    ],
  },

  // ── Company ───────────────────────────────────────────────────────────────
  {
    id: 'company',
    code: 'SOP-COM-001',
    title: 'Client Companies, Sites and Site QR Codes',
    moduleId: 'company',
    version: '1.0',
    effectiveDate: ISSUE_DATE,
    reviewDate: NEXT_REVIEW,
    ownerRole: 'Operations Manager',
    roles: COMPANY_ROLES,
    purpose:
      'How a client company and each guarded site are registered, priced and kept accurate, and how the site QR codes that guards scan are produced and posted.',
    scope: [
      'Registering and maintaining client companies (TIN, prices, agreement dates, contacts).',
      'Creating sites, their classifications, manpower and contact details.',
      'Printing and posting site QR codes used for attendance.',
      'Not covered: assigning guards to a site (SOP-OPS-001) or quoting a prospect (SOP-PRF-001).',
    ],
    definitions: [
      { term: 'Site code', meaning: 'The unique identifier guards type or scan. It is the attendance key — treat it as permanent once posted.' },
      { term: 'Payment price / OT price', meaning: 'The client agreement rates recorded on the company; site compensation for payroll is recorded separately in Payroll.' },
      { term: 'Tax center / pension site', meaning: 'The statutory location recorded on the site; these feed payroll reporting.' },
    ],
    guideIds: ['companies', 'sites', 'site-detail', 'site-qr-codes'],
    escalation: STANDARD_ESCALATION,
    revisions: [
      { version: '1.0', date: ISSUE_DATE, note: 'Initial issue — generated from the Company page guides.' },
    ],
  },

  // ── Operations ────────────────────────────────────────────────────────────
  {
    id: 'ops-guards',
    code: 'SOP-OPS-001',
    title: 'Guard Roster and Site Assignments',
    moduleId: 'ops',
    version: '1.0',
    effectiveDate: ISSUE_DATE,
    reviewDate: NEXT_REVIEW,
    ownerRole: 'Operations Manager',
    roles: OPS_ROLES,
    purpose:
      'How guards are assigned to client sites, which assignment is the payroll “primary” site, how a guard is relieved, and how genuine assignment mistakes are corrected with an audit trail.',
    scope: [
      'Day-to-day assignment and relief of guards.',
      'Designating the single primary (contract) site used by payroll.',
      'Audited correction of historical assignments.',
      'Not covered: hiring the guard (SOP-HR-001), scheduling shifts (SOP-OPS-002) or recording hours (SOP-OPS-003).',
    ],
    definitions: [
      { term: 'Assignment', meaning: 'A guard ↔ site link with an effective start date (and optional end date).' },
      { term: 'Primary site', meaning: 'The one site per guard used for the structured payroll calculation. Exactly one must be effective for a payroll month.' },
      { term: 'Relieve', meaning: 'End an assignment. The guard becomes unassigned; history stays intact.' },
    ],
    guideIds: ['guards'],
    escalation: STANDARD_ESCALATION,
    revisions: [
      { version: '1.0', date: ISSUE_DATE, note: 'Initial issue — generated from the Operations → Guards page guide.' },
    ],
  },
  {
    id: 'ops-rotations',
    code: 'SOP-OPS-002',
    title: 'Shift Scheduling (Rotations)',
    moduleId: 'ops',
    version: '1.0',
    effectiveDate: ISSUE_DATE,
    reviewDate: NEXT_REVIEW,
    ownerRole: 'Operations Manager',
    roles: SCHEDULING_ROLES,
    purpose:
      'Builds a fair, rule-checked shift schedule for a site and takes it through review to publication, so every guard knows their shifts and attendance can be compared with the plan.',
    scope: [
      'Creating a rotation for a site and its guard pool.',
      'Generating, reviewing and resolving schedule conflicts.',
      'Approving and publishing the schedule for live use.',
      'Not covered: paying the hours worked (SOP-PAY-002).',
    ],
    definitions: [
      { term: 'Rotation', meaning: 'The schedule container for one site: shift design, rest rules, guard pool and the generated assignments.' },
      { term: 'Published rotation', meaning: 'The schedule the site actually works. Only a published rotation is used for attendance comparison.' },
      { term: 'Conflict', meaning: 'A rule break detected by the engine (minimum rest, double assignment, short staffing). Critical conflicts must be fixed before publishing.' },
    ],
    guideIds: ['rotations', 'rotation-wizard', 'rotation-detail'],
    escalation: STANDARD_ESCALATION,
    revisions: [
      { version: '1.0', date: ISSUE_DATE, note: 'Initial issue — generated from the Rotations page guides.' },
    ],
  },
  {
    id: 'ops-attendance',
    code: 'SOP-OPS-003',
    title: 'Guard Attendance and Monthly Hours',
    moduleId: 'ops',
    version: '1.0',
    effectiveDate: ISSUE_DATE,
    reviewDate: NEXT_REVIEW,
    ownerRole: 'Operations Manager',
    roles: [UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.OPERATIONS, UserRole.FINANCE_OFFICER, UserRole.CEO],
    purpose:
      'Records the hours each guard actually worked, classifies them as normal, Sunday or OT, and produces the monthly hours sheet the site signs — the single input Guard Payroll consumes.',
    scope: [
      'Daily entry of hours per site and date.',
      'Monthly hours per guard: normal, Sunday and OT hours.',
      'Monthly totals, payroll readiness and issue counts.',
      'Not covered: converting hours into pay (SOP-PAY-002).',
    ],
    definitions: [
      { term: 'Normal hours', meaning: 'Regular hours at the guard\u2019s primary site, paid at the basic hourly rate.' },
      { term: 'Sunday hours', meaning: 'Sunday / rest-day hours, paid at the site\u2019s OT rate (site compensation ÷ 240 unless configured otherwise).' },
      { term: 'OT hours', meaning: 'Overtime other than Sunday work, paid at the site OT rate.' },
      { term: 'OT only', meaning: 'A guard who is not primary at the selected site may enter Sunday/OT hours only; the normal input is locked for that row.' },
    ],
    guideIds: ['guard-attendance'],
    escalation: STANDARD_ESCALATION,
    revisions: [
      { version: '1.0', date: ISSUE_DATE, note: 'Initial issue — generated from the Operations → Attendance page guide, aligned with the normal / Sunday / OT hour policy.' },
    ],
  },
  {
    id: 'ops-staff-attendance',
    code: 'SOP-OPS-004',
    title: 'Staff Attendance and Payable Days',
    moduleId: 'hr',
    version: '1.0',
    effectiveDate: ISSUE_DATE,
    reviewDate: NEXT_REVIEW,
    ownerRole: 'HR Admin',
    roles: [UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.CEO],
    purpose:
      'Marks office-staff attendance for a month, summarises payable days and controls the payroll period lock that freezes the figures before Staff Payroll runs.',
    scope: [
      'Daily status marking (present, absent, leave, half day, holiday, weekend).',
      'Payable-days summary and monthly print report.',
      'Locking and unlocking payroll periods.',
      'Not covered: calculating staff pay (SOP-PAY-001).',
    ],
    definitions: [
      { term: 'Payable day', meaning: 'A day that counts toward pay. WEEKEND counts; ABSENT and UNPAID_LEAVE do not.' },
      { term: 'Locked period', meaning: 'A month frozen for payroll. Corrections require an unlock with a written reason.' },
    ],
    guideIds: ['staff-attendance'],
    escalation: STANDARD_ESCALATION,
    revisions: [
      { version: '1.0', date: ISSUE_DATE, note: 'Initial issue — generated from the Staff Attendance page guide.' },
    ],
  },

  // ── Payroll ───────────────────────────────────────────────────────────────
  {
    id: 'pay-staff',
    code: 'SOP-PAY-001',
    title: 'Staff Payroll Run',
    moduleId: 'payroll',
    version: '1.0',
    effectiveDate: ISSUE_DATE,
    reviewDate: NEXT_REVIEW,
    ownerRole: 'Finance Officer',
    roles: PAYROLL_ROLES,
    purpose:
      'Runs the monthly office-staff payroll from contract snapshots and attendance: calculate, review, add extras and deductions, then submit, check, approve, export and mark as paid.',
    scope: [
      'Monthly staff payroll calculation and review.',
      'Overtime, bonus, loans, penalties and advances.',
      'Statutory exports (bank, tax, pension) and the payroll register.',
      'Not covered: guard payroll (SOP-PAY-002) or changing a contract (SOP-HR-001).',
    ],
    definitions: [
      { term: 'Run state', meaning: 'DRAFT → SUBMITTED → CHECKED → APPROVED → PAID. Calculation and correction only happen in DRAFT.' },
      { term: 'Return for correction', meaning: 'The controlled way back from a locked state; requires a written reason and is audited.' },
      { term: 'Snapshot', meaning: 'The contract values frozen into the run — later contract edits never rewrite a paid month.' },
    ],
    guideIds: ['staff-payroll'],
    escalation: STANDARD_ESCALATION,
    revisions: [
      { version: '1.0', date: ISSUE_DATE, note: 'Initial issue — generated from the Staff Payroll page guide.' },
    ],
  },
  {
    id: 'pay-guards',
    code: 'SOP-PAY-002',
    title: 'Guard Payroll Run',
    moduleId: 'payroll',
    version: '1.0',
    effectiveDate: ISSUE_DATE,
    reviewDate: NEXT_REVIEW,
    ownerRole: 'Finance Officer',
    roles: PAYROLL_ROLES,
    purpose:
      'Converts the recorded attendance hours into guard pay site by site: readiness gate, calculation, per-site breakdown, review lifecycle, statutory deductions and payment.',
    scope: [
      'Monthly guard payroll from monthly hours and site compensation.',
      'Site compensation history and effective dates.',
      'Loans, penalties and statutory deductions.',
      'Exports and payment recording.',
      'Not covered: recording hours (SOP-OPS-003) or the staffing structure behind the rates (SOP-OPS-001).',
    ],
    definitions: [
      { term: 'OT rate', meaning: 'Site compensation ÷ 240 (divisor configurable in the Settings tab). Used for OT hours on that site.' },
      { term: 'Structural reserve', meaning: 'The fixed 32 Sunday hours built into the primary-site compensation. It is never entered as hours and never paid twice.' },
      { term: 'Additional site', meaning: 'Any site other than the primary. All hours worked there pay at that site\u2019s OT rate — no basic, no transport.' },
    ],
    guideIds: ['guard-payroll', 'guard-bank-accounts'],
    escalation: STANDARD_ESCALATION,
    revisions: [
      { version: '1.0', date: ISSUE_DATE, note: 'Initial issue — generated from the Guard Payroll page guide, aligned with the normal / Sunday / OT hour policy.' },
    ],
  },

  // ── Reports ───────────────────────────────────────────────────────────────
  {
    id: 'reports',
    code: 'SOP-REP-001',
    title: 'Reports, Exports and Printing',
    moduleId: 'reports',
    version: '1.0',
    effectiveDate: ISSUE_DATE,
    reviewDate: NEXT_REVIEW,
    ownerRole: 'Finance Officer',
    roles: ADMIN_ROLES,
    purpose:
      'One filterable report per module, exported to CSV or printed — the read-only view used for management review, statutory filing and reconciliation.',
    scope: [
      'Selecting a report, filtering by period and status.',
      'Exporting CSV and printing.',
      'Reconciling report figures with the owning module.',
    ],
    definitions: [
      { term: 'Report tab', meaning: 'One report per module; tabs the user cannot access are not shown.' },
      { term: 'Reconciliation', meaning: 'Report totals must equal the module\u2019s own figures. A mismatch is a defect to report, not something to adjust by hand.' },
    ],
    guideIds: ['reports'],
    escalation: STANDARD_ESCALATION,
    revisions: [
      { version: '1.0', date: ISSUE_DATE, note: 'Initial issue — generated from the Reports page guide.' },
    ],
  },

  // ── Purchasing (authored: no page guide yet) ───────────────────────────────
  {
    id: 'purchasing',
    code: 'SOP-PUR-001',
    title: 'Purchasing: Requisition to Supplier Payment',
    moduleId: 'procurement',
    version: '1.0',
    effectiveDate: ISSUE_DATE,
    reviewDate: NEXT_REVIEW,
    ownerRole: 'Finance Officer',
    roles: PURCHASING_ROLES,
    purpose:
      'The purchase-to-pay path: a documented need becomes a request for quotation, quotations are compared, an approved purchase order is issued, goods are received against it, and the supplier bill is matched before payment.',
    scope: [
      'Registering suppliers and products used on purchase documents.',
      'RFQs, vendor quotations and comparison.',
      'Purchase orders, approval, cancellation and closing.',
      'Goods receipt (GRN) and supplier bills.',
      'Not covered: deciding the budget, or paying the supplier through the bank.',
    ],
    definitions: [
      { term: 'RFQ', meaning: 'Request for quotation sent to one or more suppliers for defined items and quantities.' },
      { term: 'PO', meaning: 'Purchase order. Only an APPROVED order is a commitment to the supplier.' },
      { term: 'GRN', meaning: 'Goods received note — the receipt recorded against a PO, in full or in part.' },
      { term: 'Three-way match', meaning: 'Ordered (PO) vs received (GRN) vs billed (supplier bill). Differences are investigated before payment.' },
    ],
    guideIds: [],
    procedure: [
      {
        title: 'Prepare suppliers and products',
        items: [
          { text: 'Purchasing → Suppliers: register each supplier with its legal name, TIN and contact person. An unregistered supplier cannot be quoted or ordered.' },
          { text: 'Purchasing → Products: register items with unit of measure and category so RFQs and POs use the same wording everywhere.' },
          { text: 'Purchasing → Settings: confirm numbering, approval and default terms before the first order of the period.' },
        ],
      },
      {
        title: 'Raise the RFQ and collect quotations',
        items: [
          { text: 'Purchasing → RFQs → New RFQ. Add every item with quantity and required date, and invite the suppliers who should quote.' },
          { text: 'Save the RFQ as DRAFT, then send it to the invited suppliers and record each quotation against the RFQ as it arrives.' },
          { text: 'Never order from a verbal quote: if it is not recorded against the RFQ, it did not happen.', example: 'A late quotation arriving after the decision is recorded on the RFQ but excluded from the comparison.' },
        ],
      },
      {
        title: 'Compare and select',
        items: [
          { text: 'Purchasing → Compare Quotes: choose the RFQ and review price, lead time and terms side by side.' },
          { text: 'The comparison supports the decision — record why the chosen supplier was selected when it is not the lowest price.' },
        ],
      },
      {
        title: 'Issue the purchase order',
        items: [
          { text: 'Create the PO from the selected quotation. Verify quantities, unit prices, delivery point and required date before saving.' },
          { text: 'The PO starts DRAFT. Approval moves it to APPROVED; only then may it be sent to the supplier.' },
          { text: 'Use Cancel (not deletion) for an order that will not proceed, so the trail stays complete.' },
        ],
      },
      {
        title: 'Receive the goods',
        items: [
          { text: 'Purchasing → Receipts (GRN) → new receipt against the PO, recording the quantity actually delivered.' },
          { text: 'Record each partial delivery as it arrives; the PO is complete only when every line is received.' },
          { text: 'Do not sign for goods that do not match the PO — reject the delivery and record the reason instead.' },
        ],
      },
      {
        title: 'Record and match the supplier bill',
        items: [
          { text: 'Purchasing → Vendor Bills: enter the supplier invoice number, date and amounts against the PO and its receipts.' },
          { text: 'Investigate any difference between ordered, received and billed quantity or price before approving for payment.', example: 'Price changed because a quotation was superseded — update the PO through the proper approval, not the bill.' },
        ],
      },
      {
        title: 'Review and close',
        items: [
          { text: 'Purchasing → Reports for spend by supplier, product and period.' },
          { text: 'Close completed orders, and keep RFQs, POs, GRNs and bills — they are the audit evidence for the payment.' },
        ],
      },
    ],
    actions: [
      { label: 'New RFQ', does: 'Creates a request for quotation with items and invited suppliers.', requiresPermission: 'purchase.create' },
      { label: 'Record quotation', does: 'Attaches a supplier quotation to the RFQ for comparison.' },
      { label: 'Create PO', does: 'Raises a purchase order, normally from the selected quotation; starts as DRAFT.' },
      { label: 'Approve / Cancel PO', does: 'Approves the order so it can be sent, or cancels it while keeping the record.', impact: 'statutory' },
      { label: 'Receive (GRN)', does: 'Records delivered quantities against the PO, in full or in part.' },
      { label: 'Supplier bill', does: 'Records the supplier invoice against the order and receipts for matching.' },
      { label: 'Export', does: 'Downloads the filtered purchasing report as CSV.' },
    ],
    problems: {
      title: 'Common mistakes',
      items: [
        { text: 'Instructing a supplier before the PO is APPROVED — the order is not a commitment until approved.' },
        { text: 'Receiving more or fewer items than the PO without correcting the order — the bill then cannot be matched.' },
        { text: 'Paying a bill with no GRN behind it — goods receipt is the evidence that the company received what it is paying for.' },
        { text: 'Editing a supplier\u2019s price on the bill instead of the PO — the price history becomes unreliable.' },
      ],
    },
    escalation: [
      ...STANDARD_ESCALATION,
      'Approval or cancellation of a purchase order: the purchasing approver named in Purchasing → Settings.',
    ],
    revisions: [
      { version: '1.0', date: ISSUE_DATE, note: 'Initial issue — authored from the Purchasing module screens (no page guide yet).' },
    ],
  },

  // ── Proforma (authored) ───────────────────────────────────────────────────
  {
    id: 'proforma',
    code: 'SOP-PRF-001',
    title: 'Proforma Quotations for Prospective Clients',
    moduleId: 'marketing',
    version: '2.0',
    effectiveDate: '2026-12-29',
    reviewDate: NEXT_REVIEW,
    ownerRole: 'CEO',
    roles: [UserRole.SUPER_ADMIN, UserRole.CEO],
    purpose:
      'Registers a prospective client company and its site, keeps the guard service-role price catalog correct, and issues a numbered proforma quotation priced from that catalog.',
    scope: [
      'Registering prospect companies and their sites.',
      'Maintaining the service role catalog (rates, multipliers, shift rules).',
      'Issuing, printing and following up numbered proformas.',
      'Not covered: turning an accepted quotation into live sites and guard assignments (SOP-COM-001, SOP-OPS-001).',
    ],
    definitions: [
      { term: 'Service role', meaning: 'A guard position in the catalog (for example a static guard or a supervisor) with its rate, multipliers and shift rules.' },
      { term: 'Proforma', meaning: 'A numbered quotation for one company site. It is a priced offer, not a contract.' },
      { term: 'Registration', meaning: 'A company must be registered before any proforma can be issued to it.' },
    ],
    guideIds: ['proformas'],
    procedure: [
      {
        title: 'Register the prospect',
        items: [
          { text: 'Proforma → Companies: register the company with legal name, TIN and contact person.' },
          { text: 'Open Manage sites on the company row and add the site(s) the quotation covers — a proforma is addressed to one site.', example: 'A client with three guarded locations gets three site records and, normally, three proformas.' },
        ],
      },
      {
        title: 'Keep the price catalog correct',
        items: [
          { text: 'Proforma → Service Roles: verify the role, monthly rate, multipliers and shift rules that the quotation will use.' },
          { text: 'Fix a rate in the catalog, never on the quotation line — otherwise every future quotation drifts from the agreed price.' },
        ],
      },
      {
        title: 'Issue the quotation',
        items: [
          { text: 'Proforma → Proformas → Issue New Proforma: choose the company and site.' },
          { text: 'Add one line per role with headcount and shift pattern; check the computed totals, validity period and payment terms before issuing.' },
          { text: 'A discount or a special price may need approval first (CRM settings decide when). Send it for approval; the person who approves cannot be skipped.' },
          { text: 'To change an issued proforma, make a new version. The old one stays readable and is replaced when the new one is issued.' },
          { text: 'Issuing allocates the proforma number. The document is then openable from the list.', example: 'Numbers are sequential and are never reused after cancellation.' },
        ],
      },
      {
        title: 'Send and follow up',
        items: [
          { text: 'Open the proforma and use Print / save as PDF; send the PDF to the client through the normal commercial channel.' },
          { text: 'Track the follow-up in the list until the client accepts or declines; record the outcome so the pipeline is accurate. The deal in the CRM follows by itself.' },
          { text: 'An accepted proforma is still not a contract: create or confirm the live site and guard assignments in the Company and Operations modules.' },
        ],
      },
    ],
    actions: [
      { label: 'Register company', does: 'Creates the prospect company record required before quoting.', requiresPermission: 'marketing.company.manage' },
      { label: 'Manage sites', does: 'Adds the guarded locations a proforma can be addressed to.' },
      { label: 'Add role line', does: 'Prices one catalog role with headcount and shift pattern.' },
      { label: 'Approve', does: 'Confirms a discount or special price so the proforma can be issued.', requiresPermission: 'proforma.discount' },
      { label: 'Issue proforma', does: 'Allocates the proforma number and fixes the document; it can no longer be edited as a draft.', impact: 'statutory' },
      { label: 'Print / save as PDF', does: 'Produces the client-facing quotation document.' },
    ],
    problems: {
      title: 'Common mistakes',
      items: [
        { text: 'Quoting a role that is not in the catalog, or typing a rate manually — the catalog is the controlled price source.' },
        { text: 'Issuing a proforma to an unregistered company or without a site — the document has no valid addressee.' },
        { text: 'Treating an accepted proforma as a signed contract before the site and guards exist in the system.' },
      ],
    },
    escalation: STANDARD_ESCALATION,
    revisions: [
      { version: '1.0', date: ISSUE_DATE, note: 'Initial issue — authored from the Proforma module screens (no page guide yet).' },
      { version: '2.0', date: '2026-12-29', note: 'Approval of discounts, versions, one-time prices, delivery and the link to the CRM deal were added.' },
    ],
  },

  // ── Ask Vital ─────────────────────────────────────────────────────────────
  {
    id: 'assistant',
    code: 'SOP-ASK-001',
    title: 'Asking Vital for Figures',
    moduleId: 'assistant',
    version: '1.0',
    effectiveDate: ISSUE_DATE,
    reviewDate: NEXT_REVIEW,
    ownerRole: 'System Administrator',
    roles: ADMIN_ROLES,
    purpose:
      'Gives office staff a quick, correct way to look up figures by asking a question, and sets the rule for checking an answer before anyone acts on it.',
    scope: [
      'Questions about people, sites, clients, payroll, attendance, fleet, purchasing and alerts.',
      'Checking an answer before it is used in a decision or a report.',
      'Not covered: changing records. Every change is made in its own module.',
    ],
    definitions: [
      { term: 'Active', meaning: 'A person whose status is Active or Contracted. The same rule is used in the rest of the system.' },
      { term: 'How I got this', meaning: 'The part under an answer that shows exactly which records were looked up.' },
    ],
    guideIds: ['assistant'],
    escalation: [
      'An answer differs from the module itself: use the figure in the module and report the question to the System Administrator.',
      'You cannot see information you need for your work: ask the System Administrator to review your access.',
    ],
    revisions: [
      { version: '1.0', date: ISSUE_DATE, note: 'First issue.' },
    ],
  },

  // ── Sales & CRM (authored) ────────────────────────────────────────────────
  {
    id: 'crm',
    code: 'SOP-CRM-001',
    title: 'Sales & CRM: From First Contact to Renewal',
    moduleId: 'crm',
    version: '2.0',
    effectiveDate: '2026-12-29',
    reviewDate: NEXT_REVIEW,
    ownerRole: 'CEO',
    roles: [UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HEAD, UserRole.OPERATIONS, UserRole.CEO],
    purpose:
      'Keeps every client, contact, deal, survey, proforma, tender and agreement in one place, hands won work to Operations without losing anything, and renews it in time.',
    scope: [
      'Clients, contacts, deals and the sales history.',
      'Agent suggestions, their approval and their limits.',
      'Site surveys, tenders, email to clients, agreements and renewals.',
      'The handover from Sales to Operations.',
      'Not covered: the proforma itself (SOP-PRF-001), assigning guards to the site (SOP-OPS-001) and invoices or payments, which this system does not keep.',
    ],
    definitions: [
      { term: 'Deal', meaning: 'One possible contract with one client: the posts, the price, the stage and the next step.' },
      { term: 'Win chance', meaning: 'A percentage calculated from the stage, recent contact, the people known and past results. The reasons are listed on the deal.' },
      { term: 'Agent', meaning: 'A part of the system that looks for work to do and suggests it. It never sends a message to a client.' },
      { term: 'Handover', meaning: 'The package with places, posts and dates that Sales sends after a deal is won. Operations accepts it and connects or creates the sites.' },
      { term: 'Estimate / signed', meaning: 'An open deal is an estimate. Only a signed agreement counts as signed value. The two are never added together.' },
    ],
    guideIds: ['crm-dashboard', 'crm-clients', 'crm-pipeline', 'crm-deal', 'crm-follow-ups', 'crm-history', 'crm-surveys', 'crm-tenders', 'crm-agreements', 'crm-email', 'crm-handovers', 'crm-reports', 'crm-settings'],
    procedure: [
      {
        title: 'Record the contact on the same day',
        items: [
          { text: 'CRM → Add from a note: paste the message or your call notes, check what the system read, then save.', example: 'A pasted note creates the client, the person, the deal and the next step together.' },
          { text: 'If the system says the client already exists, use that client. Do not create a second record.' },
          { text: 'Every open deal has an owner, a next step and a date.' },
        ],
      },
      {
        title: 'Work the pipeline',
        items: [
          { text: 'CRM → Pipeline: move the card when the client has really moved, not when you hope they will.' },
          { text: 'Add the guard posts on the deal. The price comes from the Service Roles catalog.' },
          { text: 'Check "Can we staff it?" before you promise a start date.' },
        ],
      },
      {
        title: 'Decide on agent suggestions every day',
        items: [
          { text: 'CRM → Dashboard: read the reason, then approve or choose Not now. Both are recorded with your name.' },
          { text: 'Read and correct every draft before you send it from your own email or phone, then press "I sent it".' },
        ],
      },
      {
        title: 'Survey, quote and bid',
        items: [
          { text: 'CRM → Site surveys: plan the visit, write the report and use its posts in the deal after approval.' },
          { text: 'Make the proforma from the deal, then check and issue it (SOP-PRF-001). The deal takes the price that was issued.' },
          { text: 'CRM → Tenders: enter the exact deadline, collect every document and get the bid approved before it is sent.', example: 'The system never sends a bid. A person does, and then records it.' },
        ],
      },
      {
        title: 'Close the deal',
        items: [
          { text: 'Mark the deal Won only after the client has accepted the proforma or the tender was won. An exception needs a manager and a written reason.' },
          { text: 'For a lost deal, choose the true reason.' },
          { text: 'CRM → Agreements: prepare the agreement from the deal, get it approved, then record the signature with its date and file.' },
        ],
      },
      {
        title: 'Hand over to Operations',
        items: [
          { text: 'Sales: check the places, posts, start date and promises, then send the handover.' },
          { text: 'Operations → From Sales: connect each place to an existing site or create a new one, then accept. Send it back when something is missing.', example: 'No guard is assigned and no payroll is changed by a handover.' },
          { text: 'Operations finishes the handover when the site is running.' },
        ],
      },
      {
        title: 'Look after the client and renew in time',
        items: [
          { text: 'Record every complaint with the person who solves it and a date.' },
          { text: 'CRM → Agreements → Ending soon: start the renewal while there is still time to solve problems first. A renewal keeps the same sites.' },
        ],
      },
    ],
    actions: [
      { label: 'Approve / Not now', does: 'Runs or declines one agent suggestion and records who decided.', requiresPermission: 'crm.write' },
      { label: 'Merge', does: 'Moves people, deals and history into one client and archives the duplicate.', impact: 'locking', requiresPermission: 'crm.archive' },
      { label: 'Hand over to Operations', does: 'Sends the package to Operations, who accept it or send it back.', impact: 'locking', requiresPermission: 'crm.handoff' },
      { label: 'Accept (Operations)', does: 'Connects or creates the sites. After this the deal cannot be reopened.', impact: 'locking', requiresPermission: 'crm.handover' },
      { label: 'Approve and send (campaign)', does: 'Sends an email to every person in the group. It can be paused, but what was sent cannot be taken back.', impact: 'irreversible', requiresPermission: 'crm.campaign.approve' },
      { label: 'Automatic (agent setting)', does: 'Lets an agent do small, low-risk work alone. Merging and proformas always need a person.', requiresPermission: 'crm.settings' },
    ],
    problems: {
      title: 'Common mistakes',
      items: [
        { text: 'Leaving a deal without a next step: it goes quiet and the win chance falls.' },
        { text: 'Pressing "I sent it" without sending: the history and the forecast become wrong.' },
        { text: 'Turning on AI writing without agreement: note text then leaves the server for the AI provider.' },
      ],
    },
    escalation: STANDARD_ESCALATION,
    revisions: [
      { version: '1.0', date: ISSUE_DATE, note: 'Initial issue, authored from the Sales & CRM screens.' },
      { version: '2.0', date: '2026-12-29', note: 'Site surveys, tenders, email, agreements, renewals and the two-step handover were added.' },
    ],
  },

  // ── Fleet (authored) ──────────────────────────────────────────────────────
  {
    id: 'fleet',
    code: 'SOP-FLT-001',
    title: 'Fleet: Vehicles, Drivers, Assignments and Maintenance',
    moduleId: 'ops',
    version: '1.0',
    effectiveDate: ISSUE_DATE,
    reviewDate: NEXT_REVIEW,
    ownerRole: 'Operations Manager',
    roles: ADMIN_ROLES,
    purpose:
      'Keeps the vehicle fleet operational and compliant: register vehicles, link drivers, assign vehicles, schedule and complete maintenance, and keep statutory documents current.',
    scope: [
      'Vehicle register and status (ACTIVE / INACTIVE).',
      'Driver registration from active employees.',
      'Current vehicle assignments.',
      'Scheduled and completed maintenance.',
      'Vehicle documents and expiry checks.',
    ],
    definitions: [
      { term: 'Assignment', meaning: 'The link between one vehicle and one driver for a period. A vehicle has at most one current assignment.' },
      { term: 'Maintenance SCHEDULED / COMPLETED', meaning: 'Planned work vs work finished. Completed entries stay as service history.' },
      { term: 'Document expiry', meaning: 'Insurance, roadworthiness and licence dates that must be valid before a vehicle is dispatched.' },
    ],
    guideIds: [],
    procedure: [
      {
        title: 'Register the vehicle',
        items: [
          { text: 'Fleet → Vehicles → Add vehicle: plate number, make, model, year and type. The record is created ACTIVE and becomes selectable for assignment.' },
          { text: 'Set a vehicle INACTIVE when it is sold, written off or permanently out of service — it stays visible for history but cannot be assigned.' },
        ],
      },
      {
        title: 'Register drivers',
        items: [
          { text: 'Fleet → Drivers → Register driver: link an active employee and record the driving licence details.' },
          { text: 'A driver without an active employee record cannot be registered — complete HR onboarding first (SOP-HR-001).' },
        ],
      },
      {
        title: 'Assign a vehicle',
        items: [
          { text: 'Fleet → Assignments → Assign vehicle: choose the ACTIVE vehicle, the driver and the start date.' },
          { text: 'End the previous assignment before re-assigning the same vehicle; the active list must show one driver per vehicle.' },
        ],
      },
      {
        title: 'Schedule and complete maintenance',
        items: [
          { text: 'Fleet → Maintenance → Schedule maintenance: pick the vehicle, maintenance type and planned date. The entry starts SCHEDULED.' },
          { text: 'When the work is done, mark it Complete; the entry stays in the history with its type and date.' },
          { text: 'A vehicle that fails a safety check must not be assigned or dispatched until the maintenance is completed.' },
        ],
      },
      {
        title: 'Keep documents valid',
        items: [
          { text: 'Add each statutory document to its vehicle with its expiry date.' },
          { text: 'Run Check document expiry before dispatching and at the start of each month; renew before the expiry date, not after.' },
        ],
      },
    ],
    actions: [
      { label: 'Add vehicle', does: 'Creates a fleet vehicle record.', requiresPermission: 'fleet.manage' },
      { label: 'Register driver', does: 'Links an active employee as a driver.' },
      { label: 'Assign vehicle / End assignment', does: 'Starts or ends a vehicle–driver assignment.', impact: 'locking' },
      { label: 'Schedule maintenance / Complete', does: 'Plans maintenance work and records its completion.' },
      { label: 'Add document / Check document expiry', does: 'Stores statutory documents and lists those expiring soon.' },
    ],
    problems: {
      title: 'Common mistakes',
      items: [
        { text: 'Assigning a vehicle that already has a current assignment — end the old one first.' },
        { text: 'Dispatching a vehicle whose insurance or roadworthiness has expired.' },
        { text: 'Completing maintenance without a type or date — the service history then cannot prove what was done.' },
      ],
    },
    escalation: STANDARD_ESCALATION,
    revisions: [
      { version: '1.0', date: ISSUE_DATE, note: 'Initial issue — authored from the Fleet module screens (no page guide yet).' },
    ],
  },

  // ── Guard Portal ──────────────────────────────────────────────────────────
  {
    id: 'guard-portal',
    code: 'SOP-GRD-001',
    title: 'Guard Portal: Clocking In, Shifts and Sites',
    moduleId: 'guard',
    version: '1.0',
    effectiveDate: ISSUE_DATE,
    reviewDate: NEXT_REVIEW,
    ownerRole: 'Operations Manager',
    roles: [UserRole.GUARD, UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.OPERATIONS, UserRole.CEO],
    purpose:
      'What a guard does on a phone at the start and end of a shift: scan the site QR code to clock in and out, check recorded shifts and sites, and know who corrects a mistake.',
    scope: [
      'Clocking in and out with the site QR code.',
      'Reviewing recorded shifts and site assignments.',
      'Knowing the limits: guards cannot edit their own records.',
    ],
    definitions: [
      { term: 'Clock-in / clock-out', meaning: 'The pair of scans that defines one worked shift and its hours.' },
      { term: 'Open shift', meaning: 'A shift that has started and not yet ended. Only one open shift per day at a time.' },
      { term: 'Site code', meaning: 'The code embedded in the posted QR sheet; it must match the assigned site exactly.' },
    ],
    guideIds: ['guard-dashboard', 'guard-scan', 'guard-shifts', 'guard-my-sites', 'guard-my-profile'],
    escalation: [
      'A missing or wrong recorded shift is corrected by the operations supervisor in Operations → Attendance; guards cannot edit records.',
      'If the QR will not scan, type the site code manually — and ask the supervisor to reprint the sheet if the code itself has changed.',
      'SOS: use the SOS button in the guard portal for safety emergencies; it alerts operations immediately and is not a substitute for a phone call to emergency services.',
    ],
    revisions: [
      { version: '1.0', date: ISSUE_DATE, note: 'Initial issue — generated from the Guard Portal page guides.' },
    ],
  },
];

export function getSopDoc(id?: string): SopDoc | undefined {
  if (!id) return undefined;
  return SOP_DOCS.find((d) => d.id === id || d.code === id);
}

export function sopModuleLabel(moduleId: string): string {
  return SOP_MODULE_LABELS[moduleId] || moduleId;
}

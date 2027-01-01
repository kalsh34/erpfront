import { UserRole } from '../types';
import { PageGuide, Tour, HelpArticle, RouteGuide } from './types';

/** Route → guide mapping. Patterns are tested against location.pathname. */
const ROUTE_PATTERNS: { pattern: RegExp; guideId: string }[] = [
  { pattern: /^\/login$/, guideId: 'login' },
  { pattern: /^\/$/, guideId: 'dashboard' },
  { pattern: /^\/employees\/new$/, guideId: 'employee-form' },
  { pattern: /^\/employees\/import$/, guideId: 'staff-import' },
  { pattern: /^\/employees\/[^/]+\/edit$/, guideId: 'employee-form' },
  { pattern: /^\/employees\/[^/]+\/guarantor$/, guideId: 'guarantor' },
  { pattern: /^\/employees$/, guideId: 'employees' },
  { pattern: /^\/contracts\//, guideId: 'contract' },
  { pattern: /^\/companies$/, guideId: 'companies' },
  { pattern: /^\/sites\/qr-codes$/, guideId: 'site-qr-codes' },
  { pattern: /^\/sites\/[^/]+$/, guideId: 'site-detail' },
  { pattern: /^\/sites$/, guideId: 'sites' },
  { pattern: /^\/guards\/bank-accounts$/, guideId: 'guard-bank-accounts' },
  { pattern: /^\/guards$/, guideId: 'guards' },
  { pattern: /^\/rotations\/new$/, guideId: 'rotation-wizard' },
  { pattern: /^\/rotations\/[^/]+$/, guideId: 'rotation-detail' },
  { pattern: /^\/rotations$/, guideId: 'rotations' },
  { pattern: /^\/staff-attendance$/, guideId: 'staff-attendance' },
  { pattern: /^\/attendance$/, guideId: 'guard-attendance' },
  { pattern: /^\/departments$/, guideId: 'departments' },
  { pattern: /^\/staff-payroll$/, guideId: 'staff-payroll' },
  { pattern: /^\/guard-payroll$/, guideId: 'guard-payroll' },
  { pattern: /^\/profile$/, guideId: 'profile' },
  { pattern: /^\/settings$/, guideId: 'settings' },
  { pattern: /^\/reports$/, guideId: 'reports' },
  { pattern: /^\/assistant$/, guideId: 'assistant' },
  { pattern: /^\/guard$/, guideId: 'guard-dashboard' },
  { pattern: /^\/guard\/scan$/, guideId: 'guard-scan' },
  { pattern: /^\/guard\/shifts$/, guideId: 'guard-shifts' },
  { pattern: /^\/my-sites$/, guideId: 'guard-my-sites' },
  { pattern: /^\/my-profile$/, guideId: 'guard-my-profile' },
  { pattern: /^\/crm\/today$/, guideId: 'crm-dashboard' },
  { pattern: /^\/crm\/(care|clients(\/[^/]+)?)$/, guideId: 'crm-clients' },
  { pattern: /^\/crm\/pipeline$/, guideId: 'crm-pipeline' },
  { pattern: /^\/crm\/deals\/[^/]+$/, guideId: 'crm-deal' },
  { pattern: /^\/crm\/activities$/, guideId: 'crm-follow-ups' },
  { pattern: /^\/crm\/history$/, guideId: 'crm-history' },
  { pattern: /^\/crm\/surveys(\/[^/]+)?$/, guideId: 'crm-surveys' },
  { pattern: /^\/crm\/tenders(\/[^/]+)?$/, guideId: 'crm-tenders' },
  { pattern: /^\/crm\/contracts(\/[^/]+)?$/, guideId: 'crm-agreements' },
  { pattern: /^\/crm\/email(\/.*)?$/, guideId: 'crm-email' },
  { pattern: /^\/crm\/handovers(\/[^/]+)?$/, guideId: 'crm-handovers' },
  { pattern: /^\/crm\/reports(\/[^/]+)?$/, guideId: 'crm-reports' },
  { pattern: /^\/crm\/settings$/, guideId: 'crm-settings' },
  { pattern: /^\/marketing\/proformas(\/.*)?$/, guideId: 'proformas' },
];

const ADMIN_ROLES: UserRole[] = [
  UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.CEO,
];
const PAYROLL_ROLES: UserRole[] = [
  UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.FINANCE_OFFICER, UserRole.HEAD, UserRole.CEO,
];
const COMPANY_ROLES: UserRole[] = [
  UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.FINANCE_OFFICER, UserRole.OPERATIONS, UserRole.CEO,
];
const OPS_ROLES: UserRole[] = [
  UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.OPERATIONS, UserRole.CEO,
];
const ALL_ADMIN_ROLES: UserRole[] = [
  UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.FINANCE_OFFICER, UserRole.OPERATIONS, UserRole.HEAD, UserRole.CEO,
];

// ─────────────────────────────────────────────────────────────────────────────
// PAGE GUIDES — one per implemented route/page. Keep in sync with routes in
// App.tsx (each guide's roles mirror that route's ProtectedRoute).
// ─────────────────────────────────────────────────────────────────────────────
const GUIDES: PageGuide[] = [
  {
    id: 'assistant',
    module: 'AI Assistant',
    title: 'Ask Vital',
    purpose:
      'Ask a question in plain language and get an answer computed from the live ERP database. It works on its own, with no AI key. It is read-only: it can look up records but never create, edit or delete anything.',
    prerequisites: [
      'Your user holds the AI Assistant module (granted by an administrator in Settings → Users).',
    ],
    steps: [
      {
        title: 'Ask a question',
        items: [
          {
            text: 'Type the question in English or Amharic and press Enter (Shift+Enter starts a new line).',
          },
          {
            text: 'Name the person, site, client or month you mean. A code such as VSP-G101 always finds the right person.',
            example: '“Total net pay of the November guard payroll run”',
          },
          {
            text: 'Small typing mistakes are understood. If two people share a name, it asks which one you mean.',
          },
        ],
      },
      {
        title: 'Check the evidence',
        items: [
          {
            text: 'Every answer shows the rows it used, and “How I got this” shows exactly what was looked up.',
          },
          {
            text: 'If a number looks wrong, open the module itself and compare — the assistant reads the same data.',
          },
        ],
      },
      {
        title: 'Follow up',
        items: [
          {
            text: 'Use a suggested follow-up, or continue in a few words. It remembers your last question.',
            example: '“Guard payroll in November”, then “and in December?”',
          },
          {
            text: '“New question” clears the chat. Each question is recorded in the audit trail with the collections it read.',
          },
        ],
      },
    ],
    problems: {
      title: 'If it cannot answer',
      items: [
        {
          text: '“I did not understand” means it will not guess. Use simpler words and name one thing: guards, a site, payroll, attendance, a month.',
        },
        {
          text: 'It answers from the records in this system only. It does not give advice, write letters or change data.',
        },
        {
          text: 'A permission message means your user lacks the AI Assistant module.',
        },
        {
          text: '“You cannot see that information” means your role cannot read that module; the assistant follows the same access rules as the rest of the app.',
        },
      ],
    },
    actions: [
      {
        label: 'Ask',
        does: 'Sends the question and shows the answer with the rows behind it.',
      },
      {
        label: 'New question',
        does: 'Starts a fresh conversation. The assistant does not store previous answers.',
      },
    ],
    next: [
      { label: 'Module reports', route: '/reports' },
      { label: 'Guard payroll', route: '/guard-payroll' },
    ],
    roles: ALL_ADMIN_ROLES,
  },
  {
    id: 'login',
    module: 'Authentication',
    title: 'Sign In',
    purpose: 'The single entry point. Your email and password identify you, and your account role then decides everything you can see and do inside Vital-ERP.',
    prerequisites: [
      'A system account created by a Super Admin (Settings → Accounts → New account). Password minimum is enforced by the backend.',
      'Your account must be in the ACTIVE state — suspended accounts are rejected with a message.',
    ],
    steps: [{ title: 'Sign in', items: [
      { text: 'Enter your work email and password.', example: 'Passwords are case-sensitive.' },
      { text: 'Press Sign In. You land on the Dashboard (guards land on their own Guard Dashboard).', example: 'Your session is remembered in this browser until you log out.' },
      { text: 'If sign-in fails, the exact reason is shown — usually a wrong password or a deactivated account.' },
    ]}],
    problems: { title: 'Common mistakes', items: [
      { text: 'Using the wrong email — each staff member has exactly one system account; contact an admin rather than creating another.' },
      { text: 'Expecting a "forgot password" button — password resets are done by a Super Admin in Settings.' },
    ]},
    actions: [
      { label: 'Sign In', does: 'Authenticates you and loads your role, permissions, and dashboard.', impact: 'statutory', disabledWhen: 'Disabled while the request is running ("Signing in...").' },
      { label: 'Show / hide password', does: 'Toggles password visibility so you can check what you typed.' },
    ],
    next: [{ label: 'Dashboard', route: '/', note: 'Your starting hub after sign-in.' }],
    roles: [],
  },
  {
    id: 'dashboard',
    module: 'Overview',
    title: 'Dashboard',
    purpose: 'A role-aware landing page: counters for your domain (total/active/on-leave/new-hire stats for HR, payroll figures for Finance, module cards for navigation).',
    prerequisites: [
      'Nothing — it works immediately and shows only modules your role may access.',
    ],
    steps: [{ title: 'Using the dashboard', items: [
      { text: 'Read the welcome header with the current date and the module cards below.', example: 'Cards labeled SOON under development.' },
      { text: 'Click a module card to open it; the top navigation then switches to that module\u2019s tabs.' },
      { text: 'Use the search box at the top to jump by module name, employee, or site.', example: 'Typing "q" or "?" anywhere (when not typing in a field) opens the page guide.' },
    ]}],
    problems: { title: 'Common mistakes', items: [
      { text: 'Looking for payroll menus under HR — payroll lives in the Payroll module group in the navigation.' },
      { text: 'Expecting a card for a module you cannot access — the dashboard intentionally hides modules outside your role.' },
    ]},
    actions: [
      { label: 'Module cards', does: 'Navigate to each implemented module. Clicking requires that your role has access; cards without a route are placeholders.' },
      { label: 'Profile chip', does: 'Opens your own Profile page (not another user\u2019s).' },
    ],
    next: [
      { label: 'Employees', route: '/employees', note: 'HR starts here.' },
      { label: 'Guard Payroll', route: '/guard-payroll', note: 'Finance starts here.' },
      { label: 'Reports', route: '/reports', note: 'Cross-module data with CSV export.' },
    ],
    roles: ALL_ADMIN_ROLES,
  },
  {
    id: 'employees',
    module: 'HR & People',
    title: 'Employees',
    purpose: 'The workforce directory: browse employees, inspect personal/employment details, change status, register guarantors and contracts from the tabs, and delete records.',
    prerequisites: [
      'An account with an HR-capable role (Super Admin, System Admin, HR Admin, or CEO).',
      'Departments and positions already exist — create them first on Departments & Positions.',
    ],
    steps: [{ title: 'Working with employees', items: [
      { text: 'Search by name or employee code, then filter by role, department, or status.' },
      { text: 'Click a row to open the detail panel on the right with Personal, Employment, Compensation and Guard information tabs.' },
      { text: 'Use the tabs above the table: Directory, Guarantor, Contract, Attendance, Performance.', example: 'New hires start INACTIVE — they become ACTIVE only after an active contract and a verified guarantor are on file.' },
      { text: 'Change status with the status control in the detail panel; a reason (min 3 chars) is recorded with the employee code of the actor for audit.' },
    ]}],
    problems: { title: 'Common mistakes', items: [
      { text: 'Deleting an employee that payroll depends on — deletion is permanent and history is kept only through audit records.' },
      { text: 'Setting salary in the employee form for guards — guards\u2019 pay comes from site compensation, not a salary field.' },
    ]},
    actions: [
      { label: 'New employee', does: 'Opens the 3-step registration wizard (Personal → Employment → Documents).', requiresPermission: 'employee.create' },
      { label: 'Edit', does: 'Reopens the wizard with saved values; changes are saved per tab.' },
      { label: 'Deactivate / Delete', does: 'Removes the employee record after a typed confirmation. This cannot be undone.', impact: 'irreversible', requiresPermission: 'employee.delete' },
      { label: 'Change Status', does: 'Moves the employee between ACTIVE / INACTIVE / ON_LEAVE / TERMINATED with a mandatory reason and audit entry.' },
      { label: 'Export CSV', does: 'Downloads the filtered directory as a CSV file — no server change.' },
      { label: 'Import staff', does: 'Opens the page that adds many office staff from a spreadsheet, with their contracts.', requiresPermission: 'employee.import' },
      { label: 'Import guards', does: 'Adds guards from a guard list, with their site. Never use it for office staff.', requiresPermission: 'employee.import' },
    ],
    next: [
      { label: 'Contract page', route: '/contracts', note: 'Open from the Contract tab for a selected employee.' },
      { label: 'Departments & Positions', route: '/departments' },
    ],
    roles: ADMIN_ROLES,
  },
  {
    id: 'staff-import',
    module: 'HR & People',
    title: 'Import office staff',
    purpose: 'Add many office staff at once from a spreadsheet, each with a contract. Nobody is added until you confirm, and nobody already in the system is changed.',
    prerequisites: [
      'Your account may import from Excel. Salaries, bank accounts and guarantors are only read if your account may enter those by hand.',
      'A sheet with at least a Full name column. “Download an empty list” gives you one with every column and an explanation.',
    ],
    steps: [{ title: 'Adding staff', items: [
      { text: 'Choose the file and the calendar its dates are written in, then check the list.' },
      { text: 'If the page asks for a start date, a bank or the kind of transport money, answer it for the rows that do not say.' },
      { text: 'Look at the start date and the pay of every person. New people are ticked for you.' },
      { text: 'Rows marked “Please check” are not ticked. Read the remark, and tick the row if it is right.' },
      { text: 'Press Add, read the summary and confirm. People without a code get the next free VS- code.' },
    ]}],
    problems: { title: 'Common mistakes', items: [
      { text: 'Uploading a guard list here: everybody in it would become office staff. Use Import guards for guards.' },
      { text: 'Leaving out the basic salary: the person is added without a contract and staff payroll does not pay them.' },
      { text: 'Choosing the wrong calendar: the start dates in the list would be about eight years off.' },
    ]},
    actions: [
      { label: 'Check the list', does: 'Reads the file and shows the result. Saves nothing.' },
      { label: 'Add staff', does: 'Adds the ticked people with their contract, bank account and a guarantor still to be verified. The history records who did it.', impact: 'statutory', requiresPermission: 'employee.import' },
    ],
    next: [
      { label: 'Employees', route: '/employees', note: 'Verify the guarantors so the staff become active.' },
      { label: 'Staff Payroll', route: '/staff-payroll', note: 'Calculate the month again to include them.' },
    ],
    roles: [UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN],
  },
  {
    id: 'employee-form',
    module: 'HR & People',
    title: 'Register / Edit Employee',
    purpose: 'A three-step wizard that creates or updates the core employee record: identity, placement & pay, and documents.',
    prerequisites: [
      'At least First Name, Last Name and Phone — the wizard requires them before the next step.',
      'For guards: a planned assignment later in Operations → Guards.',
    ],
    steps: [{ title: 'Wizard steps', items: [
      { text: 'Personal: identity, gender, date of birth, address, and emergency contact.' },
      { text: 'Employment: category (Guard or Office Staff), department, position, join date, employment type.', example: 'Salary and transport allowance can be left blank — set them from the contract once the contract exists.' },
      { text: 'Documents: attach ID copies or certificates with a title, optionally several files.' },
      { text: 'Press Create/Save. You return to the directory with the employee listed INACTIVE until contract + guarantor are complete.' },
    ]}],
    problems: { title: 'Common mistakes', items: [
      { text: 'Choosing the wrong category — Guard vs Office Staff decides which payroll system the person enters, and it is not meant to flip later.' },
      { text: 'Entering a salary for a guard here — guard pay is derived from the site compensation amount at payroll time.' },
    ]},
    actions: [
      { label: 'Back / Next', does: 'Moves between wizard steps; validation blocks Next until the step is valid.' },
      { label: 'Create / Save', does: 'Persists the employee. Disabled while saving.' },
      { label: 'Add another file', does: 'Adds another document row; only files with a chosen file are uploaded.' },
    ],
    next: [{ label: 'Guarantor page', route: '/employees', note: 'Open the employee \u2192 Guarantor tab next.' }],
    roles: [UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN],
  },
  {
    id: 'guarantor',
    module: 'HR & People',
    title: 'Guarantor Management',
    purpose: 'Records and verifies the guarantor attached to one employee — a prerequisite for activation and a reference point for loans.',
    prerequisites: [
      'The employee record exists (open from the employee\u2019s Guarantor tab).',
      'Client name and ID number for persons, plate/make/year for vehicles, or title number/value for property.',
    ],
    steps: [{ title: 'Registering a guarantor', items: [
      { text: 'Pick the guarantor type: Person, Vehicle Collateral, or Property Collateral — the form adapts.' },
      { text: 'Fill the required fields plus relationship and document description; attach supporting documents.' },
      { text: 'Save, then a verifier (HR/management) uses Verify or Reject on the submitted record.', example: 'Reject requires a reason which is shown on the record.' },
      { text: 'Only a verify-verified guarantor satisfies the activation requirement.' },
    ]}],
    problems: { title: 'Common mistakes', items: [
      { text: 'Saving with missing collateral details for vehicle/property types — Verify checks completeness first.' },
      { text: 'Expecting the employee to activate immediately — activation also needs an active contract.' },
    ]},
    actions: [
      { label: 'Add Guarantor', does: 'Creates a new guarantor record for this employee.', requiresPermission: 'employee.update' },
      { label: 'Edit', does: 'Reopens the form; changes are appended to the record\u2019s history.' },
      { label: 'Verify / Reject', does: 'Confirms or refuses the guarantor; rejected records carry the reason.', impact: 'statutory' },
      { label: 'Delete', does: 'Removes the guarantor record after confirmation. Cannot be undone.', impact: 'irreversible' },
    ],
    next: [{ label: 'Back to employee', route: '/employees', note: 'Continue with the Contract tab.' }],
    roles: [UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.CEO],
  },
  {
    id: 'contract',
    module: 'HR & People',
    title: 'New / Update Contract',
    purpose: 'Creates or updates an employee\u2019s employment contract: dates, position, salary grade, earnings lines and pension participation. The contract feeds Staff Payroll directly.',
    prerequisites: [
      'An employee record (the URL contains the employee id).',
      'Positions and pay grades fromHR\u2019s Departments & Positions page.',
    ],
    steps: [{ title: 'Building the contract', items: [
      { text: 'Contract information: pick the employee (on create), type (Full-Time, Part-Time, Contract, Temporary, Internship), start date and optional end date.' },
      { text: 'Choose a salary grade to pre-fill earnings, or select "No structure — manual entry" and type amounts yourself.' },
      { text: 'Salary lines: Basic Salary, allowances (transport, responsibility, tele, taxable transport, non-taxable allowance).', example: 'Guards receive only a transport allowance — other lines stay zero.' },
      { text: 'Pension: tick "Employee participates in pension scheme". Leaving it unticked is a pension opt-out — no employee (7%) or employer (11%) contributions.' },
      { text: 'Save Contract. Staff Payroll snapshots contract values at each calculation, so later edits never rewrite past payslips.' },
    ]}],
    problems: { title: 'Common mistakes', items: [
      { text: 'Setting an end date before the start date — validation rejects it.' },
      { text: 'Thinking an edit recalculates past payroll — it does not; snapshots stay frozen.' },
    ]},
    actions: [
      { label: 'Save Contract', does: 'Creates or updates the contract and its salary history. The initial salary is recorded as history on create.' },
      { label: 'Back to Employees', does: 'Leaves without saving only if nothing was changed.' },
    ],
    next: [{ label: 'Staff Payroll', route: '/staff-payroll', note: 'Contracts flow into the next staff payroll run.' }],
    roles: [UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.FINANCE_OFFICER, UserRole.CEO],
  },
  {
    id: 'companies',
    module: 'Company',
    title: 'Companies',
    purpose: 'Client companies that own sites: contact and agreement data (TIN, payment price, OT price, agreement dates) with CSV export and deactivation.',
    prerequisites: [
      'Company name and TIN from the client.',
      'Often created together with the first site under the company.',
    ],
    steps: [{ title: 'Managing companies', items: [
      { text: 'Search or paginate the table; use the column picker to hide/show columns.' },
      { text: 'Add Company opens a modal: name, TIN, payment price, default OT price, agreement start / end, contact person.' },
      { text: 'Agreement end must be on or afterstart — the modal validates before saving.' },
      { text: 'Deactivate keeps the company for history but blocks new financial use.' },
    ]}],
    problems: { title: 'Common mistakes', items: [
      { text: 'Entering the payment price per guard vs per site — confirm the client\u2019s agreement wording before saving.' },
      { text: 'Deleting in the head — the action offered is deactivation, which is safer and reversible.' },
    ]},
    actions: [
      { label: 'Add Company', does: 'Creates the client record.', requiresPermission: 'company.create' },
      { label: 'Edit', does: 'Updates company details in a modal.' },
      { label: 'Deactivate', does: 'Marks the company inactive after a typed confirmation; kept for history.', impact: 'irreversible' },
      { label: 'Export CSV', does: 'Downloads the current (filtered) list.' },
    ],
    next: [{ label: 'Sites', route: '/sites', note: 'Sites belong to companies.' }],
    roles: COMPANY_ROLES,
  },
  {
    id: 'sites',
    module: 'Company',
    title: 'Sites',
    purpose: 'Client sites where guard work happens: identity, location, classification, manpower, contact, tax center / pension site, and note history. Sites carry QR codes for attendance.',
    prerequisites: [
      'A company exists to attach the site to (optional but recommended).',
      'Site name, code, and area/zone are the hard-required fields.',
    ],
    steps: [{ title: 'Managing sites', items: [
      { text: 'Search or filter; open a site row to see its full detail page.' },
      { text: 'Add Site opens the creation form with sections: Site Identity, Type & Classification, Location, Manpower, Contact Person.' },
      { text: 'Site code is unique — it is also what guards scan/type on the Scan QR page.', example: 'Codes are case-sensitive as typed.' },
      { text: 'Use Site QR Codes (top of the table) to print QR sheets for the new site.' },
      { text: 'Export CSV downloads the filtered table.' },
    ]}],
    problems: { title: 'Common mistakes', items: [
      { text: 'Reusing a site code — guards would clock into the wrong site; the code is the attendance key.' },
      { text: 'Creating a site without specifying tax center / pension site — these feed payroll statutorily.' },
    ]},
    actions: [
      { label: 'Add Site', does: 'Creates the site record.', requiresPermission: 'site.create' },
      { label: 'Edit', does: 'Modifies site info.', requiresPermission: 'site.update' },
      { label: 'Deactivate', does: 'Deactivates the site after typing its code; guards on it are relieved and it remains for history.', impact: 'irreversible', requiresPermission: 'site.update' },
      { label: 'Site QR Codes', does: 'Navigates to the printable QR sheet for all sites.' },
      { label: 'Export CSV', does: 'Downloads the list; disabled while generating.' },
    ],
    next: [
      { label: 'Site detail', route: '/sites', note: 'Click a row for overview, shifts, guards, notes.' },
      { label: 'Guards', route: '/guards', note: 'Assign guards to the site.' },
    ],
    roles: COMPANY_ROLES,
  },
  {
    id: 'site-detail',
    module: 'Company',
    title: 'Site Detail',
    purpose: 'Everything about one site: overview with statistics and price history, the generated shift schedule, guard coverage, and site notes.',
    prerequisites: [
      'The site exists (open from Sites).',
    ],
    steps: [{ title: 'Touring the tabs', items: [
      { text: 'Overview: site information, active assignments, statistics, price history, and rotations for this site.' },
      { text: 'Shifts: the shift schedule generated by rotations plus currently active assignments.' },
      { text: 'Guards: who is assigned, with a primary-site marker for the payroll contract site.' },
      { text: 'Notes: an audit-style note history; Add Site Note appends a timestamped note.', example: 'Notes are for operational context — they do not change data.' },
    ]}],
    problems: { title: 'Common mistakes', items: [
      { text: 'Editing the site name or code after guards started scanning the old code — attendance history is keyed by the code.' },
    ]},
    actions: [
      { label: 'Save (edit mode)', does: 'Persists changes to the site record.' },
      { label: 'Add Site Note', does: 'Appends a note; disabled until text is entered.' },
      { label: 'Deactivate Site', does: 'Asks you to type the exact site code, then deactivates and relieves guards. For history only afterwards.', impact: 'irreversible' },
    ],
    next: [
      { label: 'Guards', route: '/guards' },
      { label: 'Rotations', route: '/rotations' },
    ],
    roles: COMPANY_ROLES,
  },
  {
    id: 'site-qr-codes',
    module: 'Company',
    title: 'Site QR Codes',
    purpose: 'Generates printable QR sheets for active sites so guards can scan at the gate to clock in and out.',
    prerequisites: [
      'At least one ACTIVE site with a site code.',
      'A camera-capable phone or scanner app on the guard\u2019s side.',
    ],
    steps: [{ title: 'Printing QR codes', items: [
      { text: 'Open the page from Sites (QR Codes button).' },
      { text: 'Print all sheets, or download a single site\u2019s QR code.' },
      { text: 'Post the sheet at the site entrance; guards scan it on the Scan QR page to record attendance.' },
    ]}],
    problems: { title: 'Common mistakes', items: [
      { text: 'Reprinting after a site code change without updating the posted sheet — the old poster stops matching guards.' },
    ]},
    actions: [
      { label: 'Print all', does: 'Opens the print dialog with one card per active site.' },
      { label: 'Download', does: 'Saves the QR image for one site.' },
    ],
    next: [{ label: 'Guard portal · Scan QR', route: '/guard/scan', note: 'What guards see when scanning.' }],
    roles: OPS_ROLES,
  },
  {
    id: 'guards',
    module: 'Operations',
    title: 'Guards',
    purpose: 'The operations hub for guard staff: the roster with employment details and a rate summary, plus site assignments with an audited correction mode.',
    prerequisites: [
      'Guards registered in HR (category GUARD) with an attendable status.',
      'Sites exist to assign them to.',
    ],
    steps: [{ title: 'Assigning and supervising guards', items: [
      { text: 'Filter the roster by assignment (all / assigned / unassigned), site, and status; search by name or code.' },
      { text: 'Select a guard to open the detail panel: profile rate, transport allowance, employment info, site assignments with primary marker.' },
      { text: 'Assign Guard opens a modal to choose the site and effective date; the guard joins as GUARD — supervision is managed per site.' },
      { text: '\u2605 Make primary schedules the date a site becomes the payroll contract site; confirm shows the effective change before applying.' },
      { text: 'Relieve removes a site assignment after confirmation; the guard becomes unassigned.' },
      { text: 'Correct history opens an audited correction: every change records a mandatory reason and the actor.' },
    ]}],
    problems: { title: 'Common mistakes', items: [
      { text: 'Leaving a guard with two primary sites or none — payroll needs exactly one primary site per period.', example: 'Payroll readiness in Guard Payroll reports exactly this problem.' },
      { text: 'Assigning guards retroactively to a date with existing attendance — assignments are date-effective and past attendance stays intact.' },
    ]},
    actions: [
      { label: 'Assign Guard', does: 'Creates a site assignment effective from the chosen date.' },
      { label: '\u2605 Make primary', does: 'Sets a site as the contract site for payroll from the effective date; overlapping assignments are checked.', impact: 'statutory' },
      { label: 'Relieve', does: 'Ends the site assignment after typed confirmation.', impact: 'locking' },
      { label: 'Correct history', does: 'Adjusts past assignments with a mandatory audit reason; used only for real data mistakes.', impact: 'irreversible' },
      { label: 'Export CSV', does: 'Downloads the roster.' },
    ],
    next: [
      { label: 'Attendance', route: '/attendance', note: 'Record daily hours per site.' },
      { label: 'Guard Payroll', route: '/guard-payroll', note: 'Pay once hours and compensation are ready.' },
    ],
    roles: OPS_ROLES,
  },
  {
    id: 'guard-bank-accounts',
    module: 'Operations',
    title: 'Guard bank accounts',
    purpose: 'Add or replace the bank accounts of many guards at once from a spreadsheet. Nothing is saved until you confirm.',
    prerequisites: [
      'Your account may edit staff details and view contracts and salaries.',
      'A sheet with the headings Guard code, Bank and Account number. “Download the guards without an account” gives you one ready to fill in.',
    ],
    steps: [{ title: 'Uploading accounts', items: [
      { text: 'Keep the account column as Text in Excel, so the zeros in front are not lost.' },
      { text: 'Choose the file. If the rows do not name a bank, choose the bank they all belong to.' },
      { text: 'Check the list: every row shows the guard, the account and what it would do. New accounts are ticked for you.' },
      { text: 'Rows marked “Please check” and “Replaces an account” are not ticked. Confirm them with the guard or the bank first, then tick them.' },
      { text: 'Save, read the summary and confirm.' },
    ]}],
    problems: { title: 'Common mistakes', items: [
      { text: 'A length that differs from the other accounts of the same bank usually means a missing or extra digit.' },
      { text: 'The same account for two guards, or an account that already belongs to someone else, cannot be saved.' },
      { text: 'A payroll keeps the account it was calculated with. Only guards who had none get the new account in the bank file.' },
    ]},
    actions: [
      { label: 'Check the list', does: 'Reads the file and shows the result. Saves nothing.' },
      { label: 'Save accounts', does: 'Stores the ticked accounts. The history records who did it, with the last four digits only.', impact: 'statutory' },
    ],
    next: [
      { label: 'Guard Payroll', route: '/guard-payroll', note: 'Download the bank file of an approved payroll.' },
    ],
    roles: [UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN],
  },
  {
    id: 'rotations',
    module: 'Operations',
    title: 'Rotations',
    purpose: 'Constraint-based guard scheduling: build a rotation for one site, let the engine generate a fair shift schedule, then approve and publish it.',
    prerequisites: [
      'A site and a guard pool (assigned guards).',
      'Rest rules awareness: after shifts of up to N hours, guards must rest at least N hours.',
    ],
    steps: [{ title: 'Rotation lifecycle', items: [
      { text: 'Create rotation from the list: name, site, start (and optional end) date.' },
      { text: 'In the wizard choose shift design (standard 12h day/night, single 24h, or custom) and recovery rules, then add guards to the pool.' },
      { text: 'Generate the schedule; the engine flags conflicts and stale schedules regenerate.' },
      { text: 'Approve, then Publish so assignments become the site\u2019s working schedule.', example: 'Rotation statuses move Draft \u2192 Generated \u2192 In review \u2192 Approved \u2192 Published.' },
    ]}],
    problems: { title: 'Common mistakes', items: [
      { text: 'Pool smaller than the required guards per shift — generation stops with a clear shortfall message.' },
      { text: 'Editing a published rotation manually instead of regenerating — published schedules are used for real attendance comparisons.' },
    ]},
    actions: [
      { label: 'New rotation', does: 'Opens the wizard to configure a new schedule.' },
      { label: 'Generate', does: 'Runs the scheduling engine; preview first to inspect without committing.' },
      { label: 'Approve', does: 'Locks the generated schedule for review sign-off.' },
      { label: 'Publish', does: 'Makes the rotation active for the site with a typed confirmation.', impact: 'locking' },
      { label: 'Delete', does: 'Removes a draft rotation permanently.', impact: 'irreversible' },
    ],
    next: [{ label: 'Attendance', route: '/attendance', note: 'Actual hours are compared against the schedule.' }],
    roles: [UserRole.SUPER_ADMIN, UserRole.HR_ADMIN, UserRole.OPERATIONS, UserRole.HEAD, UserRole.CEO],
  },
  {
    id: 'rotation-wizard',
    module: 'Operations',
    title: 'Rotation Wizard',
    purpose: 'Three-step creator for a rotation: basics (site, dates), shift design with recovery rules, and the guard pool. The engine handles fairness after this.',
    prerequisites: [
      'A site and enough assigned guards for the shifts you require.',
    ],
    steps: [{ title: 'Wizard steps', items: [
      { text: 'Step 1 — Basics: unique name, site, start date, optional end date.' },
      { text: 'Step 2 — Shifts & rest: day/night 12h, one 24h shift, or custom shifts (start/end may cross midnight); configure minimum rest per shift length.' },
      { text: 'Step 3 — Guard pool: add guards; requirement is at least the per-shift headcount.' },
      { text: 'Create rotation runs generation and lands you on the rotation detail.' },
    ]}],
    problems: { title: 'Common mistakes', items: [
      { text: 'Entering zero guards required but selecting a pool — validation wants at least one shift with headcount.' },
    ]},
    actions: [
      { label: 'Next / Back', does: 'Moves between steps; each validates its inputs first.' },
      { label: 'Create rotation', does: 'Creates the rotation and immediately generates its first schedule.', impact: 'statutory' },
    ],
    next: [{ label: 'Rotation detail', route: '/rotations', note: 'Review the generated schedule.' }],
    roles: [UserRole.SUPER_ADMIN, UserRole.HR_ADMIN, UserRole.OPERATIONS],
  },
  {
    id: 'rotation-detail',
    module: 'Operations',
    title: 'Rotation Detail',
    purpose: 'Inspect and operate one rotation: the generated schedule per guard/day, conflict list, approve / publish / pause actions, and pool management.',
    prerequisites: [
      'A rotation exists (generated or not).',
    ],
    steps: [{ title: 'Reviewing a schedule', items: [
      { text: 'Check the schedule table and conflict panel — conflicts cite the broken rule (rest, double assignment, staffing).' },
      { text: 'Preview shows a what-if schedule before Generate commits it.' },
      { text: 'Approve when the schedule is acceptable, then Publish with a typed confirmation.' },
      { text: 'Rotate-manually overrides guard assignments when a real-world swap is needed.' },
    ]}],
    problems: { title: 'Common mistakes', items: [
      { text: 'Publishing with unresolved critical conflicts — fix rest/staffing issues first.' },
    ]},
    actions: [
      { label: 'Generate', does: 'Creates or regenerates the schedule from the pool and rules.' },
      { label: 'Approve', does: 'Marks the schedule approved for publishing.' },
      { label: 'Publish', does: 'Activates the published rotation with typed confirmation.', impact: 'locking' },
      { label: 'Pause / Resume', does: 'Stops or continues an active rotation.' },
      { label: 'Delete', does: 'Permanently removes the rotation.', impact: 'irreversible' },
    ],
    next: [{ label: 'Rotations list', route: '/rotations' }],
    roles: [UserRole.SUPER_ADMIN, UserRole.HR_ADMIN, UserRole.OPERATIONS, UserRole.HEAD, UserRole.CEO],
  },
  {
    id: 'staff-attendance',
    module: 'HR & People',
    title: 'Staff Attendance',
    purpose: 'Monthly grid of office-staff daily status (Present, Absent, leaves, Half Day, Holiday, Weekend) plus a payable-days summary that Staff Payroll uses.',
    prerequisites: [
      'Office staff employees exist.',
      'A payroll period for the month — periods are created automatically when attendance is first filed.',
    ],
    steps: [{ title: 'Marking a month', items: [
      { text: 'Navigate months with the arrows; switch between Grid and Summary views.' },
      { text: 'In the grid, select a whole row or a day column and choose the status — the selection applies at once with a confirmation for bulk marks.' },
      { text: 'Quick actions mark everyone as Present or Absent for today only', example: 'ABSENT and UNPAID_LEAVE do not count toward payable days; WEEKEND counts as payable.' },
      { text: 'Open the Periods tab to lock a period before payroll, or unlock it during correction with a reason.' },
      { text: 'Print Report gives a printable month summary.' },
    ]}],
    problems: { title: 'Common mistakes', items: [
      { text: 'Marking statuses after payroll — locked periods are read-only by design; ask Finance to unlock with a reason.' },
      { text: 'Using closed periods — after payroll finalization only a Super Admin reopens them.' },
    ]},
    actions: [
      { label: 'Status cells / bulk mark', does: 'Applies the chosen status per day; requires confirmation for bulk operations.', requiresPermission: 'staff-attendance.manage' },
      { label: 'Mark All Present / Absent Today', does: 'One click for everyone for today\u2019s date only.' },
      { label: 'Lock Period', does: 'Freezes the month for payroll; requires a reason and is shown read-only afterwards.', impact: 'locking' },
      { label: 'Unlock', does: 'Reopens a locked period with a mandatory reason; kept in the audit log.', impact: 'statutory' },
      { label: 'Print Report', does: 'Printable attendance summary; changes nothing.' },
    ],
    next: [{ label: 'Staff Payroll', route: '/staff-payroll', note: 'Payable days feed the staff calculation.' }],
    roles: ADMIN_ROLES,
  },
  {
    id: 'guard-attendance',
    module: 'Operations',
    title: 'Guard Attendance',
    purpose: 'Records how many hours each guard worked per site per day or month, and classifies them as normal, Sunday or OT hours — the input for Guard Payroll.',
    prerequisites: [
      'Guards assigned to the site (Operations → Guards) with an attendable status.',
      'A guard whose site payroll for the month is not submitted yet.',
    ],
    steps: [{ title: 'The three tabs', items: [
      { text: 'Daily Entry: pick a site and date, see the roster, and enter each guard\u2019s hours; today/yesterday shortcuts preselect dates.' },
      { text: 'Monthly Hours: one sheet per guard and month with Normal, Sunday and OT hours. A guard who is not primary at that site enters Sunday/OT hours only — the normal input is locked for that row. Slide saves all sheets at once.' },
      { text: 'Hours on the wrong guard: in Monthly Hours empty all three boxes of that row, press Save monthly hours and confirm. The history keeps what was removed.' },
      { text: 'Monthly Totals: read-only comparison of monthly sheets vs daily records plus payroll readiness and issue counts.' },
    ]}],
    problems: { title: 'Common mistakes', items: [
      { text: 'Entering hours on a future date without the future-entry permission, or negative/over-max values — validation rejections show inline with the reason.' },
      { text: 'Frames double entry — Void an erroneous record (with a reason) instead of re-typing; voided rows remain in the audit history.' },
      { text: 'Entering OT hours as normal hours — OT hours are paid at the site\u2019s OT rate.' },
    ]},
    actions: [
      { label: 'Save attendance', does: 'Saves the visible day\u2019s entries; only rows with changes are sent.', requiresPermission: 'guard-attendance.manage' },
      { label: 'Save monthly hours', does: 'Saves all modified sheets for the period.', requiresPermission: 'guard-attendance.manage' },
      { label: 'Void entry', does: 'Removes the hours from a record (with reason) while keeping the audit trail.', impact: 'irreversible' },
      { label: 'Today / Yesterday', does: 'Jumps the date selector.' },
    ],
    next: [{ label: 'Guard Payroll', route: '/guard-payroll', note: 'Runs use the saved monthly hours.' }],
    roles: [UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.OPERATIONS, UserRole.FINANCE_OFFICER, UserRole.CEO],
  },
  {
    id: 'departments',
    module: 'HR & People',
    title: 'Departments & Positions',
    purpose: 'Maintains the org structure: departments, their positions, and pay grades used as the salary-structure picker on contracts.',
    prerequisites: [
      'HR-level account (Super Admin, System Admin, HR Admin, CEO). Other roles see a read-only note.',
    ],
    steps: [{ title: 'Building the structure', items: [
      { text: 'Add a department first, then add positions inside it (e.g. CFO under Finance).' },
      { text: 'Pay grades are global (e.g. "G1 - Junior"): name, min and max salary, optional description.', example: 'Deleting a grade keeps its name on existing contracts but removes it from future pickers.' },
      { text: 'Contract pages read this data live — check spelling before saving.' },
    ]}],
    problems: { title: 'Common mistakes', items: [
      { text: 'Deleting a department with positions — positions survive but become unassigned.' },
      { text: 'Typing max salary below min — validation blocks saving the grade.' },
    ]},
    actions: [
      { label: 'Add department / position', does: 'Creates entries used by employee and contract forms.', requiresPermission: 'organization.manage' },
      { label: 'Add Grade', does: 'Creates a pay grade with a salary range.', requiresPermission: 'organization.manage' },
      { label: 'Delete (department/position/grade)', does: 'Removes after typed confirmation, as described above.', impact: 'irreversible' },
    ],
    next: [{ label: 'Contracts', route: '/contracts', note: 'Grades appear as salary structures.' }],
    roles: ADMIN_ROLES,
  },
  {
    id: 'staff-payroll',
    module: 'Payroll',
    title: 'Staff Payroll',
    purpose: 'Contract-driven office payroll: one frozen company formula per employee (basic + allowances, 7/11 pension, progressive tax), one run per month, with a full review lifecycle, per-run detail and formal payslips.',
    prerequisites: [
      'Active contracts with earnings lines for all staff.',
      'Attendance period filed and locked for the month.',
      'Income tax table and pension rule configured in the Tax & pension tab, effective for the month.',
    ],
    steps: [{ title: 'A payroll month', items: [
      { text: 'Runs tab: pick month/year and press Calculate payroll — the run computes every staff member from their contract snapshot.' },
      { text: 'Fix problem entries listed on the run (everything is a link into the right tab: overtime, deductions, config).' },
      { text: 'Enter per-employee extras in Overtime & bonus (taxable) — remember that Bonus is outside the formula: untaxed, non-pensionable, added after net pay.' },
      { text: 'Deductions tab: create loan or penalty deductions with type, amount, and optional monthly installment; attendance-based suggestions appear in the run where absence was flagged.' },
      { text: 'Lifecycle: Submit \u2192 Check \u2192 Approve \u2192 Mark as paid; Return for correction reopens a run for recalculation. Each action shows a confirmation and records who did it and when.' },
      { text: 'Open a record\u2019s breakdown modal for the full formula trace, or the formal Payslip view for printing.' },
    ]}],
    problems: { title: 'Common mistakes', items: [
      { text: 'Entering a bonus as overtime — overtime is taxed and pensionable, a bonus is neither.' },
      { text: 'Expecting recalculations to change an approved run — only DRAFT runs recalculate; approved/paid runs keep their snapshot.' },
      { text: 'Paying without checking the run list first — payment reference numbers and bank exports live under the run actions.' },
      { text: 'You prepared this run, so Approve is refused: another account with that right must do it. This is the two-person rule (Settings → Who can do what).' },
    ]},
    actions: [
      { label: 'Calculate payroll', does: 'Creates the month\u2019s run and computes all staff from contract snapshots + tax/pension config.', requiresPermission: 'office-payroll.calculate' },
      { label: 'Submit', does: 'Locks the run for review; inputs become read-only until returned.', impact: 'locking' },
      { label: 'Check', does: 'Records the checker and prepares state for approval.', impact: 'statutory' },
      { label: 'Approve', does: 'Finalizes amounts and settles active loan/advance installments.', impact: 'statutory' },
      { label: 'Mark as paid', does: 'Records the payment reference; not a bank transfer on its own.', requiresPermission: 'office-payroll.pay' },
      { label: 'Return for correction', does: 'Reopens a submitted-or-later run to DRAFT with a mandatory reason; audit trail kept.', impact: 'statutory', requiresPermission: 'office-payroll.return' },
      { label: 'Recalculate', does: 'Recomputes a DRAFT run from current inputs; later stages do not recalculate.' },
      { label: 'Export bank / tax / pension / register', does: 'CSVs for the bank transfer file and statutory reports; register is the per-employee summary.' },
      { label: 'Overtime & bonus', does: 'Saves per-month employee entries that merge into the next calculation.' },
    ],
    next: [
      { label: 'Guard Payroll', route: '/guard-payroll', note: 'The guards\u2019 parallel payroll system.' },
      { label: 'Reports', route: '/reports' },
    ],
    roles: PAYROLL_ROLES,
  },
  {
    id: 'guard-payroll',
    module: 'Payroll',
    title: 'Guard Payroll',
    purpose: 'The guards\u2019 paysystem: monthly attendance hours per site are converted into pay using each site\u2019s compensation amount, with a strict readiness gate, site-by-site breakdown, and a review lifecycle ending in payment.',
    prerequisites: [
      'Every guard has: an ACTIVE contract, exactly one primary site, a compensation amount for each site worked, and monthly hours recorded.',
      'Tax/pension configuration effective for the month (Settings tab).',
      'Hours entered before Submit; submitting a site locks that month\u2019s hours for the guards it pays, other sites stay open.',
    ],
    steps: [{ title: 'A payroll month', items: [
      { text: 'Setup & readiness: the page lists exactly what is missing and links to the fix (assignments, attendance, compensation, settings).' },
      { text: 'Calculate payroll becomes enabled once readiness is green; the run computes primary-site pay (OT rate = compensation \u00F7 240, structural Sunday allocation, 20% transport, basic hourly = remainder \u00F7 208) plus per-additional-site earnings at that site\u2019s OT rate. A site and post can instead be priced by entered rates (normal hour rate, OT rate, transport amount), used exactly as typed.' },
      { text: 'Pension applies to primary pay only; income tax applies across sites; transport is not taxable.' },
      { text: 'Review the results table, open View breakdown for a transparent per-site calculation, then Submit \u2192 Check \u2192 Approve \u2192 Mark as paid.', example: 'Return for correction reopens the run with a mandatory reason; recalculation only exists before submission.' },
      { text: 'Site Compensation tab: record each site\u2019s agreed amount with an effective date — old rows retire automatically, history is immutable.' },
      { text: 'Deductions tab: loans and penalties with monthly installments, settled at approval.' },
      { text: 'Settings tab: transport %, OT divisor, Sunday structural hours, basic hourly divisor, tax tables and pension rules.' },
    ]}],
    problems: { title: 'Common mistakes', items: [
      { text: 'Recalculating expectations after Submit — the run is locked; use Return for correction, then Recalculate.' },
      { text: 'Changing site compensation before a historic payroll question — history reads the row that was effective that month, not the current one.' },
      { text: 'Paying before the run is APPROVED — Mark as paid appears only then.' },
      { text: 'You prepared this run, so Approve is refused: another account with that right must do it. This is the two-person rule (Settings → Who can do what).' },
    ]},
    actions: [
      { label: 'Calculate payroll', does: 'Creates the run for the selected month; blocked until every readiness item is resolved and the period is not locked.', requiresPermission: 'guard-payroll.calculate', impact: 'statutory' },
      { label: 'Refresh readiness', does: 'Re-checks the requirements list.' },
      { label: 'Submit', does: 'Moves the selected site\u2019s payroll into review and locks that month\u2019s hours for the guards it pays. Other sites stay open.', impact: 'locking' },
      { label: 'Check', does: 'Confirms guard results and statutory deductions were checked.', impact: 'statutory' },
      { label: 'Approve', does: 'Finalizes amounts and settles loan installments.', impact: 'statutory' },
      { label: 'Mark as paid', does: 'Records payment reference per guard; does not execute a bank transfer itself.', requiresPermission: 'guard-payroll.pay', impact: 'irreversible' },
      { label: 'Return for correction', does: 'Reopens the run for editing with a mandatory written reason.', requiresPermission: 'guard-payroll.return', impact: 'statutory' },
      { label: 'Recalculate', does: 'Replaces the editable calculation with current attendance, rates and deductions.' },
      { label: 'View breakdown', does: 'Opens the per-guard, per-site calculation trace; read-only once submitted.' },
      { label: 'Save compensation', does: 'Records a site\u2019s compensation effective from a date.', requiresPermission: 'guard-payroll.site-rates', impact: 'statutory' },
      { label: 'Exports (bank/tax/pension/register)', does: 'CSVs for statutory filings and banks; enabled for APPROVED/PAID runs.' },
    ],
    next: [
      { label: 'Staff Payroll', route: '/staff-payroll' },
      { label: 'Attendance', route: '/attendance', note: 'Where the hours come from.' },
    ],
    roles: PAYROLL_ROLES,
  },
  {
    id: 'profile',
    module: 'Administration',
    title: 'My Profile',
    purpose: 'Your own account: contact details, avatar, and password change. Changes affect only your account.',
    prerequisites: [
      'Signed in — every role has this page.',
    ],
    steps: [{ title: 'Self-service', items: [
      { text: 'Update contact information and press Save Changes; a success toast confirms.' },
      { text: 'Change photo accepts image files only.' },
      { text: 'Change password needs your current password; the new password must be at least 6 characters and match its confirmation.' },
    ]}],
    problems: { title: 'Common mistakes', items: [
      { text: 'Expecting role or access changes here — an administrator does that in Settings → Accounts.' },
    ]},
    actions: [
      { label: 'Save Changes', does: 'Persists profile edits.' },
      { label: 'Update Password', does: 'Changes your password after verifying the current one; you keep your session.' },
    ],
    next: [{ label: 'Dashboard', route: '/' }],
    roles: ALL_ADMIN_ROLES,
  },
  {
    id: 'settings',
    module: 'Administration',
    title: 'Accounts & Access',
    purpose: 'Decide what every account may do: first give it a module, then tick each action inside it. What is not ticked is hidden on screen and refused by the server.',
    prerequisites: [
      'An account with the right to manage accounts. Only a Super Admin can change another Super Admin or switch the two-person rule.',
    ],
    steps: [{ title: 'Set up an account', items: [
      { text: 'Accounts → New account. Enter the name, email and a first password, and choose the role. The role limits what can be ticked; it opens nothing by itself.' },
      { text: 'Switch on each module the account needs. Until then its actions cannot be ticked.' },
      { text: 'Tick the actions one by one: view, prepare, approve, delete, set up. Or start from a ready-made set, the usual access of the role, or a copy of another account, and then adjust it.', example: 'Payroll officer: calculate and submit staff payroll. Approve stays with another account.' },
      { text: 'For a person who only looks: choose Read only. It gives viewing, plus Reports and Ask Vital if you leave those modules on, and nothing that changes data.' },
      { text: 'Save. The account follows the new access within two minutes, or at once when the person returns to the page.' },
    ]}, { title: 'Check who can do what', items: [
      { text: 'Who can do what: see who prepares and who approves each kind of work, and who holds any single action.' },
      { text: 'Two-person rule: when it is on, whoever prepared or submitted a payroll, order, quotation request, fuel entry or schedule cannot approve the same one.' },
      { text: 'History on an account shows who changed its access, when, and what was added or removed.' },
    ]}],
    problems: { title: 'Common mistakes', items: [
      { text: 'Giving one account both the preparing and the approving action. The page warns you, and the two-person rule still stops that person approving their own work.' },
      { text: 'Expecting accounts made before this page to change by themselves. They keep what their role gave them until you open them here and save.' },
      { text: 'Deleting the account of someone who left. Deactivate it instead: the person cannot sign in and the history stays.' },
    ]},
    actions: [
      { label: 'New account', does: 'Creates the sign-in with exactly the access you tick.', requiresPermission: 'user.create' },
      { label: 'Access', does: 'Opens the modules and actions of the account.', requiresPermission: 'user.access' },
      { label: 'Reset password', does: 'Sets a new password and signs the account out everywhere.', requiresPermission: 'user.password' },
      { label: 'Deactivate', does: 'Stops the account signing in. It can be activated again.', requiresPermission: 'user.status' },
    ],
    next: [{ label: 'Reports', route: '/reports' }],
    roles: [UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.FINANCE_OFFICER, UserRole.CEO],
  },
  {
    id: 'reports',
    module: 'Reports',
    title: 'Reports',
    purpose: 'One filterable report for each module with CSV export and printing — no data editing here.',
    prerequisites: [
      'Data in the source module (employees, sites, attendance, payroll runs).',
    ],
    steps: [{ title: 'Reading reports', items: [
      { text: 'Pick the report tab for your module; tabs you cannot access are not shown.' },
      { text: 'Filter by period and status, then export CSV or print.' },
      { text: 'Numbers reconcile with the module pages — payroll runs export from their own run actions too.' },
    ]}],
    problems: { title: 'Common mistakes', items: [
      { text: 'Treating report rows as editable — corrections happen in the owning module.' },
    ]},
    actions: [
      { label: 'Export CSV', does: 'Downloads the filtered report.' },
      { label: 'Print', does: 'Printable version of the report.' },
    ],
    next: [{ label: 'Dashboard', route: '/' }],
    roles: ALL_ADMIN_ROLES,
  },
  {
    id: 'guard-dashboard',
    module: 'Guard Portal',
    title: 'Guard Dashboard',
    purpose: 'The guard\u2019s own space: current shift status, quick Scan QR action, recorded hours today and this month, and recent shifts.',
    prerequisites: [
      'A GUARD-role account linked to an employee record with sites.',
    ],
    steps: [{ title: 'Daily use', items: [
      { text: 'Check the open shift card — it shows the site and running elapsed time when you are on shift.' },
      { text: 'Use Start scan to record arrival; the portal guides clock-in then clock-out with the same scanned QR.' },
      { text: 'Monthly hours and recent entries update from your recorded shifts.' },
    ]}],
    problems: { title: 'Common mistakes', items: [
      { text: 'Scanning a different site\u2019s QR while on shift — the portal blocks a second open shift per day with a clear message.' },
    ]},
    actions: [
      { label: 'Scan QR', does: 'Opens the scanner to clock in or out at your site.' },
    ],
    next: [{ label: 'My Shifts', route: '/guard/shifts' }],
    roles: [UserRole.GUARD],
  },
  {
    id: 'guard-scan',
    module: 'Guard Portal',
    title: 'Scan QR',
    purpose: 'Records attendance by scanning (or typing) the site code at the gate — the source of clock-in/out pairs used for daily hours.',
    prerequisites: [
      'Camera permission (or use the manual code entry below the scanner).',
      'The site\u2019s posted QR sheet.',
    ],
    steps: [{ title: 'Clocking in / out', items: [
      { text: 'Press Start camera or enter the site code manually and press Go.' },
      { text: 'A clock-in starts your shift; scanning the same site later ends it.', example: 'The message "You are already on shift at X" means one open shift per day at a time.' },
      { text: 'Results show the site found and confirm the recorded time.' },
    ]}],
    problems: { title: 'Common mistakes', items: [
      { text: 'Typing a code with wrong case or spacing — codes must match the site exactly.' },
      { text: 'Scanning before being assigned — attendance requires an effective site assignment.' },
    ]},
    actions: [
      { label: 'Start camera', does: 'Starts the QR scanner; retry with manual code entry if the camera is unavailable.' },
      { label: 'Clock out', does: 'Ends the current open shift.', impact: 'statutory' },
    ],
    next: [{ label: 'My Shifts', route: '/guard/shifts', note: 'Verify your recorded pairs.' }],
    roles: [UserRole.GUARD],
  },
  {
    id: 'guard-shifts',
    module: 'Guard Portal',
    title: 'My Shifts',
    purpose: 'Your clock-in / clock-out history with the hours per shift.',
    prerequisites: ['Recorded attendance through Scan QR.'],
    steps: [{ title: 'Reading your history', items: [
      { text: 'Browse recorded shifts per site and date; totals appear per entry.' },
      { text: 'Discrepancies are corrected by supervisors in Operations — guards cannot edit records.' },
    ]}],
    problems: null,
    actions: [],
    next: [{ label: 'Scan QR', route: '/guard/scan' }],
    roles: [UserRole.GUARD],
  },
  {
    id: 'guard-my-sites',
    module: 'Guard Portal',
    title: 'My Sites',
    purpose: 'Your active and past site assignments with which one is primary.',
    prerequisites: ['Assignments made by your Operations team.'],
    steps: [{ title: 'Reading assignments', items: [{ text: 'Active assignments show the site and effective dates; past assignments stay below.' }] }],
    problems: null,
    actions: [],
    next: [{ label: 'Guard Dashboard', route: '/guard' }],
    roles: [UserRole.GUARD],
  },
  {
    id: 'guard-my-profile',
    module: 'Guard Portal',
    title: 'My Profile (guard)',
    purpose: 'Read-only lifecycle view of your employee record: personal and employment details, documents, site, and app access.',
    prerequisites: ['A linked employee record.'],
    steps: [{ title: 'Viewing your record', items: [{ text: 'Tabs show personal, employment, documents, site and access info. Corrections are requested through HR.' }] }],
    problems: null,
    actions: [],
    next: [{ label: 'My Profile (account settings)', route: '/profile', note: 'The editable account settings.' }],
    roles: [UserRole.GUARD],
  },

  // ── Sales & CRM ───────────────────────────────────────────────────────────
  {
    id: 'crm-dashboard',
    module: 'Sales & CRM',
    title: 'CRM dashboard',
    purpose: 'Shows where sales stand today and what waits for somebody.',
    prerequisites: [],
    steps: [
      { title: 'Read the numbers', items: [
        { text: 'Open deals are an estimate: nobody has agreed yet. Signed agreements are what clients signed. Money that was really received is not kept in this system.' },
        { text: 'The period at the top counts for results: won, lost and new deals. What is open is always shown as it is now.' },
        { text: 'Choose a salesperson, business unit, source, organization or stage to narrow every number on the page.' },
      ] },
      { title: 'Act on it', items: [
        { text: 'Click any number to open the records behind it.' },
        { text: 'Read the reason under a suggestion, then approve it or choose Not now. Nothing is sent to a client by itself.' },
      ] },
    ],
    problems: { title: 'Common mistakes', items: [
      { text: 'Adding the estimate to the signed agreements: a deal that is signed is no longer an estimate.' },
    ] },
    actions: [
      { label: 'Check now', does: 'Lets the agents look for work now instead of at their next time.', requiresPermission: 'crm.agent' },
      { label: 'Add from a note', does: 'Reads a pasted message and proposes the client, person, deal and next step. You check it before it is saved.', requiresPermission: 'crm.write' },
      { label: 'New deal', does: 'Opens the form for a new deal.', requiresPermission: 'crm.deal' },
    ],
    next: [{ label: 'Pipeline', route: '/crm/pipeline' }, { label: 'Follow-ups', route: '/crm/activities' }],
    roles: [],
  },
  {
    id: 'crm-clients',
    module: 'Sales & CRM',
    title: 'Clients and contacts',
    purpose: 'One page for each client: the people, the places, the deals, the agreements, the complaints and everything that was said.',
    prerequisites: [],
    steps: [
      { title: 'Add a client', items: [
        { text: 'Type the name first. If the system finds a similar client, open that one instead of making a second.' },
        { text: 'Add at least one person with a phone or an email, and say what they decide.' },
        { text: 'Add the places that need guards. A place can later be connected to a site in Operations.', example: 'One client with three branches is one client with three places.' },
      ] },
      { title: 'Keep it true', items: [
        { text: 'Change the status when the relationship changes. Do not contact stops all email to the client.' },
        { text: 'Record a complaint under Care, with the person who solves it and a date.' },
      ] },
    ],
    problems: { title: 'Common mistakes', items: [
      { text: 'Two records for one client: use Merge. All deals, people and history move to the one you keep.' },
    ] },
    actions: [
      { label: 'Merge', does: 'Moves everything into one client and archives the other.', requiresPermission: 'crm.archive', impact: 'locking' },
      { label: 'Archive', does: 'Hides a client that has no open deal. It can be brought back.', requiresPermission: 'crm.archive' },
    ],
    next: [{ label: 'Pipeline', route: '/crm/pipeline' }, { label: 'History', route: '/crm/history' }],
    roles: [],
  },
  {
    id: 'crm-pipeline',
    module: 'Sales & CRM',
    title: 'Pipeline',
    purpose: 'All deals by stage. Move a card when the client has really moved.',
    prerequisites: [],
    steps: [
      { title: 'Use the board', items: [
        { text: 'Drag a card to the next stage, or open the deal and choose the stage. The system says what is missing first.' },
        { text: 'Switch to the list to search, filter, sort, save a view or download to Excel.' },
        { text: 'A deal on hold is not counted in the forecast. Give the reason and the date to look again.' },
      ] },
      { title: 'Close a deal', items: [
        { text: 'Won needs an accepted proforma or a won tender, and the length of the agreement. A manager can allow an exception with a written reason.' },
        { text: 'Lost needs the true reason. It is used in the reports.' },
      ] },
    ],
    problems: { title: 'Common mistakes', items: [
      { text: 'Leaving a deal without a next step and a date: nobody will be reminded.' },
    ] },
    actions: [
      { label: 'Won / Lost', does: 'Closes the deal. It can be reopened with a reason until Operations has accepted it.', requiresPermission: 'crm.close' },
      { label: 'Give to somebody else', does: 'Changes the owner. The new owner is told.', requiresPermission: 'crm.assign' },
    ],
    next: [{ label: 'Dashboard', route: '/crm/today' }, { label: 'Reports', route: '/crm/reports' }],
    roles: [],
  },
  {
    id: 'crm-deal',
    module: 'Sales & CRM',
    title: 'Deal',
    purpose: 'One possible agreement with one client: what they need, the price, the survey, the proforma, the tender, the closing and the handover.',
    prerequisites: [],
    steps: [
      { title: 'Prepare the offer', items: [
        { text: 'Add the guard posts. The price comes from the service roles.' },
        { text: 'Plan a site survey when the place is new, then use its result for the posts.' },
        { text: 'Make the proforma from the deal. The price of the deal follows the proforma that was issued.' },
      ] },
      { title: 'Finish', items: [
        { text: 'Follow the steps shown at the top of the page; the next one is always marked.' },
        { text: 'After it is won, prepare the agreement, then hand over to Operations.' },
      ] },
    ],
    problems: { title: 'Common mistakes', items: [
      { text: 'Typing a price that differs from the proforma: the deal says so until they agree again.' },
    ] },
    actions: [
      { label: 'Make a proforma', does: 'Starts a draft with the posts and prices of the deal.', requiresPermission: 'proforma.write' },
      { label: 'Hand over to Operations', does: 'Sends the places, the posts and the start date. Operations creates or chooses the sites.', requiresPermission: 'crm.handoff', impact: 'locking' },
    ],
    next: [{ label: 'Site surveys', route: '/crm/surveys' }, { label: 'Proformas', route: '/marketing/proformas' }],
    roles: [],
  },
  {
    id: 'crm-follow-ups',
    module: 'Sales & CRM',
    title: 'Follow-ups',
    purpose: 'Calls, meetings, emails and tasks that somebody has to do.',
    prerequisites: [],
    steps: [
      { title: 'Every morning', items: [
        { text: 'Start with Overdue, then Today.' },
        { text: 'Mark it done with one line about the result, and plan the next one.' },
        { text: 'Change the date when it must wait. The old date stays in the history.' },
      ] },
    ],
    problems: { title: 'Common mistakes', items: [
      { text: 'Marking a call as done without a result: the next person does not know what was said.' },
    ] },
    actions: [
      { label: 'Done', does: 'Closes the follow-up with the result.', requiresPermission: 'crm.write' },
      { label: 'New follow-up', does: 'Plans a call, meeting, visit or task for you or somebody else.', requiresPermission: 'crm.write' },
    ],
    next: [{ label: 'History', route: '/crm/history' }, { label: 'Pipeline', route: '/crm/pipeline' }],
    roles: [],
  },
  {
    id: 'crm-history',
    module: 'Sales & CRM',
    title: 'Communication history',
    purpose: 'Everything that was said with clients, in one list: calls, meetings, messages, emails and notes.',
    prerequisites: [],
    steps: [
      { title: 'Find something', items: [
        { text: 'Search a word, or choose the kind, the person and the dates.' },
        { text: 'Open the client or deal from any line.' },
      ] },
    ],
    problems: null,
    actions: [

    ],
    next: [{ label: 'Clients', route: '/crm/clients' }, { label: 'Email', route: '/crm/email' }],
    roles: [],
  },
  {
    id: 'crm-surveys',
    module: 'Sales & CRM',
    title: 'Site surveys',
    purpose: 'Plan a visit, write what was seen and turn it into the guard posts for the offer.',
    prerequisites: [],
    steps: [
      { title: 'Before the visit', items: [
        { text: 'Choose the deal or client, the place, the date and who goes.' },
      ] },
      { title: 'At the place', items: [
        { text: 'Write the risks, the entrances, the hours and the posts that are needed. Add photos.' },
      ] },
      { title: 'After', items: [
        { text: 'Send the report for approval. After approval use the posts in the deal with one button.' },
      ] },
    ],
    problems: { title: 'Common mistakes', items: [
      { text: 'Writing the client\'s alarm or access details in a normal note: use the confidential field, which only people with that right can read.' },
    ] },
    actions: [
      { label: 'Approve', does: 'Confirms the report, so its posts can be used in the offer.', requiresPermission: 'crm.survey.approve' },
      { label: 'Use in the deal', does: 'Copies the recommended posts to the deal.', requiresPermission: 'crm.deal' },
    ],
    next: [{ label: 'Pipeline', route: '/crm/pipeline' }, { label: 'Proformas', route: '/marketing/proformas' }],
    roles: [],
  },
  {
    id: 'proformas',
    module: 'Sales & CRM',
    title: 'Proformas',
    purpose: 'Numbered price offers for clients, from the draft to the client\'s answer.',
    prerequisites: ['A client company and its place.', 'Service roles with prices.'],
    steps: [
      { title: 'Make it', items: [
        { text: 'Choose the client, add the guard posts and the one-time prices, then check the total, the validity and the payment terms.' },
        { text: 'A discount or a special price may need approval first. The page says so.' },
      ] },
      { title: 'Issue and send', items: [
        { text: 'Issuing fixes the document. To change it, make a new version; the old one stays readable.' },
        { text: 'Save it as PDF or send it by email, then record how it was delivered.' },
      ] },
      { title: 'Follow up', items: [
        { text: 'Record the answer: accepted, declined or withdrawn. The deal moves by itself.' },
      ] },
    ],
    problems: { title: 'Common mistakes', items: [
      { text: 'Sending a draft: a draft has no value for the client and says so on the page.' },
    ] },
    actions: [
      { label: 'Send for approval', does: 'Asks somebody with the right to approve the price.', requiresPermission: 'proforma.write' },
      { label: 'Approve', does: 'Allows the proforma to be issued.', requiresPermission: 'proforma.discount' },
      { label: 'Issue', does: 'Fixes the document and its number. It can no longer be edited.', requiresPermission: 'proforma.issue', impact: 'statutory' },
      { label: 'New version', does: 'Copies the proforma to a new draft. The old one is replaced when the new one is issued.', requiresPermission: 'proforma.write' },
    ],
    next: [{ label: 'Pipeline', route: '/crm/pipeline' }, { label: 'Agreements', route: '/crm/contracts' }],
    roles: [],
  },
  {
    id: 'crm-tenders',
    module: 'Sales & CRM',
    title: 'Tenders',
    purpose: 'Every tender with its deadlines, documents, decision, bid and result.',
    prerequisites: [],
    steps: [
      { title: 'Decide', items: [
        { text: 'Add the tender with the exact deadline, date and hour, in Ethiopian time.' },
        { text: 'Check that we qualify, then a manager decides go or no-go.' },
      ] },
      { title: 'Prepare', items: [
        { text: 'Tick each document and add its file. The page shows what is missing and how long is left.' },
        { text: 'The bid must be approved before it is marked as sent. The system does not send the bid; a person does.' },
      ] },
      { title: 'Afterwards', items: [
        { text: 'Record the opening, the evaluation and the result with the reason. A won tender moves its deal.' },
        { text: 'Keep the bid security in view until it is returned.' },
      ] },
    ],
    problems: { title: 'Common mistakes', items: [
      { text: 'Entering only the day of the deadline: many tenders close in the morning.' },
    ] },
    actions: [
      { label: 'Go / No-go', does: 'Decides whether we take part, with a reason.', requiresPermission: 'crm.tender.approve' },
      { label: 'Approve the bid', does: 'Confirms the final documents and the price.', requiresPermission: 'crm.tender.approve' },
    ],
    next: [{ label: 'Pipeline', route: '/crm/pipeline' }, { label: 'Reports', route: '/crm/reports' }],
    roles: [],
  },
  {
    id: 'crm-agreements',
    module: 'Sales & CRM',
    title: 'Agreements and renewals',
    purpose: 'Signed agreements with their dates, changes, billing and renewals.',
    prerequisites: [],
    steps: [
      { title: 'Prepare', items: [
        { text: 'Start from the won deal: the client, the price and the places are filled in.' },
        { text: 'Send it for approval, then record the signature with the date and the signed file.' },
      ] },
      { title: 'Look after it', items: [
        { text: 'A change of price, time or place is recorded as a change with its own date. The old values stay visible.' },
        { text: 'Start the renewal while there is time. The system reminds you before the end.' },
      ] },
    ],
    problems: { title: 'Common mistakes', items: [
      { text: 'Changing the dates of a signed agreement by hand: record a change or a renewal instead.' },
    ] },
    actions: [
      { label: 'Record the signature', does: 'Makes the agreement active from its start date.', requiresPermission: 'crm.contract.approve', impact: 'statutory' },
      { label: 'Renew', does: 'Opens a renewal deal connected to this agreement.', requiresPermission: 'crm.contract' },
      { label: 'End', does: 'Ends the agreement early, with the reason and the date.', requiresPermission: 'crm.contract.approve', impact: 'locking' },
    ],
    next: [{ label: 'Clients', route: '/crm/clients' }, { label: 'Pipeline', route: '/crm/pipeline' }],
    roles: [],
  },
  {
    id: 'crm-email',
    module: 'Sales & CRM',
    title: 'Email',
    purpose: 'Email to one client or, with approval, to a group of clients.',
    prerequisites: ['The mail provider is set up on the server. Until then you can prepare everything, but nothing is sent. The page says so.'],
    steps: [
      { title: 'One person', items: [
        { text: 'Choose the client, the person and a ready text, read it, then send it. It appears in the history of the client.' },
      ] },
      { title: 'A campaign', items: [
        { text: 'Make a group from filters. People who asked not to be contacted, or have no valid reason to be written to, are left out by the system.' },
        { text: 'Write the text, send a test to yourself, then ask for approval. After approval it goes out in small parts.' },
        { text: 'Answers, opt-outs and addresses that do not work are shown for each person.' },
      ] },
    ],
    problems: { title: 'Common mistakes', items: [
      { text: 'Buying a list of addresses: only write to people who have a reason to hear from us.' },
    ] },
    actions: [
      { label: 'Send a test', does: 'Sends the campaign only to your own address.', requiresPermission: 'crm.campaign' },
      { label: 'Approve and send', does: 'Starts the sending. It can be paused.', requiresPermission: 'crm.campaign.approve', impact: 'irreversible' },
    ],
    next: [{ label: 'History', route: '/crm/history' }, { label: 'CRM settings', route: '/crm/settings?tab=email' }],
    roles: [],
  },
  {
    id: 'crm-handovers',
    module: 'Sales & CRM',
    title: 'Handovers from Sales',
    purpose: 'Work that Sales won and Operations has to start.',
    prerequisites: [],
    steps: [
      { title: 'Check and accept', items: [
        { text: 'Open the handover and read the places, the guards, the start date and what was promised.' },
        { text: 'For each place, choose the site that already exists or create a new one. Similar sites are shown so that none is made twice.' },
        { text: 'Accept it, or send it back with what is missing.' },
      ] },
      { title: 'Start the work', items: [
        { text: 'Assign guards in Guards and Rotations as usual. The handover assigns nobody by itself.' },
        { text: 'Finish the handover when the site is running. Sales is told.' },
      ] },
    ],
    problems: { title: 'Common mistakes', items: [
      { text: 'Creating a second site for a renewal: choose the site that is already there.' },
    ] },
    actions: [
      { label: 'Accept', does: 'Connects or creates the sites.', requiresPermission: 'crm.handover', impact: 'locking' },
      { label: 'Send back', does: 'Returns it to Sales with your reason.', requiresPermission: 'crm.handover' },
      { label: 'Finish', does: 'Marks the start as complete.', requiresPermission: 'crm.handover' },
    ],
    next: [{ label: 'Guards', route: '/guards' }, { label: 'Sites', route: '/sites' }],
    roles: [],
  },
  {
    id: 'crm-reports',
    module: 'Sales & CRM',
    title: 'Sales reports',
    purpose: 'Exact lists and charts about clients, deals, proformas, tenders, campaigns and agreements.',
    prerequisites: [],
    steps: [
      { title: 'Use a report', items: [
        { text: 'Open a report, choose the dates and filters, and click a column to sort.' },
        { text: 'Excel downloads the same rows with the same filters. The download is written in the audit log.' },
        { text: 'Save the filters as a view when you need the same report every month.' },
      ] },
      { title: 'Charts', items: [
        { text: 'The charts always show the last 12 months. The exact numbers are under every chart.' },
      ] },
    ],
    problems: { title: 'Common mistakes', items: [
      { text: 'Comparing a report about closed deals with one about open deals: the dates mean different things. The line under the title says which.' },
    ] },
    actions: [
      { label: 'Excel', does: 'Downloads all rows of the report, not only this page.', requiresPermission: 'crm.export' },
    ],
    next: [{ label: 'Dashboard', route: '/crm/today' }, { label: 'Pipeline', route: '/crm/pipeline' }],
    roles: [],
  },
  {
    id: 'crm-settings',
    module: 'Sales & CRM',
    title: 'CRM settings',
    purpose: 'How the CRM works for everybody: lists, stages, approvals, reminders, targets and limits.',
    prerequisites: [],
    steps: [
      { title: 'Change something', items: [
        { text: 'Open the part you need. Each block has its own Save.' },
        { text: 'Switch a choice off instead of removing it. Older records keep it.' },
        { text: 'Targets are for one month, in ETB.' },
      ] },
      { title: 'Email', items: [
        { text: 'The mail provider itself is set up on the server, not here. The page shows which values are still missing, never the secrets.' },
      ] },
    ],
    problems: { title: 'Common mistakes', items: [
      { text: 'Turning on AI writing without agreement: the text of notes then leaves the server.' },
    ] },
    actions: [
      { label: 'Make a new key', does: 'Replaces the key for website leads. The old key stops working at once.', requiresPermission: 'crm.settings', impact: 'locking' },
      { label: 'Import', does: 'Brings companies and open proformas of the ERP into the CRM. It can be run again safely.', requiresPermission: 'crm.settings' },
    ],
    next: [{ label: 'Dashboard', route: '/crm/today' }],
    roles: [],
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// GUIDED TOURS — steps spotlight real elements via [data-tour="…"] anchors.
// Steps whose anchor is missing render as a centered card, so tours are safe
// on any device or state. No step ever clicks a business action.
// ─────────────────────────────────────────────────────────────────────────────
const TOURS: Tour[] = [
  {
    id: 'dashboard-tour',
    title: 'Your first five minutes',
    description: 'Find your modules, understand the navigation, and know where help lives.',
    routePrefixes: ['/'],
    roles: ALL_ADMIN_ROLES,
    steps: [
      { title: 'This is your dashboard', body: 'Your modules are the cards below. Each card is one domain of the ERP; anything outside your role is not shown at all.' },
      { title: 'Module navigation', body: 'When a module opens, its tabs appear in this top bar. You can always return here from the profile area.', target: 'dashboard-welcome' },
      { title: 'Help is one click away', body: 'The round ? button at the bottom right opens this page guide, guided tours, and the help center — on every page. Open it any time; nothing behind it changes data.' },
    ],
  },
  {
    id: 'guard-payroll-monthly-tour',
    title: 'Run a guard payroll month',
    description: 'From readiness to payment: how the monthly guard payroll cycle walks through this page.',
    routePrefixes: ['/guard-payroll'],
    roles: PAYROLL_ROLES,
    steps: [
      { title: 'Setup & readiness first', body: 'This checklist is the gate: contracts, exactly one primary site per guard, compensation per site, and monthly hours. Calculate stays disabled until everything is green.', target: 'gp-readiness' },
      { title: 'Validate rates before calculating', body: 'Each site\u2019s compensation amount and its effective date come from the Site Compensation tab. Past months always use the row that was effective then.', target: 'gp-runs-actions' },
      { title: 'Calculate payroll', body: 'One press computes every guard from the recorded hours. Problems (if any) list above the table with links into the right fix tab. Nothing is final yet — review now.', target: 'gp-results' },
      { title: 'Review the lifecycle actions', body: 'Submit locks the selected site only, Check confirms review, Approve finalizes amounts, Mark as paid records the payment reference, and Return for correction reopens a submitted run. Every action shows a confirmation and an audit entry.', target: 'gp-lifecycle' },
      { title: 'Site Compensation tab', body: 'Record agreed amounts per site with effective dates — this is the source of truth the calculation reads.' },
      { title: 'Settings tab', body: 'Transport %, dividers, tax tables and pension rules live here, each with its own effective date.' },
      { title: 'You\u2019re ready', body: 'The recommended order: readiness \u2192 calculate \u2192 review breakdowns \u2192 submit \u2192 check \u2192 approve \u2192 exports \u2192 mark paid. Restart this tour any time from the ? button.' },
    ],
  },
  {
    id: 'guard-attendance-tour',
    title: 'Enter guard attendance',
    description: 'Daily hours, monthly sheets, and how payroll consumes them.',
    routePrefixes: ['/attendance'],
    roles: [UserRole.SUPER_ADMIN, UserRole.SYSTEM_ADMIN, UserRole.HR_ADMIN, UserRole.OPERATIONS, UserRole.CEO],
    steps: [
      { title: 'Daily Entry', body: 'Pick the site and date, then enter each assigned guard\u2019s hours. The roster only shows guards assigned to that site on that date.', target: 'att-tabs' },
      { title: 'Monthly Hours', body: 'For each guard enter Normal, Sunday and OT hours. Normal hours pay at the basic hourly rate; Sunday and OT hours pay at the site\u2019s OT rate. A guard who is not primary at that site enters Sunday/OT hours only — the normal input is locked.' },
      { title: 'Monthly Totals', body: 'Read-only comparison: monthly sheets vs daily records, plus the payroll readiness check that Guard Payroll also enforces.' },
      { title: 'Save rules', body: 'Save attendance saves the visible day; Save monthly hours saves all changed sheets. Guards whose site payroll is already submitted are read-only until Finance returns that site for correction; everyone else stays open.', target: 'att-save-daily' },
    ],
  },
  {
    id: 'employees-tour',
    title: 'Onboard an employee',
    description: 'From registration to an active, contract-backed employee.',
    routePrefixes: ['/employees'],
    roles: ADMIN_ROLES,
    steps: [
      { title: 'The directory', body: 'Search, filter, and select an employee. New hires start INACTIVE by design.', target: 'emp-toolbar' },
      { title: 'Detail panel', body: 'Personal, employment, compensation and guard info live in this panel; status changes need a reason and are audited.', target: 'emp-detail' },
      { title: 'The tabs', body: 'Guarantor and Contract tabs are the activation path: a contract plus a verified guarantor makes the employee ACTIVE.', target: 'emp-tabs' },
      { title: 'Registration wizard', body: 'New employee runs Personal \u2192 Employment \u2192 Documents. First name, last name and phone are required.' },
    ],
  },
  {
    id: 'guards-tour',
    title: 'Manage guard assignments',
    description: 'Assign, make primary, relieve, and correct history safely.',
    routePrefixes: ['/guards'],
    roles: OPS_ROLES,
    steps: [
      { title: 'The roster', body: 'Filter by assignment state, site and status. Select a guard to work with them.', target: 'guards-roster' },
      { title: 'Assignments panel', body: 'Each row is one site assignment with its effective date range and primary marker.', target: 'guards-detail' },
      { title: 'Make primary', body: 'A guard needs exactly one primary site per payroll month — payroll readiness reports any deviation.' },
      { title: 'Correct history', body: 'For real data mistakes: changes are audited with a mandatory reason. Regular day-to-day changes are Model / Relieve instead.' },
    ],
  },
  {
    id: 'staff-payroll-tour',
    title: 'Run a staff payroll month',
    description: 'Calculate, extras, deductions, and the review lifecycle.',
    routePrefixes: ['/staff-payroll'],
    roles: PAYROLL_ROLES,
    steps: [
      { title: 'Runs tab', body: 'Choose month and year, then Calculate payroll. Staff are computed from their contract snapshots.', target: 'sp-calc' },
      { title: 'Fix problems first', body: 'Missing tax/pension config or contract gaps surface here with links into the right tab.', target: 'sp-runs' },
      { title: 'Overtime & bonus', body: 'Overtime is taxable and pensionable; Bonus is outside the formula entirely.' },
      { title: 'Deductions', body: 'Loans deduct monthly until settled at approval; penalties hit once.' },
      { title: 'Lifecycle', body: 'Submit \u2192 Check \u2192 Approve \u2192 Mark as paid, with Return for correction to reopen. Recalculate exists only before submission.', target: 'sp-actions' },
    ],
  },
  {
    id: 'sites-tour',
    title: 'Set up a client site',
    description: 'Create the site, keep codes exact, print QRs.',
    routePrefixes: ['/sites'],
    roles: COMPANY_ROLES,
    steps: [
      { title: 'Sites table', body: 'Every client location lives here. Search and filter before creating duplicates.', target: 'sites-toolbar' },
      { title: 'Add Site', body: 'Identity, classification, location, manpower and contact — name, code and area/zone are required.', target: 'sites-add' },
      { title: 'Site code discipline', body: 'The code is what guards scan; treat it as permanent once posted.' },
      { title: 'QR codes', body: 'Print sheets for guards from the Site QR Codes page.' },
    ],
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// ARTICLES — conceptual help-center entries (no single owning page).
// ─────────────────────────────────────────────────────────────────────────────
const ARTICLES: HelpArticle[] = [
  {
    id: 'concept-primary-site',
    module: 'Payroll',
    title: 'What is a primary site?',
    keywords: ['primary', 'site', 'assignment', 'payroll', 'contract site'],
    roles: ALL_ADMIN_ROLES,
    body: [
      'A guard\u2019s primary site is their contract site for a payroll month. Primary-site work earns the structured calculation: OT rate = compensation \u00F7 240, a structural Sunday allocation (OT rate \u00D7 32) deducted from the compensation, transport = 20% of the remainder, and a basic hourly rate (basic \u00F7 208) for normal hours. Structural Sunday hours are never paid again as actual hours. Instead of the agreed amount, a site and post can carry entered rates — normal hour rate, OT rate and transport amount — which payroll uses exactly as typed and never re-derives.',
      'Every additional site the same guard worked pays all of its hours at that site\u2019s own OT rate — no basic salary, no transport, and never the primary site\u2019s rate.',
      'Exactly one primary site per guard must be effective for the payroll month; the readiness checklist enforces it, and Operations \u2192 \u2605 Make primary creates it with an effective date.',
    ],
  },
  {
    id: 'concept-payroll-states',
    module: 'Payroll',
    title: 'Payroll run states and what you may still change',
    keywords: ['lifecycle', 'states', 'submit', 'approve', 'return', 'locked'],
    roles: ALL_ADMIN_ROLES,
    body: [
      'A run moves DRAFT \u2192 SUBMITTED \u2192 CHECKED \u2192 APPROVED \u2192 PAID. Calculations and corrections only happen in DRAFT; submitted-or-later runs are locked.',
      'Return for correction is the controlled way back: it reopens a locked run and requires a written reason that is kept in the audit trail. Recalculation then replaces the draft with current inputs.',
      'Approved and paid runs keep their snapshot forever — later edits to attendance, contracts or compensation never rewrite them.',
    ],
  },
  {
    id: 'concept-roles',
    module: 'Administration',
    title: 'How roles and permissions work',
    keywords: ['roles', 'permissions', 'access', 'denied'],
    roles: ALL_ADMIN_ROLES,
    body: [
      'Every account is given modules, and inside each module the single actions it may do: view, prepare, approve, delete, set up. The role (Super Admin, System Admin, HR Admin, Finance Officer, Operations, Head, CEO, or Guard) limits what can be given.',
      'Preparing and approving are separate actions. With the two-person rule on, nobody can approve what they prepared.',
      'If a menu or button is hidden, your account was not given that action. Ask your administrator for what you need.',
    ],
  },
  {
    id: 'concept-period-locking',
    module: 'Attendance',
    title: 'Attendance locking and payroll periods',
    keywords: ['lock', 'period', 'attendance', 'locked', 'read-only'],
    roles: ALL_ADMIN_ROLES,
    body: [
      'Payroll periods are created when attendance is first filed for a month, and can be locked before payroll so figures stop moving.',
      'Guard Payroll locks site by site: submitting a site locks that month\u2019s hours, at every site, for the guards that site pays. Other sites stay open. Staff attendance supports manual lock/unlock with reasons.',
      'Unlocking a submitted site requires that site\u2019s payroll to be returned for correction first.',
    ],
  },
  {
    id: 'concept-ot-sunday',
    module: 'Guard Payroll',
    title: 'OT hours in guard pay',
    keywords: ['ot', 'sunday', 'structural', '240'],
    roles: PAYROLL_ROLES,
    body: [
      'Each site\u2019s OT rate equals its compensation amount \u00F7 240 (divisor configurable in Settings), unless the post carries entered rates — then the typed OT rate is used as given.',
      'A structural allocation of 32 Sunday hours (\u201COctober math\u201D: 52 Sundays \u00F7 12 months \u2248 4.33 \u00D7 7.4h average Sunday shift) is reserved inside the compensation; only worked Sunday hours beyond structural allocation are actual earnings at the OT rate.',
      'The monthly hours sheet keeps three buckets per guard and site: normal, Sunday and OT. Normal hours pay at the basic hourly rate; Sunday and OT hours each pay at the site OT rate. A public holiday is not a separate bucket: hours worked on a holiday are entered as normal (or Sunday) hours and paid like any other day.',
    ],
  },
  {
    id: 'concept-help-system',
    module: 'Help',
    title: 'About this help system',
    keywords: ['help', 'tour', 'guide', 'support'],
    roles: undefined,
    body: [
      'Every page has a ? help button with a page guide tailored to your role. Guides list prerequisites, steps, common mistakes, and every important action with its consequences.',
      'Guided tours highlight the real interface elements with Next/Back/Skip/Exit/Restart controls. Tours never click anything for you.',
      'Completed tours are remembered for your account in this browser; you can restart any guide or tour at will.',
    ],
  },
];

/** Set of guides the user's role can reach, to bound help-center content. */
export function isAdminRole(userRole?: UserRole): boolean {
  return ALL_ADMIN_ROLES.includes(userRole as UserRole);
}

export function getRouteGuide(pathname: string, userRole?: UserRole): RouteGuide | null {
  for (const { pattern, guideId } of ROUTE_PATTERNS) {
    if (pattern.test(pathname)) {
      const guide = GUIDES.find((g) => g.id === guideId);
      if (!guide) return null;
      if (guide.roles.length > 0 && userRole && !guide.roles.includes(userRole)) {
        // The role cannot actually reach this route (route guard would bounce).
        return null;
      }
      const tourIds = TOURS.filter((t) => t.routePrefixes.some((p) => pathname.startsWith(p) && (p === '/' || pathname.startsWith(p)))).map((t) => t.id);
      return { guide, tourIds };
    }
  }
  return null;
}

export function getGuideById(id: string): PageGuide | undefined {
  return GUIDES.find((g) => g.id === id);
}

export function getToursForPath(pathname: string, userRole?: UserRole): Tour[] {
  const isAdmin = isAdminRole(userRole);
  return TOURS.filter((t) => t.routePrefixes.some((p) => pathname.startsWith(p) && (p === '/' || pathname.startsWith(p))))
    .filter((t) => (isAdmin ? true : (t.roles.includes(userRole as UserRole))));
}

export function getTourById(id: string): Tour | undefined {
  return TOURS.find((t) => t.id === id);
}

export function allGuidesForRole(userRole?: UserRole): PageGuide[] {
  return GUIDES.filter((g) => g.roles.length === 0 || (userRole && (isAdminRole(userRole) ? true : g.roles.includes(userRole))));
}

export function allToursForRole(userRole?: UserRole): Tour[] {
  const isAdmin = isAdminRole(userRole);
  return TOURS.filter((t) => isAdmin || t.roles.includes(userRole as UserRole));
}

export function allArticlesForRole(userRole?: UserRole): HelpArticle[] {
  return ARTICLES.filter((a) => a.roles === undefined || isAdminRole(userRole) || a.roles.includes(userRole as UserRole));
}

import { UserRole } from '../types';
import type { ActionDoc, HelpItem, HelpSection } from '../help/types';

/** One term defined in a document's Definitions table. */
export interface SopDefinition {
  term: string;
  meaning: string;
}

/**
 * One row of a document's revision history. A procedure change always bumps
 * `version` on the document and appends a row here, so a printed copy can be
 * traced back to the exact rule set staff were trained on.
 */
export interface SopRevision {
  version: string;
  /** ISO date (YYYY-MM-DD). */
  date: string;
  note: string;
}

/**
 * A complete standard operating procedure.
 *
 * The procedural body is NOT duplicated here: it is composed from the page
 * guides in `../help/registry.ts` (purpose, prerequisites, numbered steps,
 * buttons, common mistakes) so in-app help and the printed SOP can never
 * drift apart. Only document control (code, version, owner, revisions) and
 * the short framing text (purpose, scope, definitions, escalation) are
 * authored in `./registry.ts`.
 *
 * `procedure` exists for modules that have no page guides yet (Purchasing,
 * Proforma, Fleet): the steps are then authored directly on the document.
 */
export interface SopDoc {
  id: string;
  /** Controlled document code, e.g. SOP-HR-001. */
  code: string;
  title: string;
  /** MODULE_GROUPS id this document belongs to (see config/modules.ts). */
  moduleId: string;
  version: string;
  /** ISO date the current version takes effect. */
  effectiveDate: string;
  /** ISO date the document must be reviewed by. */
  reviewDate: string;
  /** Role accountable for keeping this procedure current. */
  ownerRole: string;
  /** Roles allowed to read/print the document. */
  roles: UserRole[];
  purpose: string;
  scope: string[];
  definitions?: SopDefinition[];
  /** Page guides composed into the procedure, in reading order. */
  guideIds: string[];
  /** Authored steps, used when `guideIds` is empty. */
  procedure?: HelpSection[];
  /** Authored button/action reference for guide-less documents. */
  actions?: ActionDoc[];
  /** Authored common mistakes for guide-less documents. */
  problems?: HelpSection | null;
  escalation: string[];
  revisions: SopRevision[];
}

/** A normalised procedure section (one screen/page of the system). */
export interface SopSection {
  title: string;
  /** Human "where in the app" label, e.g. "Operations → Attendance". */
  screen: string;
  purpose?: string;
  prerequisites?: string[];
  steps: { title: string; items: HelpItem[] }[];
  actions: ActionDoc[];
  problems?: HelpSection | null;
}

/** A document resolved against the help registry, ready to render. */
export interface SopBuilt {
  doc: SopDoc;
  sections: SopSection[];
  /** Total number of numbered instruction items in the document. */
  stepCount: number;
  /** Number of screens the procedure covers. */
  screenCount: number;
  prerequisites: string[];
  actions: ActionDoc[];
}

/** A numbered block in a document (shared by print and on-screen renderers). */
export interface SopBlock {
  key: 'purpose' | 'scope' | 'definitions' | 'who' | 'prerequisites' | 'procedure' | 'actions' | 'mistakes' | 'escalation' | 'revisions' | 'approval';
  title: string;
  n: number;
}

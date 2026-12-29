import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../../lib/api';
import { useLang } from '../../i18n';

/** Types, API calls and small helpers shared by the Sales & CRM screens. */
export interface Bi { en: string; am: string }
export interface Stage { key: string; name: Bi; probability: number; slaDays: number; color: string; requires: string[]; track?: 'ALL' | 'DIRECT' | 'TENDER'; hold?: boolean }
export interface Pipeline { _id: string; name: Bi; stages: Stage[]; proposalStage: string }
export interface Role { _id: string; roleCode: string; roleName: string; defaultMonthlyRate: number; multiplier: number; allowRateOverride: boolean; category: string }
export interface Field { key: string; label: string; entity: 'deal' | 'account'; type: 'text' | 'number' | 'date' | 'select' | 'yesno'; options: string[] }
export interface Choice extends Bi { key: string; off?: boolean }
export type ListKey = 'sources' | 'orgTypes' | 'industries' | 'services' | 'lostReasons' | 'winReasons' | 'statuses' | 'units';
export interface MailStatus { ready: boolean; provider: string; from: string; fromName: string; replyTo: string; missing: string[]; campaigns: boolean; campaignMissing: string[]; reports: boolean }
export type Right = 'write' | 'deal' | 'close' | 'handoff' | 'agent' | 'archive' | 'manage' | 'quote' | 'proformas' | 'team' | 'assign' | 'margin' | 'confidential' | 'survey' | 'surveyApprove' | 'tender' | 'tenderApprove' | 'contractRead' | 'contract' | 'contractApprove' | 'email' | 'campaign' | 'campaignApprove' | 'report' | 'export' | 'handover';
export interface Setup {
  pipeline: Pipeline; owners: { _id: string; name: string }[]; roles: Role[]; fields: Field[]; ai: boolean; me: string; mail: MailStatus; lists: Record<ListKey, Choice[]>; can: Record<Right, boolean>;
  rules: { closing: { offer: boolean; contract: boolean; duration: boolean }; value: { includeOneTime: boolean; defaultMonths: number }; contractDays: number[]; expiryWarnDays: number; quietDays: number };
}
export interface Page<T> { rows: T[]; total: number; page: number; pages: number; size: number }
export interface Need { roleId: string; roleName: string; posts: number; multiplier: number; monthlyRate: number; headcount: number; manpower: boolean }
export interface Risk { key: string; level: 'HIGH' | 'MEDIUM'; text: Bi }
export interface Deal {
  _id: string; code: string; title: string; kind: 'NEW' | 'RENEWAL' | 'EXPANSION' | 'WINBACK'; accountId: string; stage: string; stageName: Bi; stageColor: string; stageEnteredAt: string; status: 'OPEN' | 'WON' | 'LOST';
  ownerId?: string | null; ownerName: string; needs: Need[]; monthlyValue: number; contractMonths: number; value: number; siteName: string; siteAddress: string; expectedCloseDate?: string | null;
  nextStep: string; nextStepAt?: string | null; source: string; competitor: string; closedAt?: string | null; lostReason: string; lostNote: string; winReason: string; createdAt: string;
  contactId?: string | null; serviceType: string; teamIds: string[]; unit: string; path: 'DIRECT' | 'TENDER'; oneTimeValue: number; monthlyCost?: number | null; probability?: number | null; monthsAssumed: boolean; campaignId?: string | null;
  hold?: { reason: string; until?: string | null; from: string; at: string } | null; held?: boolean; closing?: { at: string; why: string; basis: string; exception: string; missing: string[] } | null; renewal?: { contractId?: string | null } | null; reopened?: { at: string; why: string }[];
  handoff?: { state: string; companyId?: string; siteId?: string; siteIds?: string[] } | null;
  custom: Record<string, unknown>; account: { _id: string; name: string; nameAm: string; status: string; language: 'en' | 'am'; proformaCompanyId?: string | null; companyId?: string | null } | null;
  chance: number; base: number; factors: { key: string; points: number; text: Bi }[]; risks: Risk[]; atRisk: boolean; facts: { daysInStage: number; daysSinceContact: number | null; ageDays: number; proforma: string; nextStep: string };
  proformas: { _id: string; number: string; status: string; grandTotal: number; validityDate: string }[];
}
export interface Contact { _id: string; name: string; position: string; department: string; phone: string; email: string; role: string; prefers: string; ownerId?: string | null; consent: 'UNKNOWN' | 'YES' | 'NO'; consentAt?: string | null; unsubscribedAt?: string | null; emailState: string; doNotContact: boolean; notes: string; strength: number }
export interface Activity { outcome?: string; nextAction?: string; emailId?: string | null; ownerId?: string | null; ownerName?: string; byName?: string; dealTitle?: string; contactName?: string; link?: string; late?: boolean; verified?: boolean; _id: string; type: string; subject: string; body: string; direction: string; channel: string; at: string; dueAt?: string | null; doneAt?: string | null; by: string; dealId?: string | null; accountId: string; contactId?: string | null; accountName?: string; createdBy?: { _id: string; firstName: string; lastName: string } | null }
export interface Draft extends Activity { contact: { name: string; phone: string; email: string } | null }
export interface Action { _id: string; agent: string; kind: string; risk: 'LOW' | 'MEDIUM' | 'HIGH'; status: string; auto: boolean; title: Bi; why: Bi; priority: number; dealId?: string | null; accountId?: string | null; accountName?: string; result: string; decidedAt?: string; decidedBy?: { firstName: string; lastName: string } | null }
export interface Health { score: number; reasons: { points: number; text: Bi }[]; company: { _id: string; name: string; code: string }; sites: { _id: string; name: string; code: string; status: string; agreed: number; actual: number; startsAt: string | null; endsAt: string | null }[]; agreed: number; actual: number; short: number; endsAt: string | null; daysLeft: number | null; renewing: boolean }
export interface Account { createdAt?: string; lastActivityAt?: string | null; tradingName: string; orgType: string; registrationNo: string; region: string; country: string; notes: string; possibleDuplicateOf?: string | null; _id: string; name: string; nameAm: string; industry: string; city: string; address: string; phone: string; email: string; website: string; tin: string; status: string; source: string; language: 'en' | 'am'; tags: string[]; ownerId?: string | null; proformaCompanyId?: string | null; companyId?: string | null; custom: Record<string, unknown> }
export interface Renewal { accountId: string; name: string; contractId?: string | null; endsAt?: string | null; daysLeft: number; agreed: number; actual: number; score: number; renewing: boolean; dealId?: string | null }
export interface FileRow { _id: string; name: string; size: number; type: string; note: string; tags: string[]; at: string; by: string }
export interface LogLine { state: string; at: string; by?: string | null; byName?: string; note: string }
export interface MonthForecast { month: string; count: number; won: number; expected: number; low: number; high: number; best: number }

export const crm = {
  get: async <T,>(path: string, params?: Record<string, unknown>): Promise<T> => (await api.get(`/crm${path}`, { params })).data.data,
  post: async <T,>(path: string, body: unknown = {}): Promise<T> => (await api.post(`/crm${path}`, body)).data.data,
  put: async <T,>(path: string, body: unknown = {}): Promise<T> => (await api.put(`/crm${path}`, body)).data.data,
  del: async (path: string): Promise<void> => { await api.delete(`/crm${path}`); },
};
/** Saves a file from the server (Excel, attachment). A refusal arrives as a file too, so its message is read back out. */
export async function saveFile(path: string, params?: Record<string, unknown>) {
  try {
    const r = await api.get(`/crm${path}`, { params, responseType: 'blob', timeout: 120_000 });
    const cd = String(r.headers['content-disposition'] ?? ''); const star = /filename\*=UTF-8''([^;]+)/i.exec(cd); const name = star ? decodeURIComponent(star[1]) : /filename="([^"]+)"/.exec(cd)?.[1] ?? 'file';
    const url = URL.createObjectURL(r.data as Blob); const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10_000); return name;
  } catch (e) {
    const blob = (e as { response?: { data?: unknown } })?.response?.data;
    if (blob instanceof Blob) { let message = ''; try { message = JSON.parse(await blob.text()).message; } catch { /* not a message */ } if (message) throw new Error(message); }
    throw e;
  }
}
export async function sendFile<T>(path: string, file: File, fields: Record<string, string> = {}): Promise<T> {
  const form = new FormData(); Object.entries(fields).forEach(([k, v]) => form.append(k, v)); form.append('file', file);
  return (await api.post(`/crm${path}`, form, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 180_000 })).data.data;
}
export function errorText(e: unknown): string {
  const x = e as { response?: { data?: { message?: string } }; message?: string };
  return x?.response?.data?.message || x?.message || 'Something went wrong. Please try again.';
}

/** `const L = useL(); L('Clients', 'ደንበኞች')` keeps both languages next to each other. */
export function useL() { const lang = useLang(); return useCallback((en: string, am: string) => (lang === 'am' ? am : en), [lang]); }
export function useBi() { const lang = useLang(); return useCallback((b?: Bi | null) => (b ? (lang === 'am' && b.am ? b.am : b.en) : ''), [lang]); }

/** 1 deal, 2 deals */
export const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
export const money = (n: number) => Math.round(n || 0).toLocaleString('en-US');
export const short = (n: number) => { const v = Math.abs(n || 0); return v >= 1e6 ? `${(n / 1e6).toFixed(v >= 1e7 ? 1 : 2).replace(/\.?0+$/, '')}M` : v >= 1e3 ? `${(n / 1e3).toFixed(v >= 1e5 ? 0 : 1).replace(/\.0$/, '')}K` : String(Math.round(n || 0)); };
const pad = (n: number) => String(n).padStart(2, '0');
/** A calendar day in the user's own time zone. */
export const ymd = (d?: string | Date | null) => { if (!d) return ''; const x = new Date(d); return Number.isNaN(x.getTime()) ? '' : `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; };
/** Midday, so no time zone can move the date to a neighbouring day. */
export const fromYmd = (s: string) => (s ? new Date(`${s}T12:00:00`).toISOString() : null);

/** With the hour, for deadlines and sending times. */
export const dayTime = (d?: string | Date | null) => { if (!d) return ''; const x = new Date(d); return Number.isNaN(x.getTime()) ? '' : `${ymd(x)} ${pad(x.getHours())}:${pad(x.getMinutes())}`; };

/** The choices an administrator keeps in Settings. A choice that is switched off stays readable but is no longer offered. */
export const choice = (setup: Setup | null, list: ListKey, key?: string | null): Bi | null => (key ? setup?.lists[list]?.find((x) => x.key === key) ?? { en: key, am: key } : null);
export const offered = (setup: Setup | null, list: ListKey, current?: string) => (setup?.lists[list] ?? []).filter((x) => !x.off || x.key === current);

let cached: Setup | null = null;
export function useSetup() {
  const [setup, set] = useState<Setup | null>(cached); const [error, setError] = useState('');
  const reload = useCallback(async () => { try { cached = await crm.get<Setup>('/setup'); set(cached); } catch (e) { setError(errorText(e)); } }, []);
  useEffect(() => { void reload(); }, [reload]);
  return { setup, error, reload };
}

/** Loads data, and again when anyone else changes the CRM (checked every 15 s while the tab is open). */
export function useLive<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null); const [error, setError] = useState(''); const seq = useRef(0); const last = useRef(0);
  const reload = useCallback(async () => {
    const mine = ++seq.current;
    try { const d = await load(); if (mine === seq.current) { setData(d); setError(''); } } catch (e) { if (mine === seq.current) setError(errorText(e)); }
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => {
    let stop = false;
    const tick = async () => { if (stop || document.hidden) return; try { const { at } = await crm.get<{ at: number }>('/pulse'); if (stop) return; if (last.current && at > last.current) void reload(); last.current = at; } catch (e) { if ((e as { response?: { status?: number } })?.response?.status === 403) stop = true; /* may not read the CRM; anything else: the next tick tries again */ } };
    void tick(); const id = setInterval(tick, 15_000);
    return () => { stop = true; clearInterval(id); };
  }, [reload]);
  return { data, setData, error, reload };
}

const n = (en: string, am: string): Bi => ({ en, am });
export const ROLE_NAMES: Record<string, Bi> = { UNKNOWN: n('Role not known', 'ሚና አይታወቅም'), DECISION_MAKER: n('Decision maker', 'ውሳኔ ሰጪ'), PROCUREMENT: n('Procurement', 'ግዥ'), FINANCE: n('Finance', 'ፋይናንስ'), SECURITY_MANAGER: n('Security manager', 'የጥበቃ ኃላፊ'), ADMINISTRATIVE: n('Administration', 'አስተዳደር'), USER: n('Site contact', 'የሳይት ተጠሪ'), CHAMPION: n('Supports us', 'ደጋፊ'), INFLUENCER: n('Influencer', 'ተጽዕኖ ፈጣሪ'), BLOCKER: n('Against us', 'ተቃዋሚ') };
export const KIND_NAMES: Record<string, Bi> = { NEW: n('New business', 'አዲስ ሥራ'), RENEWAL: n('Renewal', 'እድሳት'), EXPANSION: n('More work', 'ተጨማሪ ሥራ'), WINBACK: n('Former client', 'የቀድሞ ደንበኛ') };
export const DEAL_STATUS: Record<string, Bi> = { OPEN: n('Open', 'ክፍት'), WON: n('Won', 'ተሳክቷል'), LOST: n('Lost', 'አልተሳካም') };
export const PATH_NAMES: Record<string, Bi> = { DIRECT: n('Direct sale', 'ቀጥታ ሽያጭ'), TENDER: n('Tender', 'ጨረታ') };
export const TYPE_NAMES: Record<string, Bi> = { NOTE: n('Note', 'ማስታወሻ'), CALL: n('Call', 'ስልክ'), EMAIL: n('Email', 'ኢሜይል'), MEETING: n('Meeting', 'ስብሰባ'), SITE_VISIT: n('Visit', 'ጉብኝት'), MESSAGE: n('Message', 'መልእክት'), TASK: n('Task', 'ተግባር') };
export const PREFERS: Record<string, Bi> = { PHONE: n('Phone', 'ስልክ'), EMAIL: n('Email', 'ኢሜይል'), WHATSAPP: n('WhatsApp', 'WhatsApp'), VISIT: n('Visit', 'ጉብኝት'), LETTER: n('Letter', 'ደብዳቤ') };
export const CONSENT: Record<string, Bi> = { UNKNOWN: n('Not asked yet', 'ገና አልተጠየቁም'), YES: n('Agreed to marketing email', 'የማስታወቂያ ኢሜይል ፈቅደዋል'), NO: n('Does not want marketing email', 'የማስታወቂያ ኢሜይል አይፈልጉም') };
export type Tone = 'plain' | 'good' | 'warn' | 'bad' | 'info';
type Named = Record<string, { n: Bi; t: Tone }>;
export const SURVEY: Named = { DRAFT: { n: n('Draft', 'ረቂቅ'), t: 'plain' }, SCHEDULED: { n: n('Planned', 'የታቀደ'), t: 'info' }, COMPLETED: { n: n('Finished', 'የተጠናቀቀ'), t: 'good' }, CANCELLED: { n: n('Cancelled', 'የተሰረዘ'), t: 'plain' } };
export const REPORT_STATE: Named = { NONE: { n: n('Report not sent yet', 'ሪፖርቱ ገና አልተላከም'), t: 'plain' }, PENDING: { n: n('Waiting for approval', 'ማጽደቅ በመጠበቅ ላይ'), t: 'warn' }, APPROVED: { n: n('Approved', 'ጸድቋል'), t: 'good' }, RETURNED: { n: n('Sent back', 'ተመልሷል'), t: 'bad' } };
export const TENDER: Named = { NEW: { n: n('New', 'አዲስ'), t: 'plain' }, ELIGIBILITY: { n: n('Checking the conditions', 'መስፈርት በማጣራት ላይ'), t: 'info' }, DECISION: { n: n('Deciding', 'ውሳኔ በመጠበቅ ላይ'), t: 'info' }, PREPARATION: { n: n('Preparing', 'በዝግጅት ላይ'), t: 'info' }, REVIEW: { n: n('In review', 'በግምገማ ላይ'), t: 'warn' }, APPROVED: { n: n('Ready to submit', 'ለማስገባት ዝግጁ'), t: 'good' }, SUBMITTED: { n: n('Submitted', 'ቀርቧል'), t: 'info' }, EVALUATION: { n: n('Being evaluated', 'በመገምገም ላይ'), t: 'info' }, WON: { n: n('Won', 'ተሳክቷል'), t: 'good' }, LOST: { n: n('Lost', 'አልተሳካም'), t: 'bad' }, CANCELLED: { n: n('Cancelled', 'ተሰርዟል'), t: 'plain' }, NO_GO: { n: n('We do not bid', 'አንወዳደርም'), t: 'plain' } };
export const DOC: Named = { MISSING: { n: n('Missing', 'የጎደለ'), t: 'bad' }, RECEIVED: { n: n('Received', 'የተገኘ'), t: 'info' }, DRAFTED: { n: n('Drafted', 'የተረቀቀ'), t: 'info' }, REVIEWED: { n: n('Reviewed', 'የተገመገመ'), t: 'info' }, APPROVED: { n: n('Approved', 'የጸደቀ'), t: 'good' }, SUBMITTED: { n: n('Handed in', 'የቀረበ'), t: 'good' } };
export const CONTRACT: Named = { DRAFT: { n: n('Draft', 'ረቂቅ'), t: 'plain' }, PENDING_APPROVAL: { n: n('Waiting for approval', 'ማጽደቅ በመጠበቅ ላይ'), t: 'warn' }, PENDING_SIGNATURE: { n: n('Waiting for signature', 'ፊርማ በመጠበቅ ላይ'), t: 'warn' }, ACTIVE: { n: n('Active', 'በሥራ ላይ'), t: 'good' }, EXPIRING: { n: n('Ending soon', 'በቅርቡ የሚያበቃ'), t: 'warn' }, EXPIRED: { n: n('Ended', 'ያበቃ'), t: 'bad' }, RENEWED: { n: n('Renewed', 'የታደሰ'), t: 'info' }, TERMINATED: { n: n('Terminated', 'የተቋረጠ'), t: 'plain' } };
export const HANDOVER: Named = { NOT_READY: { n: n('Not ready yet', 'ገና ዝግጁ አይደለም'), t: 'plain' }, READY: { n: n('Ready to send', 'ለመላክ ዝግጁ'), t: 'info' }, PENDING: { n: n('Waiting for Operations', 'ኦፕሬሽንን በመጠበቅ ላይ'), t: 'warn' }, RETURNED: { n: n('Sent back to Sales', 'ወደ ሽያጭ ተመልሷል'), t: 'bad' }, RUNNING: { n: n('Being set up', 'በመዘጋጀት ላይ'), t: 'info' }, FAILED: { n: n('Stopped by an error', 'በስህተት ቆሟል'), t: 'bad' }, ACCEPTED: { n: n('Accepted', 'ተቀባይነት አግኝቷል'), t: 'good' }, COMPLETED: { n: n('Finished', 'ተጠናቋል'), t: 'good' }, DONE: { n: n('Finished', 'ተጠናቋል'), t: 'good' } };
export const PROFORMA: Named = { DRAFT: { n: n('Draft', 'ረቂቅ'), t: 'plain' }, REVIEW: { n: n('Waiting for approval', 'ማጽደቅ በመጠበቅ ላይ'), t: 'warn' }, APPROVED: { n: n('Approved, not issued', 'የጸደቀ፣ ያልወጣ'), t: 'info' }, ISSUED: { n: n('Issued', 'የወጣ'), t: 'info' }, ACCEPTED: { n: n('Accepted', 'ተቀባይነት ያገኘ'), t: 'good' }, REJECTED: { n: n('Rejected', 'ያልተቀበሉት'), t: 'bad' }, EXPIRED: { n: n('Expired', 'ጊዜው ያለፈ'), t: 'warn' }, CONVERTED: { n: n('Became an agreement', 'ወደ ውል የተቀየረ'), t: 'good' }, CANCELLED: { n: n('Cancelled', 'የተሰረዘ'), t: 'plain' }, WITHDRAWN: { n: n('Replaced or withdrawn', 'የተተካ / የተመለሰ'), t: 'plain' } };
export const ISSUE_TYPE: Named = { COMPLAINT: { n: n('Complaint', 'ቅሬታ'), t: 'bad' }, FEEDBACK: { n: n('Feedback', 'አስተያየት'), t: 'info' }, REVIEW: { n: n('Service review', 'የአገልግሎት ግምገማ'), t: 'info' }, GROWTH: { n: n('Growth idea', 'የማደግ ሃሳብ'), t: 'good' } };
export const ISSUE_STATUS: Named = { OPEN: { n: n('Open', 'ክፍት'), t: 'warn' }, IN_PROGRESS: { n: n('Being handled', 'በሂደት ላይ'), t: 'info' }, RESOLVED: { n: n('Solved', 'የተፈታ'), t: 'good' } };
export const MAIL: Named = { QUEUED: { n: n('Waiting', 'በመጠበቅ ላይ'), t: 'plain' }, SENDING: { n: n('Sending', 'በመላክ ላይ'), t: 'info' }, SENT: { n: n('Sent', 'ተልኳል'), t: 'good' }, DELIVERED: { n: n('Delivered', 'ደርሷል'), t: 'good' }, BOUNCED: { n: n('Came back', 'ተመልሷል'), t: 'bad' }, COMPLAINED: { n: n('Marked as spam', 'እንደ ማስታወቂያ ተቆጥሯል'), t: 'bad' }, FAILED: { n: n('Not sent', 'አልተላከም'), t: 'bad' }, SKIPPED: { n: n('Skipped', 'ተዘልሏል'), t: 'plain' } };
export const CAMPAIGN: Named = { DRAFT: { n: n('Draft', 'ረቂቅ'), t: 'plain' }, PENDING_APPROVAL: { n: n('Waiting for approval', 'ማጽደቅ በመጠበቅ ላይ'), t: 'warn' }, APPROVED: { n: n('Approved', 'ጸድቋል'), t: 'good' }, SCHEDULED: { n: n('Scheduled', 'ጊዜ ተይዞለታል'), t: 'info' }, SENDING: { n: n('Sending', 'በመላክ ላይ'), t: 'info' }, PAUSED: { n: n('Paused', 'ቆሟል'), t: 'warn' }, DONE: { n: n('Finished', 'ተጠናቋል'), t: 'good' }, CANCELLED: { n: n('Cancelled', 'ተሰርዟል'), t: 'plain' } };
export const statusTone = (s: string): Tone => (s === 'CUSTOMER' ? 'good' : s === 'DO_NOT_CONTACT' ? 'bad' : s === 'PROSPECT' || s === 'QUALIFIED' ? 'info' : 'plain');
export const AGENT_NAMES: Record<string, { name: Bi; does: Bi }> = {
  QUALIFIER: { name: { en: 'Lead qualifier', am: 'ጥያቄ መርማሪ' }, does: { en: 'Gives new leads an owner, asks for missing facts, moves ready leads on.', am: 'ለአዲስ ጥያቄ ኃላፊ ይሰጣል፣ የጎደለ መረጃ ይጠይቃል፣ ዝግጁ የሆነውን ያሳልፋል።' } },
  FOLLOW_UP: { name: { en: 'Follow-up', am: 'ክትትል' }, does: { en: 'Writes a draft when a deal goes quiet. It never sends anything.', am: 'ስምምነት ዝም ሲል ረቂቅ ይጽፋል። ምንም አይልክም።' } },
  DEAL_RISK: { name: { en: 'Deal risk', am: 'የስምምነት ስጋት' }, does: { en: 'Spots stuck deals, passed dates and expired proformas.', am: 'የቆሙ ስምምነቶችን፣ ያለፉ ቀኖችን እና ጊዜ ያለፈባቸውን ፕሮፎርማዎች ይለያል።' } },
  QUOTE: { name: { en: 'Quote', am: 'ዋጋ ማቅረቢያ' }, does: { en: 'Prepares a proforma draft as soon as a deal has everything it needs.', am: 'ስምምነቱ የሚያስፈልገው ሲሟላ የፕሮፎርማ ረቂቅ ያዘጋጃል።' } },
  RENEWAL: { name: { en: 'Renewal & growth', am: 'እድሳት እና እድገት' }, does: { en: 'Watches agreement end dates and missing guards at client sites.', am: 'የውል ማብቂያ ቀኖችን እና በሳይቶች የጎደሉ ጥበቃዎችን ይከታተላል።' } },
  DATA_STEWARD: { name: { en: 'Data steward', am: 'መረጃ አስተካካይ' }, does: { en: 'Finds duplicates and links clients to their ERP records.', am: 'ድግግሞሾችን ያገኛል፣ ደንበኞችን ከሲስተሙ መዝገብ ጋር ያገናኛል።' } },
  AUTOMATION: { name: { en: 'Your rule', am: 'የእርስዎ ደንብ' }, does: { en: '', am: '' } },
};

import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../../lib/api';
import { useLang } from '../../i18n';

/** Types, API calls and small helpers shared by the Sales & CRM screens. */
export interface Bi { en: string; am: string }
export interface Stage { key: string; name: Bi; probability: number; slaDays: number; color: string; requires: string[] }
export interface Pipeline { _id: string; name: Bi; stages: Stage[]; proposalStage: string }
export interface Role { _id: string; roleCode: string; roleName: string; defaultMonthlyRate: number; multiplier: number; allowRateOverride: boolean; category: string }
export interface Field { key: string; label: string; entity: 'deal' | 'account'; type: 'text' | 'number' | 'date' | 'select' | 'yesno'; options: string[] }
export interface Setup { pipeline: Pipeline; owners: { _id: string; name: string }[]; roles: Role[]; fields: Field[]; ai: boolean; can: { write: boolean; deal: boolean; close: boolean; handoff: boolean; agent: boolean; archive: boolean; manage: boolean; quote: boolean } }
export interface Need { roleId: string; roleName: string; posts: number; multiplier: number; monthlyRate: number; headcount: number; manpower: boolean }
export interface Risk { key: string; level: 'HIGH' | 'MEDIUM'; text: Bi }
export interface Deal {
  _id: string; code: string; title: string; kind: 'NEW' | 'RENEWAL' | 'EXPANSION'; accountId: string; stage: string; stageName: Bi; stageColor: string; stageEnteredAt: string; status: 'OPEN' | 'WON' | 'LOST';
  ownerId?: string | null; ownerName: string; needs: Need[]; monthlyValue: number; contractMonths: number; value: number; siteName: string; siteAddress: string; expectedCloseDate?: string | null;
  nextStep: string; nextStepAt?: string | null; source: string; competitor: string; closedAt?: string | null; lostReason: string; lostNote: string; handoff?: { state: string; companyId?: string; siteId?: string } | null;
  custom: Record<string, unknown>; account: { _id: string; name: string; nameAm: string; status: string; language: 'en' | 'am'; proformaCompanyId?: string | null; companyId?: string | null } | null;
  chance: number; base: number; factors: { key: string; points: number; text: Bi }[]; risks: Risk[]; atRisk: boolean; facts: { daysInStage: number; daysSinceContact: number | null; ageDays: number; proforma: string; nextStep: string };
  proformas: { _id: string; number: string; status: string; grandTotal: number; validityDate: string }[];
}
export interface Contact { _id: string; name: string; position: string; phone: string; email: string; role: string; doNotContact: boolean; notes: string; strength: number }
export interface Activity { _id: string; type: string; subject: string; body: string; direction: string; channel: string; at: string; dueAt?: string | null; doneAt?: string | null; by: string; dealId?: string | null; accountId: string; contactId?: string | null; accountName?: string; createdBy?: { _id: string; firstName: string; lastName: string } | null }
export interface Draft extends Activity { contact: { name: string; phone: string; email: string } | null }
export interface Action { _id: string; agent: string; kind: string; risk: 'LOW' | 'MEDIUM' | 'HIGH'; status: string; auto: boolean; title: Bi; why: Bi; priority: number; dealId?: string | null; accountId?: string | null; accountName?: string; result: string; decidedAt?: string; decidedBy?: { firstName: string; lastName: string } | null }
export interface Health { score: number; reasons: { points: number; text: Bi }[]; company: { _id: string; name: string; code: string }; sites: { _id: string; name: string; code: string; status: string; agreed: number; actual: number; endsAt: string | null }[]; agreed: number; actual: number; short: number; endsAt: string | null; daysLeft: number | null; renewing: boolean }
export interface Account { _id: string; name: string; nameAm: string; industry: string; city: string; address: string; phone: string; email: string; website: string; tin: string; status: string; source: string; language: 'en' | 'am'; tags: string[]; ownerId?: string | null; proformaCompanyId?: string | null; companyId?: string | null; custom: Record<string, unknown> }
export interface Renewal { accountId: string; name: string; daysLeft: number; agreed: number; actual: number; score: number; renewing: boolean }
export interface MonthForecast { month: string; count: number; won: number; expected: number; low: number; high: number; best: number }

export const crm = {
  get: async <T,>(path: string, params?: Record<string, unknown>): Promise<T> => (await api.get(`/crm${path}`, { params })).data.data,
  post: async <T,>(path: string, body: unknown = {}): Promise<T> => (await api.post(`/crm${path}`, body)).data.data,
  put: async <T,>(path: string, body: unknown = {}): Promise<T> => (await api.put(`/crm${path}`, body)).data.data,
  del: async (path: string): Promise<void> => { await api.delete(`/crm${path}`); },
};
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
    const tick = async () => { if (document.hidden) return; try { const { at } = await crm.get<{ at: number }>('/pulse'); if (stop) return; if (last.current && at > last.current) void reload(); last.current = at; } catch { /* the next tick tries again */ } };
    void tick(); const id = setInterval(tick, 15_000);
    return () => { stop = true; clearInterval(id); };
  }, [reload]);
  return { data, setData, error, reload };
}

export const SOURCES = ['Website', 'Referral', 'Phone call', 'Walk-in', 'Tender', 'Social media', 'Existing client', 'Cold call'];
export const LOST_REASONS: Bi[] = [{ en: 'Price', am: 'ዋጋ' }, { en: 'Chose a competitor', am: 'ሌላ ድርጅት መረጠ' }, { en: 'No budget', am: 'በጀት የለም' }, { en: 'Could not staff it', am: 'ጥበቃ ማቅረብ አልተቻለም' }, { en: 'No answer', am: 'ምላሽ የለም' }, { en: 'Project cancelled', am: 'ፕሮጀክቱ ተሰርዟል' }];
export const ROLE_NAMES: Record<string, Bi> = { UNKNOWN: { en: 'Role not known', am: 'ሚና አይታወቅም' }, DECISION_MAKER: { en: 'Decision maker', am: 'ውሳኔ ሰጪ' }, CHAMPION: { en: 'Supports us', am: 'ደጋፊ' }, INFLUENCER: { en: 'Influencer', am: 'ተጽዕኖ ፈጣሪ' }, FINANCE: { en: 'Finance', am: 'ፋይናንስ' }, USER: { en: 'Site contact', am: 'የሳይት ተጠሪ' }, BLOCKER: { en: 'Against us', am: 'ተቃዋሚ' } };
export const STATUS_NAMES: Record<string, Bi> = { PROSPECT: { en: 'Prospect', am: 'ዕጩ ደንበኛ' }, CUSTOMER: { en: 'Client', am: 'ደንበኛ' }, FORMER: { en: 'Former', am: 'የቀድሞ' } };
export const KIND_NAMES: Record<string, Bi> = { NEW: { en: 'New', am: 'አዲስ' }, RENEWAL: { en: 'Renewal', am: 'እድሳት' }, EXPANSION: { en: 'More sites', am: 'ተጨማሪ ሳይት' } };
export const AGENT_NAMES: Record<string, { name: Bi; does: Bi }> = {
  QUALIFIER: { name: { en: 'Lead qualifier', am: 'ጥያቄ መርማሪ' }, does: { en: 'Gives new leads an owner, asks for missing facts, moves ready leads on.', am: 'ለአዲስ ጥያቄ ኃላፊ ይሰጣል፣ የጎደለ መረጃ ይጠይቃል፣ ዝግጁ የሆነውን ያሳልፋል።' } },
  FOLLOW_UP: { name: { en: 'Follow-up', am: 'ክትትል' }, does: { en: 'Writes a draft when a deal goes quiet. It never sends anything.', am: 'ስምምነት ዝም ሲል ረቂቅ ይጽፋል። ምንም አይልክም።' } },
  DEAL_RISK: { name: { en: 'Deal risk', am: 'የስምምነት ስጋት' }, does: { en: 'Spots stuck deals, passed dates and expired proformas.', am: 'የቆሙ ስምምነቶችን፣ ያለፉ ቀኖችን እና ጊዜ ያለፈባቸውን ፕሮፎርማዎች ይለያል።' } },
  QUOTE: { name: { en: 'Quote', am: 'ዋጋ ማቅረቢያ' }, does: { en: 'Prepares a proforma draft as soon as a deal has everything it needs.', am: 'ስምምነቱ የሚያስፈልገው ሲሟላ የፕሮፎርማ ረቂቅ ያዘጋጃል።' } },
  RENEWAL: { name: { en: 'Renewal & growth', am: 'እድሳት እና እድገት' }, does: { en: 'Watches agreement end dates and missing guards at client sites.', am: 'የውል ማብቂያ ቀኖችን እና በሳይቶች የጎደሉ ጥበቃዎችን ይከታተላል።' } },
  DATA_STEWARD: { name: { en: 'Data steward', am: 'መረጃ አስተካካይ' }, does: { en: 'Finds duplicates and links clients to their ERP records.', am: 'ድግግሞሾችን ያገኛል፣ ደንበኞችን ከሲስተሙ መዝገብ ጋር ያገናኛል።' } },
  AUTOMATION: { name: { en: 'Your rule', am: 'የእርስዎ ደንብ' }, does: { en: '', am: '' } },
};

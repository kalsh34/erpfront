import api from '../../lib/api';

export type SosStatus = 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED' | 'CANCELLED';
export type SosReason = 'MEDICAL' | 'INTRUDER' | 'FIRE' | 'ASSAULT' | 'OTHER';

export const SOS_REASONS: SosReason[] = ['MEDICAL', 'INTRUDER', 'FIRE', 'ASSAULT', 'OTHER'];

export const SOS_REASON_KEY: Record<SosReason, string> = {
  MEDICAL: 'sosReasonMedical',
  INTRUDER: 'sosReasonIntruder',
  FIRE: 'sosReasonFire',
  ASSAULT: 'sosReasonAssault',
  OTHER: 'sosReasonOther',
};

export interface SosSiteRef {
  _id: string;
  siteName: string;
  siteCode?: string;
  location?: string;
}

export interface SosGuardRef {
  _id: string;
  employeeCode?: string;
  firstName?: string;
  middleName?: string;
  lastName?: string;
  phone?: string;
}

export interface SosActorRef {
  _id: string;
  firstName?: string;
  lastName?: string;
}

export interface SosAlertRow {
  _id: string;
  date: string;
  raisedAt: string;
  reason: SosReason;
  note?: string;
  status: SosStatus;
  employeeId?: SosGuardRef | null;
  siteId?: SosSiteRef | null;
  acknowledgedAt?: string;
  acknowledgedBy?: SosActorRef | null;
  resolvedAt?: string;
  resolvedBy?: SosActorRef | null;
  resolutionNote?: string;
}

export interface SosSummary {
  open: number;
  acknowledged: number;
  active: number;
  resolvedToday: number;
  avgAckSeconds: number | null;
  oldestOpenAt: string | null;
}

export async function raiseSos(reason: SosReason, note?: string): Promise<SosAlertRow> {
  const res = await api.post('/sos', { reason, note: note?.trim() || undefined });
  return res.data.data;
}

export async function fetchMySos(): Promise<{ active: SosAlertRow | null; recent: SosAlertRow[] }> {
  const res = await api.get('/sos/mine');
  return res.data.data;
}

export async function cancelSos(id: string): Promise<SosAlertRow> {
  const res = await api.post(`/sos/${id}/cancel`);
  return res.data.data;
}

export async function fetchSosAlerts(params: {
  status?: string;
  siteId?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}): Promise<{ items: SosAlertRow[]; page: number; total: number; totalPages: number }> {
  const res = await api.get('/sos', { params });
  return res.data.data;
}

export async function fetchSosSummary(): Promise<SosSummary> {
  const res = await api.get('/sos/summary');
  return res.data.data;
}

export async function acknowledgeSos(id: string): Promise<SosAlertRow> {
  const res = await api.post(`/sos/${id}/acknowledge`);
  return res.data.data;
}

export async function resolveSos(id: string, note?: string): Promise<SosAlertRow> {
  const res = await api.post(`/sos/${id}/resolve`, { note: note?.trim() || undefined });
  return res.data.data;
}

export const fullGuardName = (g?: SosGuardRef | null) =>
  g ? [g.firstName, g.middleName, g.lastName].filter(Boolean).join(' ') : '—';

export const fmtTime = (iso?: string) =>
  iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—';

export function elapsedLabel(iso?: string | null): string {
  if (!iso) return '—';
  const ms = Math.max(0, Date.now() - new Date(iso).getTime());
  const min = Math.floor(ms / 60_000);
  if (min < 1) return '<1m';
  if (min < 60) return `${min}m`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h ${String(min % 60).padStart(2, '0')}m`;
  return `${Math.floor(h / 24)}d ${h % 24}h`;
}

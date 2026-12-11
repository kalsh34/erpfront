import { useCallback, useEffect, useState } from 'react';
import { Printer } from 'lucide-react';
import api from '../../lib/api';
import { Badge, Button, LoadingSpinner, Modal } from '../../components/ui';
import { fullName } from '../../lib/personName';
import { useT } from '../../i18n';

interface ReportGuard {
  _id: string;
  employeeCode: string;
  firstName: string;
  middleName?: string;
  lastName: string;
}

interface ReportExtraSite {
  siteId: string;
  siteName: string;
  otHours: number;

}

interface ReportWorker {
  guard: ReportGuard;
  role: string;
  sundayHours: number;
  normalHours: number;
  otHours: number;

  extraSites: ReportExtraSite[];
  extraOtHours: number;
  totalOtHours: number;
}

interface ReportSite {
  siteId: string | null;
  siteName: string;
  siteCode: string;
  workers: ReportWorker[];
  totals: { normalHours: number; sundayHours: number; otHours: number; extraOtHours: number; totalOtHours: number };
}

interface Report {
  periodKey: string;
  year: number;
  month: number;
  sites: ReportSite[];
}

interface Props {
  open: boolean;
  onClose: () => void;
  year: number;
  month: number;
  /** Restrict the sheet to one site; undefined = every site. */
  siteId?: string;
  periodLabel: string;
}

const fmtHours = (n?: number | null) => (n ? String(Math.round(n * 100) / 100) : '—');

/** Every hour the guard worked: normal + Sunday + OT at the primary site + OT at other sites. */
const workedHours = (w: ReportWorker) =>
  w.normalHours + w.sundayHours + w.otHours + w.extraOtHours;

const siteWorkedHours = (s: ReportSite) =>
  s.totals.normalHours + s.totals.sundayHours + s.totals.otHours + s.totals.extraOtHours;

const esc = (value: string) =>
  value.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));

const REPORT_CSS = `
  body { font-family: 'Segoe UI', Arial, sans-serif; margin: 18px; color: #111; }
  h1 { font-size: 16px; margin: 0; }
  .sub { color: #666; font-size: 11px; margin: 2px 0 14px; }
  section { margin-bottom: 18px; page-break-inside: avoid; }
  h2 { font-size: 13px; margin: 0 0 6px; border-bottom: 1px solid #333; padding-bottom: 3px; page-break-after: avoid; }
  h2 .code { font-weight: 400; color: #666; font-size: 11px; }
  table { border-collapse: collapse; width: 100%; }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; }
  th { background: #f1f5f9; font-size: 10px; text-transform: uppercase; letter-spacing: .03em; text-align: left; padding: 5px 6px; border: 1px solid #cbd5e1; }
  td { font-size: 11px; padding: 4px 6px; border: 1px solid #cbd5e1; vertical-align: top; }
  td.c { text-align: center; width: 24px; }
  td.n { text-align: right; font-variant-numeric: tabular-nums; }
  td.mono { font-family: ui-monospace, SFMono-Regular, monospace; font-size: 10px; }
  td .note { display: inline; margin-top: 0; }
  .xs { display: flex; justify-content: space-between; gap: 8px; white-space: nowrap; }
  .xs span { overflow: hidden; text-overflow: ellipsis; }
  .xs b { flex: none; }
  tr.total td { font-weight: 700; background: #f8fafc; }
  .note { font-size: 10px; color: #666; margin-top: 4px; }
  .sign { display: flex; justify-content: space-between; margin-top: 14px; font-size: 11px; color: #333; }
  @page { size: A4 portrait; margin: 12mm 10mm; }
  @media print { body { margin: 0; } }
`;

/**
 * MONTHLY HOURS SHEET — the on-screen and printed form the sites sign.
 *
 * Grouped by PRIMARY site: its fixed workers with normal / Sunday / OT hours
 * worked there, then the extra OT each of them worked at other sites (named),
 * which payroll pays at that other site's OT rate.
 */
export function MonthlyHoursReportModal({ open, onClose, year, month, siteId, periodLabel }: Props) {
  const t = useT();
  const [data, setData] = useState<Report | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!open) return;
    setLoading(true);
    setError(null);
    try {
      const qs = `year=${year}&month=${month}${siteId ? `&siteId=${siteId}` : ''}`;
      const res = await api.get(`/attendance/monthly-sheet/report?${qs}`);
      setData(res.data.data);
    } catch (e: any) {
      setData(null);
      setError(e?.response?.data?.message || e?.message || 'Failed to load the sheet');
    } finally {
      setLoading(false);
    }
  }, [open, year, month, siteId]);

  useEffect(() => { load(); }, [load]);

  const print = () => {
    if (!data) return;
    const win = window.open('', '_blank', 'width=900,height=1000');
    if (!win) return;

    const sections = data.sites.map((site) => {
      const rows = site.workers.map((w, i) => `
        <tr>
          <td class="c">${i + 1}</td>
          <td class="mono">${esc(w.guard.employeeCode || '')}</td>
          <td>${esc(fullName(w.guard))}${w.role === 'SUPERVISOR' ? ` <span class="note">(${esc(t('gpRoleSupervisor'))})</span>` : ''}</td>
          <td class="n">${fmtHours(w.normalHours)}</td>
          <td class="n">${fmtHours(w.sundayHours)}</td>
          <td class="n">${fmtHours(w.otHours)}</td>
          <td>${w.extraSites.length
            ? w.extraSites
                .map((s) => `<div class="xs"><span>${esc(s.siteName)}</span><b>${fmtHours(s.otHours)}</b></div>`)
                .join('')
            : '—'}</td>
          <td class="n">${fmtHours(w.totalOtHours)}</td>
          <td class="n">${fmtHours(workedHours(w))}</td>
        </tr>`).join('');

      return `<section>
        <h2>${esc(site.siteName)}${site.siteCode ? ` <span class="code">(${esc(site.siteCode)})</span>` : ''}</h2>
        <table>
          <thead>
            <tr>
              <th style="width:24px">#</th>
              <th style="width:66px">${esc(t('codeCol'))}</th>
              <th>${esc(t('attendanceGuard'))}</th>
              <th style="width:52px;text-align:right">${esc(t('attendanceColNormalHours'))}</th>
              <th style="width:44px;text-align:right">${esc(t('attendanceColSundayHours'))}</th>
              <th style="width:40px;text-align:right">${esc(t('attendanceColOtHours'))}</th>
              <th style="width:25%">${esc(t('attendanceReportExtraOt'))}</th>
              <th style="width:46px;text-align:right">${esc(t('attendanceReportTotalOt'))}</th>
              <th style="width:46px;text-align:right">${esc(t('attendanceReportTotalHours'))}</th>
            </tr>
          </thead>
          <tbody>${rows || `<tr><td colspan="9" class="c">${esc(t('attendanceReportEmpty'))}</td></tr>`}</tbody>
          <tfoot>
            <tr class="total">
              <td colspan="3">${esc(t('attendanceReportTotals'))}</td>
              <td class="n">${fmtHours(site.totals.normalHours)}</td>
              <td class="n">${fmtHours(site.totals.sundayHours)}</td>
              <td class="n">${fmtHours(site.totals.otHours)}</td>
              <td class="n">${fmtHours(site.totals.extraOtHours)}</td>
              <td class="n">${fmtHours(site.totals.totalOtHours)}</td>
              <td class="n">${fmtHours(siteWorkedHours(site))}</td>
            </tr>
          </tfoot>
        </table>
        <div class="sign"><span>${esc(t('attendanceReportSignature'))}</span></div>
      </section>`;
    }).join('');

    win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(t('attendanceReportTitle'))} ${esc(periodLabel)}</title>
      <style>${REPORT_CSS}</style></head><body>
      <h1>${esc(t('attendanceReportTitle'))} — ${esc(periodLabel)}</h1>
      <div class="sub">${esc(t('attendanceReportSubtitle'))} · ${esc(new Date().toLocaleString())}</div>
      ${sections || `<p class="note">${esc(t('attendanceReportEmpty'))}</p>`}
      <script>window.onload = function(){ window.print(); };</script>
      </body></html>`);
    win.document.close();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={t('attendanceReportTitle')}
      subtitle={periodLabel}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>{t('close')}</Button>
          <Button onClick={print} disabled={!data || data.sites.length === 0}>
            <Printer size={15} />
            {t('attendancePrintSheet')}
          </Button>
        </div>
      }
    >
      {loading && <LoadingSpinner />}
      {!loading && error && <p className="text-sm text-danger">{error}</p>}
      {!loading && !error && data && data.sites.length === 0 && (
        <p className="text-sm text-muted">{t('attendanceReportEmpty')}</p>
      )}
      {!loading && !error && data && data.sites.map((site) => (
        <div key={site.siteId || 'unassigned'} className="mb-6 last:mb-0">
          <div className="mb-2 flex flex-wrap items-center gap-2 border-b border-line pb-1.5">
            <h3 className="text-sm font-semibold text-ink">{site.siteName}</h3>
            {site.siteCode && <span className="font-mono text-xs text-subtext">{site.siteCode}</span>}
            <Badge variant="info">{site.workers.length}</Badge>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-line bg-subtle text-left uppercase tracking-wide text-subtext">
                  <th className="px-2 py-2 w-8">#</th>
                  <th className="px-2 py-2">{t('attendanceGuard')}</th>
                  <th className="px-2 py-2 text-right">{t('attendanceColNormalHours')}</th>
                  <th className="px-2 py-2 text-right">{t('attendanceColSundayHours')}</th>
                  <th className="px-2 py-2 text-right">{t('attendanceColOtHours')}</th>
                  <th className="px-2 py-2">{t('attendanceReportExtraOt')}</th>
                  <th className="px-2 py-2 text-right">{t('attendanceReportTotalOt')}</th>
                  <th className="px-2 py-2 text-right">{t('attendanceReportTotalHours')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {site.workers.map((w, i) => (
                  <tr key={w.guard._id} className="align-top">
                    <td className="px-2 py-2 text-subtext tabular-nums">{i + 1}</td>
                    <td className="px-2 py-2">
                      <span className="font-medium text-ink">{fullName(w.guard)}</span>
                      <span className="ml-1.5 font-mono text-[10px] text-subtext">{w.guard.employeeCode}</span>
                      {w.role === 'SUPERVISOR' && <Badge variant="warning">{t('gpRoleSupervisor')}</Badge>}
                    </td>
                    <td className="px-2 py-2 text-right tabular-nums">{fmtHours(w.normalHours)}</td>
                    <td className="px-2 py-2 text-right tabular-nums text-info">{fmtHours(w.sundayHours)}</td>
                    <td className="px-2 py-2 text-right tabular-nums text-sky-600">{fmtHours(w.otHours)}</td>
                    <td className="px-2 py-2">
                      {w.extraSites.length === 0 ? (
                        <span className="text-subtext">—</span>
                      ) : (
                        <ul className="space-y-0.5">
                          {w.extraSites.map((s) => (
                            <li key={s.siteId} className="flex items-center justify-between gap-2">
                              <span className="text-muted">{s.siteName}</span>
                              <span className="font-medium text-ink tabular-nums">{fmtHours(s.otHours)}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                    <td className="px-2 py-2 text-right font-semibold tabular-nums text-ink">{fmtHours(w.totalOtHours)}</td>
                    <td className="px-2 py-2 text-right font-semibold tabular-nums text-ink">{fmtHours(workedHours(w))}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-line bg-subtle font-semibold text-ink">
                  <td className="px-2 py-2" colSpan={2}>{t('attendanceReportTotals')}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{fmtHours(site.totals.normalHours)}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{fmtHours(site.totals.sundayHours)}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{fmtHours(site.totals.otHours)}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{fmtHours(site.totals.extraOtHours)}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{fmtHours(site.totals.totalOtHours)}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{fmtHours(siteWorkedHours(site))}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      ))}
    </Modal>
  );
}

export default MonthlyHoursReportModal;

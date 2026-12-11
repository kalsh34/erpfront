import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Siren } from 'lucide-react';
import { useT, DictKey } from '../../i18n';
import { useAuthStore, can } from '../../stores/authStore';
import { PERMISSIONS } from '../../types';
import { SosAlertRow, SOS_REASON_KEY, fetchSosAlerts, fullGuardName, fmtTime } from './sosApi';

/** Site detail: where the SOS was pressed from, when this site has a live alert. */
export default function SiteSosBanner({ siteId }: { siteId: string }) {
  const t = useT();
  const { user } = useAuthStore();
  const allowed = can(user?.permissions, PERMISSIONS.SOS_READ);
  const [alert, setAlert] = useState<SosAlertRow | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await fetchSosAlerts({ status: 'active', siteId, limit: 1 });
      setAlert(data.items[0] || null);
    } catch {
      // Keep the site page usable.
    }
  }, [siteId]);

  useEffect(() => {
    if (!allowed) return;
    load();
    const interval = setInterval(load, 30_000);
    return () => clearInterval(interval);
  }, [allowed, load]);

  if (!allowed || !alert) return null;

  return (
    <Link
      to="/sos"
      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-red-600 text-white px-4 py-3 hover:bg-red-700 transition-colors"
    >
      <Siren className="w-5 h-5" />
      <span className="text-sm font-bold">{t('sosSiteActive')}</span>
      <span className="text-xs text-red-100">
        {fullGuardName(alert.employeeId)} · {fmtTime(alert.raisedAt)} · {t(SOS_REASON_KEY[alert.reason] as DictKey)}
      </span>
      <span className="ml-auto text-xs font-semibold">{t('sosView')}</span>
    </Link>
  );
}

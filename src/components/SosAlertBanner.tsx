import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Siren, ChevronRight, Volume2, VolumeX } from 'lucide-react';
import { useT } from '../i18n';
import { useAuthStore, can } from '../stores/authStore';
import { PERMISSIONS } from '../types';
import { SosAlertRow, fetchSosAlerts, elapsedLabel } from '../features/sos/sosApi';
import {
  isSosSoundOn, setSosSoundOn, primeSosAudioOnFirstGesture,
  playSosAlarm, unlockSosAudio,
} from '../features/sos/sosAlarm';

// The siren itself runs 8s; re-ring roughly every 15s while a guard still waits.
const ALARM_REMIND_MS = 15_000;

/**
 * Red strip shown across the Operations module while guards are waiting for
 * help. Rings an alarm for new SOS alerts and repeats it until acknowledged
 * (muteable), polling the alerts endpoint because this app has no websocket.
 */
export function SosAlertBanner() {
  const t = useT();
  const { user } = useAuthStore();
  const allowed = can(user?.permissions, PERMISSIONS.SOS_READ);
  const [items, setItems] = useState<SosAlertRow[]>([]);
  const [soundOn, setSoundOnState] = useState(isSosSoundOn);
  const [blocked, setBlocked] = useState(false);
  const [seen] = useState<Set<string>>(() => new Set());
  const lastAlarmRef = useRef(0);

  useEffect(() => {
    primeSosAudioOnFirstGesture();
  }, []);

  // Keep the mute preference in sync when another tab changes it.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => { if (e.key === 'vital-sos-sound') setSoundOnState(isSosSoundOn()); };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const load = useCallback(async () => {
    try {
      const data = await fetchSosAlerts({ status: 'active', limit: 50 });
      const open = data.items.filter((a) => a.status === 'OPEN');
      setItems(open);

      const now = Date.now();
      const fresh = open.filter((a) => !seen.has(a._id));
      open.forEach((a) => seen.add(a._id));

      if (!soundOn) return;
      const shouldRing = (fresh.length > 0 && now - lastAlarmRef.current > 4_000) || (open.length > 0 && now - lastAlarmRef.current > ALARM_REMIND_MS);
      if (!shouldRing) return;
      lastAlarmRef.current = now;
      const rang = playSosAlarm();
      setBlocked(!rang);
    } catch {
      // A banner must never break the page.
    }
  }, [seen, soundOn]);

  useEffect(() => {
    if (!allowed) return;
    load();
    const interval = setInterval(load, 8_000);
    return () => clearInterval(interval);
  }, [allowed, load]);

  const toggleSound = async () => {
    const next = !soundOn;
    setSoundOnState(next);
    setSosSoundOn(next);
    if (!next) return;
    // This click is a user gesture: unlock audio and play a test chime.
    const ok = await unlockSosAudio();
    setBlocked(!ok);
    if (ok) playSosAlarm();
  };

  if (!allowed || items.length === 0) return null;

  const oldest = items.reduce<string | null>(
    (min, a) => (!min || new Date(a.raisedAt) < new Date(min) ? a.raisedAt : min),
    null
  );

  return (
    <div className="flex items-center gap-2 px-4 sm:px-6 md:px-8 py-2.5 bg-red-600 text-white">
      <Link to="/sos" className="flex flex-1 min-w-0 items-center gap-3 hover:text-red-50">
        <Siren className="w-4 h-4 flex-shrink-0 animate-pulse" />
        <span className="text-xs font-bold uppercase tracking-wide truncate">
          {items.length === 1 ? t('sosBannerOne') : t('sosBannerMany', { count: items.length })}
        </span>
        <span className="text-xs text-red-100 hidden sm:inline">
          {t('sosBannerOldest', { elapsed: elapsedLabel(oldest) })}
        </span>
        <span className="ml-auto text-xs font-semibold flex items-center gap-1 flex-shrink-0">
          {t('sosView')}
          <ChevronRight className="w-4 h-4" />
        </span>
      </Link>

      <button
        onClick={toggleSound}
        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold flex-shrink-0 ${
          soundOn && !blocked ? 'bg-white/20 hover:bg-white/30' : 'bg-white text-red-700 hover:bg-red-50'
        }`}
        title={blocked && soundOn ? t('sosSoundBlocked') : soundOn ? t('sosSoundOn') : t('sosSoundOff')}
      >
        {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        <span className="hidden md:inline">
          {blocked && soundOn ? t('sosSoundEnable') : soundOn ? t('sosSoundOn') : t('sosSoundOff')}
        </span>
      </button>
    </div>
  );
}

/**
 * SOS alarm sound for the Operations console.
 *
 * Browsers refuse to start audio until the user has interacted with the page,
 * so the context is created lazily and resumed on the first click/keypress
 * (see primeSosAudioOnFirstGesture). The alarm itself is synthesised with the
 * Web Audio API — no audio file to load or cache.
 */

const SOUND_KEY = 'vital-sos-sound';

/** How long one alarm rings, in milliseconds. */
const ALARM_MS = 8_000;
/** One up-and-down wail of the siren, in seconds. */
const WAIL_S = 1.1;

let ctx: AudioContext | null = null;
let unlocked = false;
let ringUntil = 0;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext || (window as any).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) ctx = new Ctor();
  return ctx;
}

/** Resume the audio context (must be called from a user gesture). */
export async function unlockSosAudio(): Promise<boolean> {
  const c = getCtx();
  if (!c) return false;
  try {
    if (c.state === 'suspended') await c.resume();
    unlocked = c.state === 'running';
  } catch {
    unlocked = false;
  }
  return unlocked;
}

export function isSosAudioUnlocked(): boolean {
  return unlocked;
}

/**
 * Resume audio on the first pointer/key interaction anywhere in the app, so a
 * later SOS can ring without the user having to click anything.
 */
export function primeSosAudioOnFirstGesture(): void {
  if (typeof window === 'undefined') return;
  const handler = () => {
    unlockSosAudio();
    window.removeEventListener('pointerdown', handler);
    window.removeEventListener('keydown', handler);
  };
  window.addEventListener('pointerdown', handler);
  window.addEventListener('keydown', handler);
}

export function isSosSoundOn(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setSosSoundOn(on: boolean): void {
  try {
    localStorage.setItem(SOUND_KEY, on ? 'on' : 'off');
  } catch {
    // Storage can be blocked; the in-memory state still applies for this page.
  }
}

/** One long siren: repeated up/down wails with a pulsing gain envelope. */
function ring(c: AudioContext, seconds: number): void {
  const start = c.currentTime + 0.02;
  const end = start + seconds;

  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'square';

  for (let t = start; t < end; t += WAIL_S) {
    const cycleEnd = Math.min(t + WAIL_S, end);
    const len = cycleEnd - t;
    osc.frequency.setValueAtTime(940, t);
    osc.frequency.linearRampToValueAtTime(620, t + len / 2);
    osc.frequency.linearRampToValueAtTime(940, cycleEnd);

    // Pulse per wail so it reads as a siren, not a flat tone.
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.26, t + Math.min(0.06, len * 0.2));
    if (len > 0.4) gain.gain.setValueAtTime(0.26, cycleEnd - 0.12);
    gain.gain.exponentialRampToValueAtTime(0.0001, cycleEnd - 0.01);
  }

  osc.connect(gain).connect(c.destination);
  osc.start(start);
  osc.stop(end + 0.05);
}

/**
 * Ring the alarm (8 seconds) unless it is already ringing. Returns false when
 * the browser has not allowed audio yet (the UI offers a tap-to-enable control).
 */
export function playSosAlarm(): boolean {
  const c = getCtx();
  if (!c) return false;
  if (c.state === 'suspended') {
    // No user gesture yet — try anyway; the caller shows the enable prompt.
    void c.resume().then(() => { unlocked = c.state === 'running'; }).catch(() => {});
  }
  if (c.state !== 'running' || !unlocked) return false;
  if (Date.now() < ringUntil) return true;
  ring(c, ALARM_MS / 1000);
  ringUntil = Date.now() + ALARM_MS;
  return true;
}

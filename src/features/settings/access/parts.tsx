import type { ReactNode } from 'react';
import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Eye, EyeOff, RefreshCw, X } from 'lucide-react';
import { useT } from '../../../i18n';
import { UserRole } from '../../../types';
import { newPassword, ROLE_LABEL_KEY, useL, type Kind } from './model';

const TONE = {
  plain: 'bg-subtle text-muted border-line',
  good: 'bg-success-subtle text-success-text border-success-line',
  warn: 'bg-warning-subtle text-warning-text border-warning-line',
  bad: 'bg-danger-subtle text-danger-text border-danger-line',
  info: 'bg-info-subtle text-info-text border-info-line',
};
export type Tone = keyof typeof TONE;
export function Chip({ tone = 'plain', title, children }: { tone?: Tone; title?: string; children: ReactNode }) {
  return <span title={title} className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${TONE[tone]}`}>{children}</span>;
}

/** Messages that must not be missed: what went wrong, or what was done. */
export function Notice({ tone, children, onClose }: { tone: 'good' | 'warn' | 'bad' | 'info'; children: ReactNode; onClose?: () => void }) {
  const L = useL();
  const Icon = tone === 'good' ? CheckCircle2 : AlertTriangle;
  return (
    <div role={tone === 'bad' ? 'alert' : 'status'} className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${TONE[tone]}`}>
      <Icon className="w-4 h-4 mt-0.5 shrink-0" />
      <div className="flex-1 min-w-0">{children}</div>
      {onClose && <button type="button" onClick={onClose} aria-label={L('Close message', 'መልዕክቱን ዝጋ')}><X className="w-4 h-4" /></button>}
    </div>
  );
}

export function useRoleName() {
  const t = useT();
  return (role: string) => (ROLE_LABEL_KEY[role] ? t(ROLE_LABEL_KEY[role]) : role);
}
export function RoleChip({ role }: { role: string }) {
  const name = useRoleName();
  return <Chip tone={role === UserRole.SUPER_ADMIN ? 'info' : 'plain'}>{name(role)}</Chip>;
}

export function KindChip({ kind }: { kind: Kind }) {
  const L = useL();
  const KIND: Record<Kind, [Tone, string]> = {
    view: ['info', L('View', 'ማየት')],
    work: ['plain', L('Work', 'ስራ')],
    approve: ['warn', L('Approve', 'ማጽደቅ')],
    remove: ['bad', L('Delete', 'መሰረዝ')],
    setup: ['good', L('Settings', 'ቅንብር')],
  };
  return <Chip tone={KIND[kind][0]}>{KIND[kind][1]}</Chip>;
}

export function Switch({ on, onChange, label, disabled }: { on: boolean; onChange: (on: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} title={label} disabled={disabled} onClick={() => onChange(!on)}
      className={`relative w-11 h-6 rounded-full transition-colors shrink-0 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:ring-2 focus-visible:ring-primary-600/40 ${on ? 'bg-primary-600' : 'bg-line'}`}>
      <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-5' : ''}`} />
    </button>
  );
}

export function Spinner({ text }: { text: string }) {
  return (
    <div className="py-16 flex items-center justify-center gap-2 text-sm text-muted" role="status">
      <div className="w-5 h-5 border-2 border-primary-200 border-t-primary-600 rounded-full animate-spin" />{text}
    </div>
  );
}

/** The administrator has to pass the password on, so it can be shown and made up here. */
export function PasswordField({ value, onChange, id }: { value: string; onChange: (v: string) => void; id: string }) {
  const L = useL();
  const [show, setShow] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="v-label v-label--required">{L('Password', 'የይለፍ ቃል')}</label>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <input id={id} type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} required minLength={8} autoComplete="new-password" className="v-input !pr-10" />
          <button type="button" onClick={() => setShow(!show)} aria-label={show ? L('Hide the password', 'የይለፍ ቃሉን ደብቅ') : L('Show the password', 'የይለፍ ቃሉን አሳይ')} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink">
            {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
        <button type="button" onClick={() => { onChange(newPassword()); setShow(true); }} className="px-3 rounded-lg border border-line text-xs font-medium text-ink hover:bg-subtle inline-flex items-center gap-1.5 whitespace-nowrap">
          <RefreshCw className="w-3.5 h-3.5" />{L('Make one', 'አዘጋጅልኝ')}
        </button>
      </div>
      <p className="mt-1 text-xs text-muted">{L('At least 8 characters. It is not shown again after saving, so pass it on now.', 'ቢያንስ 8 ፊደላት። ከተቀመጠ በኋላ ተመልሶ አይታይም፣ አሁን ለሰውየው ያሳውቁ።')}</p>
    </div>
  );
}

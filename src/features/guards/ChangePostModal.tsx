import { useEffect, useState } from 'react';
import api from '../../lib/api';
import { Button, Modal, PeriodRangeHint, Select, calendarDateText } from '../../components/ui';
import { useLang, useT } from '../../i18n';
import { useUIStore } from '../../stores/uiStore';

/** Posts a guard can hold; each one has its own pay tier in site compensation. */
type Role = 'GUARD' | 'SITE_LEADER' | 'SHIFT_LEADER' | 'SUPERVISOR';
const POSTS: Role[] = ['GUARD', 'SITE_LEADER', 'SHIFT_LEADER', 'SUPERVISOR'];

interface AssignmentLike {
  _id: string;
  role?: string | null;
  effectiveFrom: string;
}

/** First day of NEXT month as YYYY-MM (the only safe default for a post change). */
const firstOfNextMonth = () => {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`;
};

/**
 * CHANGE POST AT SITE — normal guard ⇄ site leader, effective from the 1st of a
 * month. Payroll prices the month from the tier the role selects, so the server
 * splits the assignment interval (old role ends the day before) and audits it.
 */
export function ChangePostModal({
  open,
  assignment,
  siteName,
  onClose,
  onSaved,
}: {
  open: boolean;
  assignment: AssignmentLike | null;
  siteName?: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const t = useT();
  const lang = useLang();
  const calendar = useUIStore((s) => s.calendar);
  const currentRole: Role = (POSTS as string[]).includes(assignment?.role || '') ? assignment!.role as Role : 'GUARD';
  const [role, setRole] = useState<Role>(currentRole === 'GUARD' ? 'SITE_LEADER' : 'GUARD');
  const [month, setMonth] = useState(firstOfNextMonth());
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setRole(currentRole === 'GUARD' ? 'SITE_LEADER' : 'GUARD');
    setMonth(firstOfNextMonth());
    setReason('');
    setError('');
    // Re-seed whenever a different assignment is opened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, assignment?._id]);

  const roleLabel = (r: Role) => {
    switch (r) {
      case 'SITE_LEADER': return t('gpRoleSiteLeader');
      case 'SHIFT_LEADER': return t('gpRoleShiftLeader');
      case 'SUPERVISOR': return t('gpRoleSupervisor');
      default: return t('gpRoleGuard');
    }
  };

  const save = async () => {
    if (!assignment) return;
    setSaving(true);
    setError('');
    try {
      const res = await api.put(`/guards/site-assignment/${assignment._id}/role`, {
        role,
        effectiveFrom: `${month}-01`,
        reason: reason.trim(),
      });
      onSaved(res.data.data?.warning || t('cpSaved'));
    } catch (e: any) {
      setError(e.response?.data?.message || 'The post change could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={t('cpTitle')} size="md">
      <div className="space-y-3">
        <p className="text-sm text-muted">
          {siteName ? <b className="text-ink">{siteName}</b> : null}
          {' · '}
          {t('cpCurrentPost')}: <b className="text-ink">{roleLabel(currentRole)}</b>
          <span className="text-xs ml-1">({calendarDateText(assignment?.effectiveFrom, calendar, lang)})</span>
        </p>
        <Select label={t('cpNewPost')} value={role} onChange={(e) => setRole(e.target.value as Role)}>
          {POSTS.map((r) => <option key={r} value={r}>{roleLabel(r)}</option>)}
        </Select>
        <label className="v-label">
          {t('cpEffectiveMonth')}
          <input
            aria-label={t('cpEffectiveMonth')}
            type="month"
            className="v-input"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          />
          {/^(\d{4})-(\d{2})$/.test(month) && (
            <PeriodRangeHint year={Number(month.slice(0, 4))} month={Number(month.slice(5, 7))} />
          )}
        </label>
        <label className="v-label">
          {t('cpReason')}
          <textarea
            aria-label={t('cpReason')}
            className="v-input"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
        <p className="text-[11px] text-subtext">{t('cpHint')}</p>
        {error && <p role="alert" className="text-sm text-danger-text">{error}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={onClose} disabled={saving}>{t('cancel')}</Button>
          <Button onClick={save} disabled={saving || !reason.trim() || !month || role === currentRole}>
            {saving ? t('saving') : t('cpSave')}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

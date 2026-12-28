import { useEffect, useMemo, useState } from 'react';
import { useT } from '../../i18n';
import { fullName } from '../../lib/personName';

interface GuardAssignSelectProps {
  guards: any[];
  siteId?: string;
  value: string;
  onChange: (guardId: string) => void;
  loading?: boolean;
  disabled?: boolean;
}

/**
 * Searchable guard picker for the site Assign guard modal. A site can have
 * more than 1000 guards, so the list is filtered by name, code, or phone.
 * It also shows how the selected guard will be assigned: primary guard or
 * additional worker (OT only).
 */
export default function GuardAssignSelect({
  guards,
  siteId,
  value,
  onChange,
  loading = false,
  disabled = false,
}: GuardAssignSelectProps) {
  const t = useT();
  const [query, setQuery] = useState('');

  useEffect(() => {
    setQuery('');
  }, [siteId]);

  const available = useMemo(() => {
    return guards.filter(
      (g) =>
        !(g.currentAssignments || []).some((a: any) => {
          const sid = typeof a.siteId === 'object' && a.siteId ? a.siteId._id : a.siteId;
          return sid === siteId;
        })
    );
  }, [guards, siteId]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return available;
    const qDigits = q.replace(/\D/g, '');
    return available.filter((g) => {
      const name = fullName(g).toLowerCase();
      const code = String(g.employeeCode || '').toLowerCase();
      const phone = String(g.phone || '').toLowerCase();
      const phoneDigits = phone.replace(/\D/g, '');
      return (
        name.includes(q) ||
        code.includes(q) ||
        phone.includes(q) ||
        (qDigits.length >= 3 && phoneDigits.includes(qDigits))
      );
    });
  }, [available, query]);

  const selected = guards.find((g) => g._id === value);
  const selectedPrimary = (selected?.currentAssignments || []).find((a: any) => a.isPrimary);
  const selectedPrimarySite =
    selectedPrimary && typeof selectedPrimary.siteId === 'object' && selectedPrimary.siteId
      ? selectedPrimary.siteId.siteName || selectedPrimary.siteId.siteCode || ''
      : '';
  const selectedIsAdditional = !!selectedPrimary;
  const shown = filtered.slice(0, 80);

  const primarySiteName = (g: any): string => {
    const p = (g.currentAssignments || []).find((a: any) => a.isPrimary);
    if (!p) return '';
    if (typeof p.siteId === 'object' && p.siteId) {
      return p.siteId.siteName || p.siteId.siteCode || '';
    }
    return '';
  };

  return (
    <div className="space-y-2">
      <div className="relative">
        <svg
          className="absolute left-3 top-3 w-4 h-4 text-muted"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('guardPickSearchPlaceholder')}
          aria-label={t('guardPickSearchPlaceholder')}
          disabled={loading || disabled}
          className="v-input pl-9 pr-16"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            className="absolute right-3 top-2.5 text-xs text-primary-600 hover:underline"
          >
            {t('clear')}
          </button>
        )}
      </div>

      {selected && (
        <div
          className={`rounded-xl border px-3 py-2 text-xs ${
            selectedIsAdditional
              ? 'border-warning-line bg-warning-subtle text-warning-text'
              : 'border-success-line bg-success-subtle text-success-text'
          }`}
        >
          <div className="font-semibold">
            {t('guardPickSelected')}: {fullName(selected)} ({selected.employeeCode})
          </div>
          {selectedIsAdditional ? (
            <p className="mt-0.5">
              {t('guardAssignAdditionalNote', {
                site: selectedPrimarySite || t('guardPickNoPrimary'),
              })}
            </p>
          ) : (
            <p className="mt-0.5">{t('guardAssignPrimaryNote')}</p>
          )}
        </div>
      )}

      <div
        role="listbox"
        aria-label={t('guardPickSearchPlaceholder')}
        className="max-h-56 overflow-y-auto rounded-xl border border-line bg-surface divide-y divide-line"
      >
        {loading ? (
          <div className="px-3 py-4 text-center text-xs text-muted">Loading guards…</div>
        ) : shown.length === 0 ? (
          <div className="px-3 py-4 text-center text-xs text-muted">{t('guardPickNoMatch')}</div>
        ) : (
          shown.map((g) => {
            const isSelected = g._id === value;
            const primarySite = primarySiteName(g);
            return (
              <button
                key={g._id}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => onChange(g._id)}
                className={`w-full text-left px-3 py-2 transition-colors flex items-start justify-between gap-2 ${
                  isSelected ? 'bg-primary-50 dark:bg-navy-800' : 'hover:bg-subtle'
                }`}
              >
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-ink truncate">
                    {fullName(g)} <span className="text-xs text-muted font-normal">({g.employeeCode})</span>
                  </span>
                  <span className="block text-[11px] text-muted truncate">
                    {g.phone || '—'}
                    {primarySite ? ` · ${t('guardPickPrimaryAt', { site: primarySite })}` : ` · ${t('guardPickNoPrimary')}`}
                  </span>
                </span>
                <span
                  className={`shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                    primarySite
                      ? 'bg-warning-subtle text-warning-text'
                      : 'bg-success-subtle text-success-text'
                  }`}
                >
                  {primarySite ? t('guardTypeAdditional') : t('guardTypePrimary')}
                </span>
              </button>
            );
          })
        )}
      </div>

      <div className="flex items-center justify-between gap-2 text-[11px] text-muted">
        <span>
          {loading
            ? 'Loading guards…'
            : query
              ? filtered.length > 0
                ? t('guardPickCount', { count: filtered.length })
                : t('guardPickNoMatch')
              : t('guardPickShowingAll', { count: shown.length })}
          {filtered.length > shown.length ? ` (${shown.length}/${filtered.length})` : ''}
        </span>
        <span>{t('guardPickAssignedHidden')}</span>
      </div>
    </div>
  );
}

import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Download, FileText, Printer, Search, ShieldCheck } from 'lucide-react';
import { Badge, Button, Card, PageHeader } from '../../components/ui';
import { useAuthStore } from '../../stores/authStore';
import { useT } from '../../i18n';
import { buildSop, downloadSop, printSop, sopDocsForRole, sopModuleLabel } from '../../sop';

/**
 * SOP LIBRARY — every controlled procedure the signed-in role may read.
 *
 * Documents are built from the page guides at render time (see `../sop`), so
 * opening the library always shows the procedure the system currently
 * enforces. Download produces an editable Word file; Print produces the
 * signable paper copy / PDF.
 */
export default function SopLibraryPage() {
  const t = useT();
  const { user } = useAuthStore();
  const [query, setQuery] = useState('');
  const [moduleId, setModuleId] = useState<string>('all');

  const docs = useMemo(() => sopDocsForRole(user?.role).map(buildSop), [user?.role]);

  const modules = useMemo(() => {
    const seen: string[] = [];
    docs.forEach((b) => {
      if (!seen.includes(b.doc.moduleId)) seen.push(b.doc.moduleId);
    });
    return seen;
  }, [docs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return docs.filter((built) => {
      if (moduleId !== 'all' && built.doc.moduleId !== moduleId) return false;
      if (!q) return true;
      const hay = [
        built.doc.code,
        built.doc.title,
        built.doc.purpose,
        sopModuleLabel(built.doc.moduleId),
        built.sections.map((s) => s.title).join(' '),
      ]
        .join(' ')
        .toLowerCase();
      return q.split(/\s+/).every((term) => hay.includes(term));
    });
  }, [docs, moduleId, query]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <PageHeader
        title={t('sopLibrary')}
        subtitle={t('sopSubtitle')}
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => printSop(docs)} disabled={!docs.length}>
              <Printer size={15} />
              {t('sopPrintAll')}
            </Button>
            <Button onClick={() => downloadSop(docs)} disabled={!docs.length}>
              <Download size={15} />
              {t('sopDownloadAll')}
            </Button>
          </div>
        }
      />

      {/* Search + module filter */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative sm:max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            className="v-input !pl-10"
            placeholder={t('sopSearchPlaceholder')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={t('sopSearchPlaceholder')}
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          <FilterChip active={moduleId === 'all'} onClick={() => setModuleId('all')}>
            {t('sopAllModules')}
          </FilterChip>
          {modules.map((m) => (
            <FilterChip key={m} active={moduleId === m} onClick={() => setModuleId(m)}>
              {sopModuleLabel(m)}
            </FilterChip>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card className="py-12 text-center">
          <FileText className="mx-auto mb-2 h-8 w-8 text-subtext" />
          <p className="text-sm text-muted">{t('sopNoResults')}</p>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((built) => {
            const { doc } = built;
            return (
              <Card key={doc.id} className="flex flex-col">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold tracking-wide text-primary-600">{doc.code}</span>
                  <Badge variant="info">{sopModuleLabel(doc.moduleId)}</Badge>
                </div>
                <h3 className="mt-1.5 text-sm font-semibold leading-snug text-ink">{doc.title}</h3>
                <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-muted">{doc.purpose}</p>

                <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-muted">
                  <div>
                    <dt className="inline text-subtext">{t('sopVersion')}: </dt>
                    <dd className="inline font-medium text-ink">v{doc.version}</dd>
                  </div>
                  <div>
                    <dt className="inline text-subtext">{t('sopEffective')}: </dt>
                    <dd className="inline">{doc.effectiveDate}</dd>
                  </div>
                  <div>
                    <dt className="inline text-subtext">{t('sopOwner')}: </dt>
                    <dd className="inline">{doc.ownerRole}</dd>
                  </div>
                  <div>
                    <dt className="inline text-subtext">{t('sopReview')}: </dt>
                    <dd className="inline">{doc.reviewDate}</dd>
                  </div>
                </dl>

                <p className="mt-2 text-[11px] text-subtext">
                  {t('sopCovers', { screens: built.screenCount, steps: built.stepCount })}
                </p>

                <div className="mt-auto flex flex-wrap gap-2 border-t border-line pt-3">
                  <Link to={`/sop/${doc.id}`}>
                    <Button size="sm">
                      <FileText size={14} />
                      {t('sopPreview')}
                    </Button>
                  </Link>
                  <Button size="sm" variant="outline" onClick={() => downloadSop([built])}>
                    <Download size={14} />
                    {t('sopDownload')}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => printSop([built])}>
                    <Printer size={14} />
                    {t('sopPrint')}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Card className="mt-6 border-primary-200 bg-primary-50/40 dark:border-navy-700 dark:bg-navy-900">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary-600" />
          <div>
            <h3 className="text-sm font-semibold text-ink">{t('sopMaintenanceTitle')}</h3>
            <p className="mt-1 max-w-4xl text-xs leading-relaxed text-muted">{t('sopMaintenanceBody')}</p>
          </div>
        </div>
      </Card>
    </div>
  );
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-full border px-3 py-1 text-[11px] font-medium transition-colors ${
        active
          ? 'border-primary-600 bg-primary-600 text-white'
          : 'border-line bg-surface text-muted hover:border-primary-400 hover:text-ink'
      }`}
    >
      {children}
    </button>
  );
}

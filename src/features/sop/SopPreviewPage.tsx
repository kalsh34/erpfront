import { useMemo } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, Download, Printer } from 'lucide-react';
import { Button } from '../../components/ui';
import { useAuthStore } from '../../stores/authStore';
import { useT } from '../../i18n';
import { buildSop, downloadSop, getSopDoc, printSop, sopBlocks, SopDocument, sopModuleLabel } from '../../sop';

/**
 * SOP PREVIEW — the controlled document exactly as it will print, with a
 * contents list. Actions mirror the library: Word download and print/PDF.
 */
export default function SopPreviewPage() {
  const t = useT();
  const { id } = useParams<{ id: string }>();
  const { user } = useAuthStore();

  const doc = getSopDoc(id);
  const built = useMemo(() => (doc ? buildSop(doc) : null), [doc]);

  if (!doc || !built) return <Navigate to="/sop" replace />;
  if (!user || !doc.roles.includes(user.role)) return <Navigate to="/sop" replace />;

  const blocks = sopBlocks(built);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            to="/sop"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {t('sopBackToLibrary')}
          </Link>
          <h1 className="text-xl font-bold text-ink">{doc.title}</h1>
          <p className="mt-0.5 text-sm text-muted">
            <span className="font-mono text-xs font-semibold text-primary-600">{doc.code}</span> · v{doc.version} ·{' '}
            {sopModuleLabel(doc.moduleId)} · {doc.ownerRole}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => printSop([built])}>
            <Printer size={15} />
            {t('sopPrint')}
          </Button>
          <Button onClick={() => downloadSop([built])}>
            <Download size={15} />
            {t('sopDownload')}
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav className="hidden lg:block">
          <div className="sticky top-24 rounded-xl border border-line bg-surface p-3">
            <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-subtext">{t('sopOutline')}</p>
            <ol className="space-y-1 text-[11px] text-muted">
              {blocks.map((b) => (
                <li key={b.key} className="flex gap-1.5">
                  <span className="w-4 shrink-0 text-right tabular-nums text-subtext">{b.n}.</span>
                  <span>{b.title}</span>
                </li>
              ))}
            </ol>
            <p className="mt-3 border-t border-line pt-2 text-[10px] leading-relaxed text-subtext">
              {t('sopCovers', { screens: built.screenCount, steps: built.stepCount })}
            </p>
          </div>
        </nav>

        <SopDocument built={built} />
      </div>

      <p className="mx-auto mt-4 max-w-[820px] text-center text-[10px] text-subtext">{t('sopGeneratedNote')}</p>
    </div>
  );
}

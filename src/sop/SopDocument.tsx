import type { ReactNode } from 'react';
import type { SopBuilt } from './types';
import { roleLabel, sopBlocks, sopDate } from './render';
import { SOP_MODULE_LABELS } from './registry';

/**
 * On-screen rendering of an SOP document. Deliberately laid out like the
 * printed form (A4 proportions, controlled header, numbered sections) so what
 * a user reviews here is what they sign on paper.
 */
export function SopDocument({ built }: { built: SopBuilt }) {
  const { doc, sections } = built;
  const blocks = sopBlocks(built);
  const n = (key: string) => blocks.find((b) => b.key === key)?.n;

  return (
    <article className="mx-auto max-w-[820px] rounded-xl border border-line bg-white p-8 text-slate-900 shadow-card sm:p-10">
      {/* Controlled document header */}
      <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-900 pb-3">
        <div>
          <div className="text-sm font-extrabold uppercase tracking-wider">Vital Security</div>
          <div className="mt-1 text-[9px] font-medium uppercase tracking-[0.18em] text-slate-500">
            Vital-ERP · Standard Operating Procedure
          </div>
        </div>
        <table className="text-[9px] text-slate-700">
          <tbody>
            <tr>
              <Meta label="Document" value={doc.code} />
              <Meta label="Version" value={doc.version} />
              <Meta label="Effective" value={sopDate(doc.effectiveDate)} />
            </tr>
            <tr>
              <Meta label="Owner" value={doc.ownerRole} />
              <Meta label="Review due" value={sopDate(doc.reviewDate)} />
              <Meta label="Module" value={SOP_MODULE_LABELS[doc.moduleId] || doc.moduleId} />
            </tr>
          </tbody>
        </table>
      </header>

      <h1 className="mt-4 text-lg font-bold leading-snug">
        <span className="text-primary-600">{doc.code}</span> · {doc.title}
      </h1>
      <p className="mb-5 mt-1 text-[10px] text-slate-500">
        {built.screenCount} screen{built.screenCount === 1 ? '' : 's'} · {built.stepCount} instruction
        {built.stepCount === 1 ? '' : 's'} · owner {doc.ownerRole}
      </p>

      <Section n={n('purpose')} title="Purpose">
        <p className="text-sm leading-relaxed text-slate-700">{doc.purpose}</p>
      </Section>

      <Section n={n('scope')} title="Scope">
        <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
          {doc.scope.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      </Section>

      {!!doc.definitions?.length && (
        <Section n={n('definitions')} title="Definitions">
          <Table head={['Term', 'Meaning']}>
            {doc.definitions.map((d) => (
              <tr key={d.term}>
                <td className="w-[22%] border border-slate-300 px-2 py-1.5 align-top text-[13px] font-semibold">{d.term}</td>
                <td className="border border-slate-300 px-2 py-1.5 align-top text-[13px]">{d.meaning}</td>
              </tr>
            ))}
          </Table>
        </Section>
      )}

      <Section n={n('who')} title="Who performs this procedure">
        <p className="text-sm text-slate-700">
          <b>Procedure owner:</b> {doc.ownerRole} — accountable for the accuracy of this document and for approving
          changes.
        </p>
        <p className="mt-2 text-sm text-slate-700">
          <b>Who may perform it:</b> {doc.roles.map((r) => roleLabel(r)).join(', ')}. Access is enforced by role
          permissions; a step a role cannot perform is not possible in the system.
        </p>
      </Section>

      {!!built.prerequisites.length && (
        <Section n={n('prerequisites')} title="Prerequisites">
          <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
            {built.prerequisites.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </Section>
      )}

      <Section n={n('procedure')} title="Procedure">
        <div className="space-y-5">
          {sections.map((section, i) => (
            <div key={`${section.title}-${i}`}>
              <h3 className="text-[13px] font-semibold text-slate-900">
                {n('procedure')}.{i + 1} {section.title}
                {section.screen && (
                  <span className="ml-2 text-[10px] font-normal text-slate-500">{section.screen}</span>
                )}
              </h3>
              {section.purpose && <p className="mt-1 text-[13px] italic text-slate-600">{section.purpose}</p>}
              {section.steps.map((step) => (
                <div key={step.title} className="mt-3">
                  <h4 className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">{step.title}</h4>
                  <ol className="mt-1 list-decimal space-y-1 pl-5 text-[13px] leading-relaxed text-slate-800">
                    {step.items.map((item, idx) => (
                      <li key={idx}>
                        {item.text}
                        {item.example && (
                          <span className="block text-[11px] italic text-slate-500">e.g. {item.example}</span>
                        )}
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
            </div>
          ))}
        </div>
      </Section>

      {!!built.actions.length && (
        <Section n={n('actions')} title="Buttons and fields reference">
          <Table head={['Button / field', 'What it does', 'Requires', 'Impact']}>
            {built.actions.map((a) => (
              <tr key={a.label}>
                <td className="w-[24%] border border-slate-300 px-2 py-1.5 align-top text-[12px] font-semibold">{a.label}</td>
                <td className="border border-slate-300 px-2 py-1.5 align-top text-[12px]">
                  {a.does}
                  {a.disabledWhen && <span className="block text-[10px] italic text-slate-500">{a.disabledWhen}</span>}
                </td>
                <td className="w-[20%] border border-slate-300 px-2 py-1.5 align-top font-mono text-[10px] text-slate-500">
                  {a.requiresPermission || '—'}
                </td>
                <td className="w-[18%] border border-slate-300 px-2 py-1.5 align-top text-[11px]">
                  {a.impact ? <span className="font-semibold text-amber-700">
                    {a.impact === 'irreversible' ? 'Cannot be undone' : a.impact === 'locking' ? 'Locks the period' : 'Audited / statutory'}
                  </span> : '—'}
                </td>
              </tr>
            ))}
          </Table>
        </Section>
      )}

      {sections.some((s) => s.problems && s.problems.items.length > 0) && (
        <Section n={n('mistakes')} title="Common mistakes">
          <div className="space-y-3">
            {sections
              .filter((s) => s.problems && s.problems.items.length > 0)
              .map((s) => (
                <div key={s.title}>
                  <h4 className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">{s.title}</h4>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-[13px] text-slate-700">
                    {s.problems?.items.map((item, i) => (
                      <li key={i}>
                        {item.text}
                        {item.example && <span className="block text-[11px] italic text-slate-500">e.g. {item.example}</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
          </div>
        </Section>
      )}

      {!!doc.escalation.length && (
        <Section n={n('escalation')} title="Escalation and support">
          <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-700">
            {doc.escalation.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ol>
        </Section>
      )}

      <Section n={n('revisions')} title="Revision history">
        <Table head={['Version', 'Date', 'Change']}>
          {doc.revisions.map((r) => (
            <tr key={`${r.version}-${r.date}`}>
              <td className="w-[10%] border border-slate-300 px-2 py-1.5 text-center text-[12px]">{r.version}</td>
              <td className="w-[18%] border border-slate-300 px-2 py-1.5 text-[12px]">{sopDate(r.date)}</td>
              <td className="border border-slate-300 px-2 py-1.5 text-[12px]">{r.note}</td>
            </tr>
          ))}
        </Table>
      </Section>

      <Section n={n('approval')} title="Approval">
        <p className="mb-2 text-sm text-slate-700">
          This procedure is not in force until it is approved. Signing a printed copy confirms the version above is the
          current one.
        </p>
        <Table head={['Action', 'Name', 'Signature', 'Date']}>
          {['Prepared by', 'Reviewed by', 'Approved by'].map((label) => (
            <tr key={label}>
              <td className="w-[20%] border border-slate-300 px-2 py-2 text-[12px] font-semibold">{label}</td>
              <td className="border border-slate-300 px-2 py-2" />
              <td className="border border-slate-300 px-2 py-2" />
              <td className="w-[20%] border border-slate-300 px-2 py-2" />
            </tr>
          ))}
        </Table>
      </Section>

      <p className="mt-6 border-t border-slate-300 pt-2 text-[9px] leading-relaxed text-slate-500">
        Generated from the Vital-ERP procedure registry. {doc.code} v{doc.version} — controlled document; check the
        version in the SOP Library before use.
      </p>
    </article>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <td className="border border-slate-300 px-2 py-1">
      <span className="block text-[7px] font-bold uppercase tracking-wider text-slate-500">{label}</span>
      {value}
    </td>
  );
}

function Section({ n, title, children }: { n?: number; title: string; children: ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className="mb-2 border-b border-slate-300 pb-1 text-[11px] font-bold uppercase tracking-[0.08em] text-slate-800">
        {n ? `${n}. ` : ''}
        {title}
      </h2>
      {children}
    </section>
  );
}

function Table({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <table className="w-full border-collapse">
      <thead>
        <tr>
          {head.map((h) => (
            <th
              key={h}
              className="border border-slate-300 bg-slate-100 px-2 py-1 text-left text-[9px] font-bold uppercase tracking-wide text-slate-600"
            >
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  );
}

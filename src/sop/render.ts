import { getGuideById } from '../help/registry';
import type { ActionDoc } from '../help/types';
import { UserRole } from '../types';
import type { SopBlock, SopBuilt, SopDoc, SopSection } from './types';
import { SCREEN_LABELS, SOP_MODULE_LABELS } from './registry';

/** Human labels for roles shown on the document head and "who performs" block. */
export const ROLE_LABELS: Record<string, string> = {
  [UserRole.SUPER_ADMIN]: 'Super Admin',
  [UserRole.SYSTEM_ADMIN]: 'System Admin',
  [UserRole.HR_ADMIN]: 'HR Admin',
  [UserRole.FINANCE_OFFICER]: 'Finance Officer',
  [UserRole.OPERATIONS]: 'Operations',
  [UserRole.HEAD]: 'Head',
  [UserRole.CEO]: 'CEO',
  [UserRole.GUARD]: 'Guard',
};

export const roleLabel = (role: string) => ROLE_LABELS[role] || role;

/** Compose a document from its page guides (or its authored steps). */
export function buildSop(doc: SopDoc): SopBuilt {
  const sections: SopSection[] = [];

  for (const guideId of doc.guideIds) {
    const guide = getGuideById(guideId);
    if (!guide) continue; // a guide removed from the help registry must not break the SOP
    sections.push({
      title: guide.title,
      screen: SCREEN_LABELS[guideId] || guide.title,
      purpose: guide.purpose,
      prerequisites: guide.prerequisites,
      steps: guide.steps,
      actions: guide.actions,
      problems: guide.problems,
    });
  }

  if (doc.procedure?.length) {
    sections.push({
      // Authored documents group their steps under their own step titles, so
      // the section heading only names the module — not the document again.
      title: SOP_MODULE_LABELS[doc.moduleId] || doc.title,
      screen: '',
      steps: doc.procedure,
      actions: doc.actions || [],
      problems: doc.problems ?? null,
    });
  }

  const prerequisites = unique(sections.flatMap((s) => s.prerequisites || []));

  const actions: ActionDoc[] = [];
  for (const action of uniqueBy(sections.flatMap((s) => s.actions), (a) => a.label)) {
    actions.push(action);
  }

  const stepCount = sections.reduce(
    (total, s) => total + s.steps.reduce((n, st) => n + st.items.length, 0),
    0,
  );

  return { doc, sections, stepCount, screenCount: sections.length, prerequisites, actions };
}

/** Numbered section plan shared by the printed document and the on-screen copy. */
export function sopBlocks(built: SopBuilt): SopBlock[] {
  const { doc, prerequisites, actions } = built;
  const hasMistakes = built.sections.some((s) => s.problems && s.problems.items.length > 0);
  const keys: Omit<SopBlock, 'n'>[] = [
    { key: 'purpose', title: 'Purpose' },
    { key: 'scope', title: 'Scope' },
    ...(doc.definitions?.length ? [{ key: 'definitions' as const, title: 'Definitions' }] : []),
    { key: 'who', title: 'Who performs this procedure' },
    ...(prerequisites.length ? [{ key: 'prerequisites' as const, title: 'Prerequisites' }] : []),
    { key: 'procedure', title: 'Procedure' },
    ...(actions.length ? [{ key: 'actions' as const, title: 'Buttons and fields reference' }] : []),
    ...(hasMistakes ? [{ key: 'mistakes' as const, title: 'Common mistakes' }] : []),
    ...(doc.escalation.length ? [{ key: 'escalation' as const, title: 'Escalation and support' }] : []),
    { key: 'revisions', title: 'Revision history' },
    { key: 'approval', title: 'Approval' },
  ];
  return keys.map((k, i) => ({ ...k, n: i + 1 }));
}

// ── Shared formatting helpers ───────────────────────────────────────────────

const isoDate = (iso: string) => {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};

export const sopDate = isoDate;

const esc = (value: string) =>
  value.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));

const impactLabel = (impact?: ActionDoc['impact']) => {
  if (impact === 'irreversible') return 'Cannot be undone';
  if (impact === 'locking') return 'Locks the period';
  if (impact === 'statutory') return 'Audited / statutory';
  return '';
};

function unique<T>(list: T[]): T[] {
  return Array.from(new Set(list));
}

function uniqueBy<T>(list: T[], key: (item: T) => string): T[] {
  const seen = new Set<string>();
  return list.filter((item) => {
    const k = key(item);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** Title used for the printed document / downloaded file. */
export function sopDocumentTitle(built: SopBuilt): string {
  return `${built.doc.code} — ${built.doc.title}`;
}

// ── Print / download CSS ────────────────────────────────────────────────────

export const SOP_CSS = `
  * { box-sizing: border-box; }
  body { font-family: 'Segoe UI', Arial, sans-serif; color: #111827; margin: 0; background: #fff; }
  .doc { max-width: 100%; }
  table { border-collapse: collapse; width: 100%; }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; }

  .org { font-size: 15px; font-weight: 800; letter-spacing: .04em; text-transform: uppercase; }
  .org small { display: block; font-size: 9px; font-weight: 500; letter-spacing: .12em; color: #6b7280; margin-top: 2px; }
  .ctrl { width: auto; margin: 0; }
  .ctrl td { border: 1px solid #cbd5e1; padding: 3px 8px; font-size: 9px; color: #374151; }
  .ctrl b { display: block; font-size: 7px; letter-spacing: .08em; text-transform: uppercase; color: #6b7280; font-weight: 700; }
  .head { border: none; border-bottom: 2px solid #111827; padding-bottom: 8px; margin-bottom: 12px; }
  .head > tbody > tr > td { border: none; padding: 0; }
  .head .ctrl-cell { text-align: right; vertical-align: top; }

  h1 { font-size: 18px; margin: 0 0 4px; page-break-after: avoid; }
  h1 .code { color: #2563eb; }
  .meta { font-size: 10px; color: #4b5563; margin: 0 0 14px; }
  h2 { font-size: 12px; text-transform: uppercase; letter-spacing: .06em; margin: 16px 0 6px; padding-bottom: 3px; border-bottom: 1px solid #cbd5e1; page-break-after: avoid; }
  h3 { font-size: 11.5px; margin: 14px 0 3px; page-break-after: avoid; }
  h3 .screen { font-weight: 400; color: #6b7280; font-size: 9.5px; margin-left: 6px; }
  h4 { font-size: 10px; margin: 8px 0 3px; color: #374151; page-break-after: avoid; }
  p { font-size: 10.5px; line-height: 1.45; margin: 0 0 6px; }
  .purpose { color: #374151; font-style: italic; }
  ol, ul { margin: 0 0 8px; padding-left: 18px; }
  li { font-size: 10.5px; line-height: 1.45; margin-bottom: 3px; }
  .ex { display: block; font-size: 9px; color: #6b7280; font-style: italic; }
  table.grid th { background: #f1f5f9; font-size: 8.5px; text-transform: uppercase; letter-spacing: .04em; text-align: left; padding: 4px 6px; border: 1px solid #cbd5e1; }
  table.grid td { font-size: 10px; padding: 4px 6px; border: 1px solid #cbd5e1; vertical-align: top; }
  td.c { text-align: center; width: 22px; color: #6b7280; }
  .req { font-family: ui-monospace, monospace; font-size: 8.5px; color: #6b7280; }
  .warn { color: #b45309; font-weight: 600; }
  .sign td { height: 26px; }
  .approval { page-break-inside: avoid; }
  .foot { margin-top: 14px; border-top: 1px solid #cbd5e1; padding-top: 5px; font-size: 8px; color: #6b7280; }
  .cover { page-break-after: always; }
  .cover h1 { font-size: 26px; margin-top: 60px; }
  .cover .sub { font-size: 12px; color: #4b5563; margin-bottom: 26px; }
  .cover table.grid td, .cover table.grid th { font-size: 9.5px; }
  .doc + .doc { page-break-before: always; }
  @page { size: A4 portrait; margin: 14mm 12mm; }
  @media print { body { margin: 0; } }
`;

// ── HTML rendering (print window + Word download) ───────────────────────────

function docHtml(built: SopBuilt): string {
  const { doc, sections } = built;
  const blocks = sopBlocks(built);
  const n = (key: SopBlock['key']) => blocks.find((b) => b.key === key)?.n;
  const parts: string[] = [];

  parts.push(`
    <table class="head">
      <tr>
        <td>
          <div class="org">Vital Security<small>Vital-ERP · Standard Operating Procedure</small></div>
        </td>
        <td class="ctrl-cell">
          <table class="ctrl">
            <tr>
              <td><b>Document</b>${esc(doc.code)}</td>
              <td><b>Version</b>${esc(doc.version)}</td>
              <td><b>Effective</b>${esc(isoDate(doc.effectiveDate))}</td>
            </tr>
            <tr>
              <td><b>Owner</b>${esc(doc.ownerRole)}</td>
              <td><b>Review due</b>${esc(isoDate(doc.reviewDate))}</td>
              <td><b>Module</b>${esc(SOP_MODULE_LABELS[doc.moduleId] || doc.moduleId)}</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
    <h1><span class="code">${esc(doc.code)}</span> · ${esc(doc.title)}</h1>
    <div class="meta">${sections.length} screen${sections.length === 1 ? '' : 's'} · ${built.stepCount} instruction${built.stepCount === 1 ? '' : 's'} · owner ${esc(doc.ownerRole)} · effective ${esc(isoDate(doc.effectiveDate))}</div>
  `);

  parts.push(`<h2>${n('purpose')}. Purpose</h2><p>${esc(doc.purpose)}</p>`);

  parts.push(
    `<h2>${n('scope')}. Scope</h2><ul>${doc.scope.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>`,
  );

  if (doc.definitions?.length) {
    parts.push(
      `<h2>${n('definitions')}. Definitions</h2><table class="grid"><thead><tr><th style="width:22%">Term</th><th>Meaning</th></tr></thead><tbody>${doc.definitions
        .map((d) => `<tr><td><b>${esc(d.term)}</b></td><td>${esc(d.meaning)}</td></tr>`)
        .join('')}</tbody></table>`,
    );
  }

  parts.push(
    `<h2>${n('who')}. Who performs this procedure</h2>
     <p><b>Procedure owner:</b> ${esc(doc.ownerRole)} — accountable for the accuracy of this document and for approving changes.</p>
     <p><b>Who may perform it:</b> ${doc.roles.map((r) => esc(roleLabel(r))).join(', ')}. Access is enforced by role permissions; a step performed by a role without the permission is not possible in the system.</p>`,
  );

  if (built.prerequisites.length) {
    parts.push(
      `<h2>${n('prerequisites')}. Prerequisites</h2><ul>${built.prerequisites.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>`,
    );
  }

  // Procedure — the composed page guides.
  const proc: string[] = [`<h2>${n('procedure')}. Procedure</h2>`];
  sections.forEach((section, i) => {
    proc.push(`<h3>${n('procedure')}.${i + 1} ${esc(section.title)}${section.screen ? `<span class="screen">${esc(section.screen)}</span>` : ''}</h3>`);
    if (section.purpose) proc.push(`<p class="purpose">${esc(section.purpose)}</p>`);
    section.steps.forEach((step) => {
      proc.push(`<h4>${esc(step.title)}</h4><ol>`);
      step.items.forEach((item) => {
        proc.push(`<li>${esc(item.text)}${item.example ? `<span class="ex">e.g. ${esc(item.example)}</span>` : ''}</li>`);
      });
      proc.push('</ol>');
    });
  });
  parts.push(proc.join(''));

  if (built.actions.length) {
    parts.push(
      `<h2>${n('actions')}. Buttons and fields reference</h2>
       <table class="grid"><thead><tr><th style="width:26%">Button / field</th><th>What it does</th><th style="width:20%">Requires</th><th style="width:18%">Impact</th></tr></thead><tbody>${built.actions
        .map(
          (a) =>
            `<tr><td><b>${esc(a.label)}</b></td><td>${esc(a.does)}${
              a.disabledWhen ? `<span class="ex">${esc(a.disabledWhen)}</span>` : ''
            }</td><td class="req">${esc(a.requiresPermission || '—')}</td><td>${
              a.impact ? `<span class="warn">${esc(impactLabel(a.impact))}</span>` : '—'
            }</td></tr>`,
        )
        .join('')}</tbody></table>`,
    );
  }

  const mistakeSections = sections.filter((s) => s.problems && s.problems.items.length > 0);
  if (mistakeSections.length) {
    const html = mistakeSections
      .map(
        (s) =>
          `<h4>${esc(s.title)}</h4><ul>${(s.problems?.items || [])
            .map((item) => `<li>${esc(item.text)}${item.example ? `<span class="ex">e.g. ${esc(item.example)}</span>` : ''}</li>`)
            .join('')}</ul>`,
      )
      .join('');
    parts.push(`<h2>${n('mistakes')}. Common mistakes</h2>${html}`);
  }

  if (doc.escalation.length) {
    parts.push(
      `<h2>${n('escalation')}. Escalation and support</h2><ol>${doc.escalation.map((e) => `<li>${esc(e)}</li>`).join('')}</ol>`,
    );
  }

  parts.push(
    `<h2>${n('revisions')}. Revision history</h2>
     <table class="grid"><thead><tr><th style="width:8%">Version</th><th style="width:16%">Date</th><th>Change</th></tr></thead><tbody>${doc.revisions
      .map((r) => `<tr><td class="c">${esc(r.version)}</td><td>${esc(isoDate(r.date))}</td><td>${esc(r.note)}</td></tr>`)
      .join('')}</tbody></table>`,
  );

  parts.push(
    `<div class="approval"><h2>${n('approval')}. Approval</h2>
     <p>This procedure is not in force until it is approved. Signing a printed copy confirms the version above is the current one.</p>
     <table class="grid sign">
       <thead><tr><th style="width:18%">Action</th><th style="width:34%">Name</th><th>Signature</th><th style="width:20%">Date</th></tr></thead>
       <tbody>
         <tr><td><b>Prepared by</b></td><td></td><td></td><td></td></tr>
         <tr><td><b>Reviewed by</b></td><td></td><td></td><td></td></tr>
         <tr><td><b>Approved by</b></td><td></td><td></td><td></td></tr>
       </tbody>
     </table></div>
     <div class="foot">Generated from the Vital-ERP procedure registry on ${esc(new Date().toLocaleString())}. ${esc(doc.code)} v${esc(doc.version)} — controlled document; check the version in the SOP Library before use.</div>`,
  );

  return parts.join('\n');
}

export interface SopHtmlOptions {
  /** Cover page + table of contents (used when exporting more than one document). */
  combinedTitle?: string;
  combinedSubtitle?: string;
}

/** Complete printable/downloadable HTML for one or many SOP documents. */
export function sopHtml(docs: SopBuilt[], opts: SopHtmlOptions = {}): string {
  const body: string[] = [];

  if (opts.combinedTitle) {
    body.push(`<div class="cover">
      <div class="org">Vital Security<small>Vital-ERP · Standard Operating Procedure</small></div>
      <h1>${esc(opts.combinedTitle)}</h1>
      <div class="sub">${esc(opts.combinedSubtitle || '')}</div>
      <table class="grid"><thead><tr><th style="width:18%">Document</th><th>Title</th><th style="width:10%">Version</th><th style="width:16%">Effective</th></tr></thead><tbody>
        ${docs
          .map(
            ({ doc }) =>
              `<tr><td class="req">${esc(doc.code)}</td><td>${esc(doc.title)}</td><td class="c">${esc(doc.version)}</td><td>${esc(isoDate(doc.effectiveDate))}</td></tr>`,
          )
          .join('')}
      </tbody></table>
      <div class="foot">${docs.length} procedure${docs.length === 1 ? '' : 's'} · generated ${esc(new Date().toLocaleString())}</div>
    </div>`);
  }

  docs.forEach((built) => {
    body.push(`<div class="doc">${docHtml(built)}</div>`);
  });

  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(
    opts.combinedTitle || (docs[0] ? sopDocumentTitle(docs[0]) : 'SOP'),
  )}</title><style>${SOP_CSS}</style></head><body>${body.join('\n')}</body></html>`;
}

// ── Actions ─────────────────────────────────────────────────────────────────

/** Cover + contents page used whenever more than one document is exported. */
function combinedOptions(docs: SopBuilt[], opts: SopHtmlOptions): SopHtmlOptions {
  if (docs.length < 2 || opts.combinedTitle) return opts;
  return {
    combinedTitle: 'Vital-ERP SOP Manual',
    combinedSubtitle: `Standard operating procedures for every module — ${docs.length} controlled documents`,
  };
}

/** Open the print window (Save as PDF) for one or more documents. */
export function printSop(docs: SopBuilt[], opts: SopHtmlOptions = {}): void {
  if (!docs.length) return;
  const win = window.open('', '_blank', 'width=900,height=1000');
  if (!win) return;
  const html = sopHtml(docs, combinedOptions(docs, opts)).replace(
    '</body>',
    '<script>window.onload = function(){ window.print(); };</script></body>',
  );
  win.document.write(html);
  win.document.close();
}

const fileName = (built: SopBuilt) =>
  `${built.doc.code}_${built.doc.title.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '')}_v${built.doc.version}.doc`;

/** Download a Word-compatible `.doc` file (editable, no external dependency). */
export function downloadSop(docs: SopBuilt[]): void {
  if (!docs.length) return;
  const html = sopHtml(docs, combinedOptions(docs, {}));
  // A .doc that Word opens natively: HTML + Office namespaces + A4 page setup.
  const word = html
    .replace(
      '<html>',
      '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">',
    )
    .replace(
      '</head>',
      '<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->' +
        '<style>@page WordSection1 { size: 21cm 29.7cm; margin: 1.4cm 1.2cm; } div.WordSection1 { page: WordSection1; }</style></head>',
    )
    .replace('<body>', '<body><div class="WordSection1">')
    .replace('</body>', '</div></body>');

  const blob = new Blob(['\ufeff' + word], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filesName(docs);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function filesName(docs: SopBuilt[]): string {
  if (docs.length === 1) return fileName(docs[0]);
  return `Vital-ERP_SOP-Manual_v${docs[0]?.doc.version || '1.0'}.doc`;
}

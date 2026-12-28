/**
 * SOP Library — downloadable standard operating procedures, one controlled
 * document per module.
 *
 * The document bodies are composed from the in-app page guides, so the printed
 * procedure and the help panel can never disagree. See `registry.ts` for the
 * document set and its change-control metadata.
 */
export * from './types';
export {
  SOP_DOCS,
  SOP_MODULE_LABELS,
  SCREEN_LABELS,
  getSopDoc,
  sopModuleLabel,
} from './registry';
export { mayReadSop, sopDocsFor } from './access';
export {
  buildSop,
  sopBlocks,
  sopHtml,
  sopDate,
  sopDocumentTitle,
  roleLabel,
  printSop,
  downloadSop,
  SOP_CSS,
} from './render';
export { SopDocument } from './SopDocument';

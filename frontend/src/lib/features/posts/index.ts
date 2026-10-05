// TYPE: Contract
// ROLE: API pública de la feature posts (única puerta entre features, RC-07).
// RESPONSIBILITY: Reexportar los símbolos que otras features pueden importar.
// DEFINED: TINTA_BASE, postsApi, responsesApi, share, PostNote, ReportModal.
export { TINTA_BASE } from './note-palette';
export { shareUrl, copiarAlPortapapeles } from './share';
export { postsApi, responsesApi, reactionsApi } from './api';
export { default as PostNote } from './PostNote.svelte';
export { default as ReportModal } from './ReportModal.svelte';

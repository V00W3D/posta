// TYPE: Contract
// ROLE: API pública de la feature posts (única puerta entre features, RC-07).
// RESPONSIBILITY: Reexportar los símbolos que otras features pueden importar.
// DEFINED: createReactions, postsApi, responsesApi, reactionsApi, seenApi, messageApi, share, PostNote, PostForm, ReportModal, ReactionBar, SeenViewers, PostChat.
export {shareUrl, copiarAlPortapapeles} from './share';
export {downloadPost, downloadThread, type ExportFormat, type ChatLine} from './download';
export {loginRedirect, loginUrl} from './detail';
export { postsApi, responsesApi, reactionsApi, seenApi, messageApi, attendanceApi, offersApi } from './api';
export {watchSeen, SEEN_DWELL_MS} from './seenObserver';
export {resolveWithReceipt} from './receipt';
export { createReactions } from './reaction-state.svelte';
/** Props y mapa de reacciones compartidos (puerta de la feature). */
export type {ReactionProps, Reactors} from './reaction-props';
export { default as PostNote } from './PostNote.svelte';
export { default as PostForm } from './PostForm.svelte';
export { default as ReportModal } from './ReportModal.svelte';
export { default as ReactionBar } from './ReactionBar.svelte';
export { default as SeenViewers } from './SeenViewers.svelte';
export { default as PostChat } from './PostChat.svelte';

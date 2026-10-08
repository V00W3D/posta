// TYPE: Contract
// ROLE: API pública de la feature posts (única puerta entre features, RC-07).
// RESPONSIBILITY: Reexportar los símbolos que otras features pueden importar.
// DEFINED: TINTA_BASE, createReactions, postsApi, responsesApi, reactionsApi, seenApi, messageApi, share, PostNote, PostForm, ReportModal, ReactionBar, SeenViewers, PostMetrics, PostChat.
export { TINTA_BASE } from './note-palette';
export { shareUrl, copiarAlPortapapeles } from './share';
export { postsApi, responsesApi, reactionsApi, seenApi, messageApi } from './api';
export { watchSeen, SEEN_DWELL_MS } from './seenObserver';
export { createReactions } from './reaction-state.svelte';
/** Props y mapa de reacciones compartidos (puerta de la feature). */
export type { ReactionProps, Reactors } from './reaction-props';
export { default as PostNote } from './PostNote.svelte';
export { default as PostForm } from './PostForm.svelte';
export { default as ReportModal } from './ReportModal.svelte';
export { default as ReactionBar } from './ReactionBar.svelte';
export { default as SeenViewers } from './SeenViewers.svelte';
export { default as PostMetrics } from './PostMetrics.svelte';
export { default as PostChat } from './PostChat.svelte';

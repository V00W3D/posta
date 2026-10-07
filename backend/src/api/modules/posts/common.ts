// TYPE: Functional
// ROLE: Compatibility barrel for posts.
// RESPONSIBILITY: Re-export the split modules (ex monolithic common.ts).
// MAIN OPERATION: None of its own; the 27 endpoints keep importing './common.ts'.

export { RESPONSE_TYPES, isResponseType, isCategoryVerb, isPropertyVerb, isResponseAmount } from '../../../contracts/index.ts';
export { normalizeStyle } from './style.ts';
export { SAVED_TYPE, respondType, interact, uninteract, countsOf, mineOf, savedSetOf, respond, unrespond, respondCounts, mineResponds, react, unreact, reactCounts, mineReacts, reactorsOf, hasRole, messageVisible, reactMessage, unreactMessage, countsMessage, mineMessage, SEEN_TYPE, markSeen, viewersOf, homeOf, enrichSocial, markSaved, unmarkSaved, recordView } from './interactions.ts';
/** Re-exporta tipos de ./interactions.ts. */
export type { ReactorDetail } from './interactions.ts';
export { baseFeedRows, normalizeRowExport, vigente, activePostById, postDetailById, postJson, itemsOf, feedExtras, searchPosts, viewPost, listPostsPage, categoriesOfInteractions, categoriesByAuthors } from './feed-query.ts';
/** Re-exporta tipos de ./feed-query.ts. */
export type { PostRow, PostFilters } from './feed-query.ts';
export { validateItems, coerceBoolean, VISIBILIDADES, validateVisibility, createPostRow, editPost, deletePostRow, notifyResolved, resolvePostRow } from './post-write.ts';
/** Re-exporta tipos de ./post-write.ts. */
export type { CreatePostRaw } from './post-write.ts';
export { requireAuthorOrGroupRole, viewerOf, visible, requireVisiblePost, postAuthorOf } from './guards.ts';
export { listMessageRows, MAX_THREAD_DEPTH, threadDepthOf, createMessageRow, editMessageRow, deleteMessageRow, setMeetupRow, readMessage } from './messages.ts';
/** Re-exporta tipos de ./messages.ts. */
export type { Detection } from './messages.ts';
export { templateSchemaOf, viewTemplate } from './templates.ts';
export { REPORT_STATES, REPORT_REASONS, REPORT_OBJECTS, isReportState, isReportReason, isReportObject, validateNewReason, validateDetail, reportObject, listReportRows, reportById, changeReportStatus } from './reports.ts';
/** Re-exporta tipos de ./reports.ts. */
export type { ReportStatus, ReportReason, ReportObject } from './reports.ts';

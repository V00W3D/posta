// TYPE: Functional
// ROLE: Compatibility barrel for posts.
// RESPONSIBILITY: Re-export the split modules (ex monolithic common.ts).
// MAIN OPERATION: None of its own; the 27 endpoints keep importing './common.ts'.

export { RESPONSE_TYPES, isResponseType, isCategoryVerb, isPropertyVerb, isResponseAmount } from '../../../contracts/index.ts';
export { respond, unrespond, react, unreact, reactCounts, mineReacts, reactorsOf, hasRole, messageVisible, reactMessage, unreactMessage, countsMessage, mineMessage, markSeen, viewersOf, markSaved, unmarkSaved } from './interactions.ts';
/** Re-exporta tipos de ./interactions.ts. */
export { activePostById, postDetailById, searchPosts, viewPost, listPostsPage, categoriesOfInteractions, categoriesByAuthors } from './feed-query.ts';
/** Re-exporta tipos de ./feed-query.ts. */
export { createPostRow, editPost, deletePostRow, resolvePostRow } from './post-write.ts';
/** Re-exporta tipos de ./post-write.ts. */
export { requireAuthorOrGroupRole } from './guards.ts';
export { listMessageRows, createMessageRow, editMessageRow, deleteMessageRow, setMeetupRow } from './messages.ts';
/** Re-exporta tipos de ./messages.ts. */
export { viewTemplate } from './templates.ts';
export { isReportObject, validateNewReason, validateDetail, reportObject, listReportRows, reportById, changeReportStatus } from './reports.ts';
/** Re-exporta tipos de ./reports.ts. */
export type { ReportObject } from './reports.ts';

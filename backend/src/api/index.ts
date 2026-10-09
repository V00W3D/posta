// TYPE: Declarative/Data
// ROLE: The single registry of the new api/* endpoints.
// RESPONSIBILITY: Listing every {contract, app} pair so the main app mounts
// them all and the OpenAPI/Scalar docs generate from the same source.
// DEFINES: apiRoutes (mount all + export contracts).

import type { Env, Hono } from 'hono';
import type { Contract } from './contract.ts';
import { EventsContract, eventChannel } from './modules/events/websocket.ts';
import { ListCategoriesContract, listCategories } from './modules/posts/list-categories.ts';
import { CreatePostContract, createPost } from './modules/posts/create-post.ts';
import { ListPostsContract, listPosts } from './modules/posts/list-posts.ts';
import { GetPostContract, getPost } from './modules/posts/get-post.ts';
import { UpdatePostContract, updatePost } from './modules/posts/update-post.ts';
import { ResolvePostContract, resolvePost } from './modules/posts/resolve-post.ts';
import { DeletePostContract, deletePost } from './modules/posts/delete-post.ts';
import { ListMessagesContract, listMessages } from './modules/posts/list-messages.ts';
import { CreateMessageContract, createMessage } from './modules/posts/create-message.ts';
import { UpdateMessageContract, updateMessage } from './modules/posts/update-message.ts';
import { DeleteMessageContract, deleteMessage } from './modules/posts/delete-message.ts';
import { SetMeetupContract, setMeetup } from './modules/posts/set-meetup.ts';
import { JoinPostContract, joinPost } from './modules/posts/join-post.ts';
import { LeaveJoinContract, leaveJoin } from './modules/posts/leave-join.ts';
import { ReactPostContract, reactPost } from './modules/posts/react-post.ts';
import { UnreactPostContract, unreactPost } from './modules/posts/unreact-post.ts';
import { VotePollContract, votePoll, PollResultsContract, pollResults } from './modules/posts/vote-post.ts';
import { LinkPreviewContract, linkPreview } from './modules/posts/link-preview.ts';
import { ListReactionsContract, listReactions } from './modules/posts/list-reactions.ts';
import { GetVerdictContract, getVerdict } from './modules/posts/get-verdict.ts';
import { ReactMessageContract, reactMessageEndpoint } from './modules/posts/react-message.ts';
import { UnreactMessageContract, unreactMessageEndpoint } from './modules/posts/unreact-message.ts';
import { ListMessageReactionsContract, listMessageReactions } from './modules/posts/list-message-reactions.ts';
import { RecordSeenContract, recordSeen } from './modules/posts/record-seen.ts';
import { ListSeenContract, listSeen } from './modules/posts/list-seen.ts';
import { SavePostContract, savePost } from './modules/posts/save-post.ts';
import { UnsavePostContract, unsavePost } from './modules/posts/unsave-post.ts';
import { ListSavedContract, listSaved } from './modules/posts/list-saved.ts';
import { CreateReportContract, createReport } from './modules/posts/create-report.ts';
import { GetTemplateContract, getTemplate } from './modules/posts/get-template.ts';
import { ShareCardContract, shareCard } from './modules/posts/share-card.ts';
import { UploadMediaContract, uploadMedia } from './modules/media/upload-media.ts';
import { ReadMediaContract, readMedia } from './modules/media/read-media.ts';
import { GetTermsContract, getTerms } from './modules/legales/get-terms.ts';
import { GetPrivacyContract, getPrivacy } from './modules/legales/get-privacy.ts';
import { GetRulesContract, getRules } from './modules/legales/get-rules.ts';
import { AcceptTermsContract, acceptTerms } from './modules/legales/accept-terms.ts';
import { CreateGroupContract, createGroup } from './modules/groups/create-group.ts';
import { GetGroupContract, getGroup } from './modules/groups/get-group.ts';
import { UpdateGroupContract, updateGroup } from './modules/groups/update-group.ts';
import { DeleteGroupContract, deleteGroup } from './modules/groups/delete-group.ts';
import { RequestJoinContract, requestJoin } from './modules/groups/request-join.ts';
import { JoinGroupContract, joinGroup } from './modules/groups/join-group.ts';
import { InviteMemberContract, inviteMember, InviteMemberAliasContract, inviteMemberAlias } from './modules/groups/invite-member.ts';
import { AcceptMemberContract, acceptMember } from './modules/groups/accept-member.ts';
import { RejectMemberContract, rejectMember } from './modules/groups/reject-member.ts';
import { LeaveGroupContract, leaveGroup } from './modules/groups/leave-group.ts';
import { RemoveMemberContract, removeMember } from './modules/groups/remove-member.ts';
import { ChangeRoleContract, changeRole } from './modules/groups/change-role.ts';
import { TransferGroupContract, transferGroup } from './modules/groups/transfer-group.ts';
import { ListMembersContract, listMembers } from './modules/groups/list-members.ts';
import { GetMembershipContract, getMembership } from './modules/groups/get-membership.ts';
import { ListMyGroupsContract, listMyGroups } from './modules/groups/list-my-groups.ts';
import { RegisterContract, register, RegisterWithSessionContract, registerWithSession } from './modules/auth/register.ts';
import { LoginContract, login, LoginAliasContract, loginAlias } from './modules/auth/login.ts';
import { LogoutContract, logout, SessionMeContract, sessionMe } from './modules/auth/session.ts';
import {
	RequestEmailVerifyContract,
	requestEmailVerify,
	RequestPhoneVerifyContract,
	requestPhoneVerify,
	ConfirmEmailVerifyContract,
	confirmEmailVerify,
	ConfirmPhoneVerifyContract,
	confirmPhoneVerify
} from './modules/auth/verify.ts';
import {
	RequestRecoveryContract,
	requestRecovery,
	RequestAccountRecoveryContract,
	requestAccountRecovery,
	ResetAccountRecoveryContract,
	resetAccountRecovery,
	ResetRecoveryContract,
	resetRecovery
} from './modules/auth/recovery.ts';
import { ListSessionsContract, listSessions, CloseSessionContract, closeSession, CloseOtherSessionsContract, closeOtherSessions } from './modules/auth/sessions.ts';
import { ChangePasswordContract, RequestEmailChangeContract, RequestEmailChangeAliasContract, ConfirmEmailChangeContract, ChangePhoneContract, RequestPhoneChangeContract, ConfirmPhoneChangeContract, SelfDeleteContract } from './modules/auth/account-schemas.ts';
import { changePassword, requestEmailChange, requestEmailChangeAlias, confirmEmailChange, changePhone, requestPhoneChange, confirmPhoneChange, ContactInfoContract, contactInfo, selfDelete } from './modules/auth/account.ts';
import { UpdateProfileContract, updateProfile } from './modules/auth/profile.ts';
import {
	ReadSettingsContract,
	readSettings,
	WriteSettingsContract,
	writeSettings,
	RequestExportContract,
	requestExport,
	DownloadExportContract,
	downloadExport,
	RequestDataAliasContract,
	requestDataAlias,
	DownloadDataAliasContract,
	downloadDataAlias
} from './modules/auth/privacy.ts';
import { FeedContract, feed } from './modules/world/feed.ts';
import { SearchGroupsContract, SearchPeopleContract, searchGroups, searchPeople } from './modules/world/search.ts';
import { UpdatePhotoContract, updatePhoto, UpdatePhotoAliasContract, updatePhotoAlias } from './modules/world/update-photo.ts';
import { ReadPhotoContract, readPhoto, ReadPhotoAliasContract, readPhotoAlias } from './modules/world/read-photo.ts';
import { UpdateBioContract, updateBio } from './modules/world/update-bio.ts';
import { ReadBioContract, readBio } from './modules/world/read-bio.ts';
import { ReadNamesContract, readNames } from './modules/world/read-names.ts';
import { UpdateNamesContract, updateNames } from './modules/world/update-names.ts';
import { GetMemoriaContract, getMemoria } from './modules/world/get-memoria.ts';
import { ListOwnAttributesContract, listOwnAttributes } from './modules/world/list-own-attributes.ts';
import { ReplaceAttributesContract, replaceAttributes } from './modules/world/replace-attributes.ts';
import { UpsertAttributeContract, upsertAttribute, UpsertAttributeAliasContract, upsertAttributeAlias } from './modules/world/upsert-attribute.ts';
import { DeleteAttributeContract, deleteAttribute, DeleteAttributeAliasContract, deleteAttributeAlias } from './modules/world/delete-attribute.ts';
import { SetAttributeVisibilityContract, setAttributeVisibility, SetAttributeVisibilityAliasContract, setAttributeVisibilityAlias } from './modules/world/set-attribute-visibility.ts';
import { ListPublicAttributesContract, listPublicAttributes } from './modules/world/list-public-attributes.ts';
import { GetPublicProfileContract, getPublicProfile, GetPublicProfileAliasContract, getPublicProfileAlias } from './modules/world/get-public-profile.ts';
import { UpdateStoreContract, updateStore } from './modules/world/update-store.ts';
import { FollowUserContract, followUser } from './modules/social/follow-user.ts';
import { UnfollowUserContract, unfollowUser } from './modules/social/unfollow-user.ts';
import { GetTieContract, getTie } from './modules/social/get-tie.ts';
import { AddCloseContract, addClose, AddCloseAliasContract, addCloseAlias } from './modules/social/add-close.ts';
import { RemoveCloseContract, removeClose, RemoveCloseAliasContract, removeCloseAlias } from './modules/social/remove-close.ts';
import { BOND_APPS } from './modules/social/bond.ts';
import { BlockUserContract, blockUser } from './modules/social/block-user.ts';
import { UnblockUserContract, unblockUser } from './modules/social/unblock-user.ts';
import { MuteUserContract, muteUser } from './modules/social/mute-user.ts';
import { UnmuteUserContract, unmuteUser } from './modules/social/unmute-user.ts';
import { ListBlockedContract, listBlocked } from './modules/social/list-blocked.ts';
import { ListMutedContract, listMuted } from './modules/social/list-muted.ts';
import { ListFollowersContract, listFollowers } from './modules/social/list-followers.ts';
import { SuggestAccountsContract, suggestAccounts } from './modules/social/suggest-accounts.ts';
import { ListFollowingContract, listFollowing } from './modules/social/list-following.ts';
import { GetCountersContract, getCounters } from './modules/social/get-counters.ts';
import { ListRequestsContract, listRequests, ListRequestsAliasContract, listRequestsAlias } from './modules/social/list-requests.ts';
import { AcceptRequestContract, acceptRequest, AcceptRequestAliasContract, acceptRequestAlias } from './modules/social/accept-request.ts';
import { RejectRequestContract, rejectRequest, RejectRequestAliasContract, rejectRequestAlias } from './modules/social/reject-request.ts';
import { ListNotificationsContract, listNotifications } from './modules/social/list-notifications.ts';
import { GetUnreadCountContract, getUnreadCount } from './modules/social/get-unread-count.ts';
import { MarkNotificationReadContract, markNotificationRead, MarkNotificationReadAliasContract, markNotificationReadAlias } from './modules/social/mark-notification-read.ts';
import { MarkAllReadContract, markAllRead, MarkAllReadAliasContract, markAllReadAlias } from './modules/social/mark-all-read.ts';
import { ListInboxContract, listInbox } from './modules/social/list-inbox.ts';
import { ReadChatContract, readChat } from './modules/social/read-chat.ts';
import { SendDirectContract, sendDirect, SendDirectAliasContract, sendDirectAlias } from './modules/social/send-direct.ts';
import { EditDirectContract, editDirect } from './modules/social/edit-direct.ts';
import { DeleteDirectContract, deleteDirect } from './modules/social/delete-direct.ts';
import { MarkConversationReadContract, markConversationRead } from './modules/social/mark-conversation-read.ts';
import { UpdateConversationStateContract, updateConversationState } from './modules/social/update-conversation-state.ts';
import { AcceptConversationContract, acceptConversation } from './modules/social/accept-conversation.ts';
import { RejectConversationContract, rejectConversation } from './modules/social/reject-conversation.ts';
import { GetRootContract, getRoot } from './modules/health/get-root.ts';
import { HeadRootContract, headRoot } from './modules/health/head-root.ts';
import { GetReadinessContract, getReadiness } from './modules/health/get-readiness.ts';
import { GetMetricsContract, getMetrics } from './modules/health/get-metrics.ts';
import { ListUsersContract, listUsers } from './modules/admin/list-users.ts';
import { ChangeUserRoleContract, changeUserRole } from './modules/admin/change-user-role.ts';
import { DeleteUserContract, deleteUser } from './modules/admin/delete-user.ts';
import { RestoreUserContract, restoreUser, RestoreUserAliasContract, restoreUserAlias } from './modules/admin/restore-user.ts';
import { ListReportsContract, listReports } from './modules/admin/list-reports.ts';
import { UpdateReportContract, updateReport } from './modules/admin/resolve-report.ts';
import { ListQueueContract, listQueue } from './modules/admin/list-queue.ts';
import { ModerateActContract, moderateAct } from './modules/admin/resolve-report.ts';
import { LiftSuspensionContract, liftSuspension } from './modules/admin/lift-suspension.ts';
import { CreateCategoryContract, createCategory } from './modules/admin/create-category.ts';
import { DeactivateCategoryContract, deactivateCategory } from './modules/admin/deactivate-category.ts';
import { ListAuditContract, listAudit } from './modules/admin/list-audit.ts';

/** Every migrated endpoint: its contract (for docs) and its app (for mount). */
export const apiRoutes: Array<{ contract: Contract; app: Hono }> = [
	{ contract: EventsContract, app: eventChannel },
	{ contract: ListCategoriesContract, app: listCategories },
	{ contract: CreatePostContract, app: createPost },
	{ contract: ListPostsContract, app: listPosts },
	{ contract: GetPostContract, app: getPost },
	{ contract: UpdatePostContract, app: updatePost },
	{ contract: ResolvePostContract, app: resolvePost },
	{ contract: DeletePostContract, app: deletePost },
	{ contract: ListMessagesContract, app: listMessages },
	{ contract: CreateMessageContract, app: createMessage },
	{ contract: UpdateMessageContract, app: updateMessage },
	{ contract: DeleteMessageContract, app: deleteMessage },
	{ contract: SetMeetupContract, app: setMeetup },
	{ contract: JoinPostContract, app: joinPost },
	{ contract: LeaveJoinContract, app: leaveJoin },
	{ contract: ReactPostContract, app: reactPost },
	{ contract: UnreactPostContract, app: unreactPost },
	{ contract: VotePollContract, app: votePoll },
	{ contract: PollResultsContract, app: pollResults },
	{ contract: LinkPreviewContract, app: linkPreview },
	{ contract: ListReactionsContract, app: listReactions },
	{ contract: GetVerdictContract, app: getVerdict },
	{ contract: ReactMessageContract, app: reactMessageEndpoint },
	{ contract: UnreactMessageContract, app: unreactMessageEndpoint },
	{ contract: ListMessageReactionsContract, app: listMessageReactions },
	{ contract: RecordSeenContract, app: recordSeen },
	{ contract: ListSeenContract, app: listSeen },
	{ contract: SavePostContract, app: savePost },
	{ contract: UnsavePostContract, app: unsavePost },
	{ contract: ListSavedContract, app: listSaved },
	{ contract: CreateReportContract, app: createReport },
	{ contract: GetTemplateContract, app: getTemplate },
	{ contract: ShareCardContract, app: shareCard },
	{ contract: UploadMediaContract, app: uploadMedia },
	{ contract: ReadMediaContract, app: readMedia },
	{ contract: GetTermsContract, app: getTerms },
	{ contract: GetPrivacyContract, app: getPrivacy },
	{ contract: GetRulesContract, app: getRules },
	{ contract: AcceptTermsContract, app: acceptTerms },
	{ contract: CreateGroupContract, app: createGroup },
	{ contract: ListMyGroupsContract, app: listMyGroups },
	{ contract: GetGroupContract, app: getGroup },
	{ contract: UpdateGroupContract, app: updateGroup },
	{ contract: DeleteGroupContract, app: deleteGroup },
	{ contract: RequestJoinContract, app: requestJoin },
	{ contract: JoinGroupContract, app: joinGroup },
	{ contract: InviteMemberContract, app: inviteMember },
	{ contract: InviteMemberAliasContract, app: inviteMemberAlias },
	{ contract: AcceptMemberContract, app: acceptMember },
	{ contract: RejectMemberContract, app: rejectMember },
	{ contract: LeaveGroupContract, app: leaveGroup },
	{ contract: RemoveMemberContract, app: removeMember },
	{ contract: ChangeRoleContract, app: changeRole },
	{ contract: TransferGroupContract, app: transferGroup },
	{ contract: ListMembersContract, app: listMembers },
	{ contract: GetMembershipContract, app: getMembership },
	{ contract: RegisterContract, app: register },
	{ contract: RegisterWithSessionContract, app: registerWithSession },
	{ contract: LoginContract, app: login },
	{ contract: LoginAliasContract, app: loginAlias },
	{ contract: LogoutContract, app: logout },
	{ contract: SessionMeContract, app: sessionMe },
	{ contract: RequestEmailVerifyContract, app: requestEmailVerify },
	{ contract: RequestPhoneVerifyContract, app: requestPhoneVerify },
	{ contract: ConfirmEmailVerifyContract, app: confirmEmailVerify },
	{ contract: ConfirmPhoneVerifyContract, app: confirmPhoneVerify },
	{ contract: RequestRecoveryContract, app: requestRecovery },
	{ contract: RequestAccountRecoveryContract, app: requestAccountRecovery },
	{ contract: ResetAccountRecoveryContract, app: resetAccountRecovery },
	{ contract: ResetRecoveryContract, app: resetRecovery },
	{ contract: ListSessionsContract, app: listSessions },
	{ contract: CloseSessionContract, app: closeSession },
	{ contract: CloseOtherSessionsContract, app: closeOtherSessions },
	{ contract: ChangePasswordContract, app: changePassword },
	{ contract: RequestEmailChangeContract, app: requestEmailChange },
	{ contract: RequestEmailChangeAliasContract, app: requestEmailChangeAlias },
	{ contract: ConfirmEmailChangeContract, app: confirmEmailChange },
	{ contract: ChangePhoneContract, app: changePhone },
	{ contract: RequestPhoneChangeContract, app: requestPhoneChange },
	{ contract: ConfirmPhoneChangeContract, app: confirmPhoneChange },
	{ contract: ContactInfoContract, app: contactInfo },
	{ contract: SelfDeleteContract, app: selfDelete },
	{ contract: UpdateProfileContract, app: updateProfile },
	{ contract: ReadSettingsContract, app: readSettings },
	{ contract: WriteSettingsContract, app: writeSettings },
	{ contract: RequestExportContract, app: requestExport },
	{ contract: DownloadExportContract, app: downloadExport },
	{ contract: RequestDataAliasContract, app: requestDataAlias },
	{ contract: DownloadDataAliasContract, app: downloadDataAlias },
	{ contract: FeedContract, app: feed },
	{ contract: SearchPeopleContract, app: searchPeople },
	{ contract: SearchGroupsContract, app: searchGroups },
	{ contract: UpdatePhotoContract, app: updatePhoto },
	{ contract: UpdatePhotoAliasContract, app: updatePhotoAlias },
	{ contract: ReadPhotoContract, app: readPhoto },
	{ contract: ReadPhotoAliasContract, app: readPhotoAlias },
	{ contract: UpdateBioContract, app: updateBio },
	{ contract: ReadBioContract, app: readBio },
	{ contract: ReadNamesContract, app: readNames },
	{ contract: UpdateNamesContract, app: updateNames },
	{ contract: GetMemoriaContract, app: getMemoria },
	{ contract: ListOwnAttributesContract, app: listOwnAttributes },
	{ contract: ReplaceAttributesContract, app: replaceAttributes },
	{ contract: UpsertAttributeContract, app: upsertAttribute },
	{ contract: UpsertAttributeAliasContract, app: upsertAttributeAlias },
	{ contract: DeleteAttributeContract, app: deleteAttribute },
	{ contract: DeleteAttributeAliasContract, app: deleteAttributeAlias },
	{ contract: SetAttributeVisibilityContract, app: setAttributeVisibility },
	{ contract: SetAttributeVisibilityAliasContract, app: setAttributeVisibilityAlias },
	{ contract: ListPublicAttributesContract, app: listPublicAttributes },
	{ contract: GetPublicProfileContract, app: getPublicProfile },
	{ contract: GetPublicProfileAliasContract, app: getPublicProfileAlias },
	{ contract: UpdateStoreContract, app: updateStore },
	{ contract: FollowUserContract, app: followUser },
	{ contract: UnfollowUserContract, app: unfollowUser },
	{ contract: GetTieContract, app: getTie },
	{ contract: AddCloseContract, app: addClose },
	{ contract: AddCloseAliasContract, app: addCloseAlias },
	{ contract: RemoveCloseContract, app: removeClose },
	...BOND_APPS.flatMap(({ ask, drop }) => [
		{ contract: ask.contract, app: ask.app },
		{ contract: drop.contract, app: drop.app }
	]),
	{ contract: RemoveCloseAliasContract, app: removeCloseAlias },
	{ contract: BlockUserContract, app: blockUser },
	{ contract: UnblockUserContract, app: unblockUser },
	{ contract: MuteUserContract, app: muteUser },
	{ contract: UnmuteUserContract, app: unmuteUser },
	{ contract: ListBlockedContract, app: listBlocked },
	{ contract: ListMutedContract, app: listMuted },
	{ contract: ListFollowersContract, app: listFollowers },
	{ contract: SuggestAccountsContract, app: suggestAccounts },
	{ contract: ListFollowingContract, app: listFollowing },
	{ contract: GetCountersContract, app: getCounters },
	{ contract: ListRequestsContract, app: listRequests },
	{ contract: ListRequestsAliasContract, app: listRequestsAlias },
	{ contract: AcceptRequestContract, app: acceptRequest },
	{ contract: AcceptRequestAliasContract, app: acceptRequestAlias },
	{ contract: RejectRequestContract, app: rejectRequest },
	{ contract: RejectRequestAliasContract, app: rejectRequestAlias },
	{ contract: ListNotificationsContract, app: listNotifications },
	{ contract: GetUnreadCountContract, app: getUnreadCount },
	{ contract: MarkNotificationReadContract, app: markNotificationRead },
	{ contract: MarkNotificationReadAliasContract, app: markNotificationReadAlias },
	{ contract: MarkAllReadContract, app: markAllRead },
	{ contract: MarkAllReadAliasContract, app: markAllReadAlias },
	{ contract: ListInboxContract, app: listInbox },
	{ contract: ReadChatContract, app: readChat },
	{ contract: SendDirectContract, app: sendDirect },
	{ contract: SendDirectAliasContract, app: sendDirectAlias },
	{ contract: EditDirectContract, app: editDirect },
	{ contract: DeleteDirectContract, app: deleteDirect },
	{ contract: MarkConversationReadContract, app: markConversationRead },
	{ contract: UpdateConversationStateContract, app: updateConversationState },
	{ contract: AcceptConversationContract, app: acceptConversation },
	{ contract: RejectConversationContract, app: rejectConversation },
	{ contract: GetRootContract, app: getRoot },
	{ contract: HeadRootContract, app: headRoot },
	{ contract: GetReadinessContract, app: getReadiness },
	{ contract: GetMetricsContract, app: getMetrics },
	{ contract: ListUsersContract, app: listUsers },
	{ contract: ChangeUserRoleContract, app: changeUserRole },
	{ contract: DeleteUserContract, app: deleteUser },
	{ contract: RestoreUserContract, app: restoreUser },
	{ contract: RestoreUserAliasContract, app: restoreUserAlias },
	{ contract: ListReportsContract, app: listReports },
	{ contract: UpdateReportContract, app: updateReport },
	{ contract: ListQueueContract, app: listQueue },
	{ contract: ModerateActContract, app: moderateAct },
	{ contract: LiftSuspensionContract, app: liftSuspension },
	{ contract: CreateCategoryContract, app: createCategory },
	{ contract: DeactivateCategoryContract, app: deactivateCategory },
	{ contract: ListAuditContract, app: listAudit }
];

/** Mounts all api/* endpoints on the main app. Paths come from contracts. */
export const mountApi = <E extends Env>(app: Hono<E>): void => {
	for (const { app: sub } of apiRoutes) app.route('/', sub);
};

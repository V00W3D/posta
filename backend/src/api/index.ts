import { FichaCuentaContract, leerFicha, GuardarDatosContract, guardarDatos } from './modules/auth/datos.ts';
import { CrearPareoContract, crearPareo, EstadoPareoContract, estadoPareo, AutorizarPareoContract, autorizarPareo, FichaPareoContract, fichaPareo } from './modules/auth/pareo.ts';
// TYPE: Declarative/Data
// ROLE: The single registry of the new api/* endpoints.
// RESPONSIBILITY: Listing every {contract, app} pair so the main app mounts
// them all and the OpenAPI/Scalar docs generate from the same source.
// DEFINES: apiRoutes (mount all + export contracts).

import type { Env, Hono } from 'hono';
import type { Contract } from './contract.ts';
import { EventsContract, eventChannel } from './modules/events/socket.ts';
import { ListCanalesContract, listCanales } from './modules/posts/board.ts';
import { CreatePostContract, createPost } from './modules/posts/writing.ts';
import { ListPostsContract, listPosts } from './modules/posts/board.ts';
import { GetPostContract, getPost } from './modules/posts/board.ts';
import { UpdatePostContract, updatePost } from './modules/posts/writing.ts';
import { DeletePostContract, deletePost } from './modules/posts/writing.ts';
import { ListMessagesContract, listMessages } from './modules/posts/messages.ts';
import { CreateMessageContract, createMessage } from './modules/posts/messages.ts';
import { UpdateMessageContract, updateMessage } from './modules/posts/messages.ts';
import { DeleteMessageContract, deleteMessage } from './modules/posts/messages.ts';
import { SetMeetupContract, setMeetup } from './modules/posts/meetups.ts';
import { JoinPostContract, joinPost } from './modules/posts/meetups.ts';
import { LeaveJoinContract, leaveJoin } from './modules/posts/meetups.ts';
import { ConfirmAttendanceContract, confirmAttendance } from './modules/posts/asistencia.ts';
import { CancelAttendanceContract, cancelAttendance } from './modules/posts/asistencia.ts';
import { ListAttendeesContract, listAttendees } from './modules/posts/asistencia.ts';
import { ListOffersContract, listOffers } from './modules/posts/offers.ts';
import { DecideAttendanceContract, decideAttendance } from './modules/posts/asistencia.ts';
import { ReactPostContract, reactPost } from './modules/posts/reactions.ts';
import { UnreactPostContract, unreactPost } from './modules/posts/reactions.ts';
import { VotePollContract, votePoll, PollResultsContract, pollResults } from './modules/posts/verdict.ts';
import { LinkPreviewContract, linkPreview } from './modules/posts/link-preview.ts';
import { ListReactionsContract, listReactions } from './modules/posts/reactions.ts';
import { ReactMessageContract, reactMessageEndpoint } from './modules/posts/reactions.ts';
import { UnreactMessageContract, unreactMessageEndpoint } from './modules/posts/reactions.ts';
import { ListMessageReactionsContract, listMessageReactions } from './modules/posts/reactions.ts';
import { RecordSeenContract, recordSeen } from './modules/posts/seen.ts';
import { ListSeenContract, listSeen } from './modules/posts/seen.ts';
import { SavePostContract, savePost } from './modules/posts/saved.ts';
import { UnsavePostContract, unsavePost } from './modules/posts/saved.ts';
import { ListSavedContract, listSaved } from './modules/posts/saved.ts';
import { CreateReportContract, createReport } from './modules/posts/base.ts';
import { ShareCardContract, shareCard } from './modules/posts/share-card.ts';
import { PostPdfContract, postPdf } from './modules/posts/pdf.ts';
import { UploadMediaContract, uploadMedia } from './modules/media/files.ts';
import { ReadMediaContract, readMedia } from './modules/media/files.ts';
import { GetTermsContract, getTerms } from './modules/legales/docs.ts';
import { GetPrivacyContract, getPrivacy } from './modules/legales/docs.ts';
import { GetRulesContract, getRules } from './modules/legales/docs.ts';
import { AcceptTermsContract, acceptTerms } from './modules/legales/docs.ts';
import { CreateGroupContract, createGroup } from './modules/groups/boards.ts';
import { GetGroupContract, getGroup } from './modules/groups/boards.ts';
import { UpdateGroupContract, updateGroup } from './modules/groups/boards.ts';
import { DeleteGroupContract, deleteGroup } from './modules/groups/boards.ts';
import { UpsertMemberContract, upsertMember } from './modules/groups/members.ts';
import { RemoveMemberContract, removeMember } from './modules/groups/members.ts';
import { ChangeMemberContract, changeMember } from './modules/groups/members.ts';
import { ListMembersContract, listMembers } from './modules/groups/members.ts';
import { GetMembershipContract, getMembership } from './modules/groups/members.ts';
import { ListMyGroupsContract, listMyGroups } from './modules/groups/boards.ts';
import { ListGroupsContract, listGroups } from './modules/groups/boards.ts';
import { RegisterContract, register } from './modules/auth/access.ts';
import { LoginContract, login } from './modules/auth/access.ts';
import { LogoutContract, logout } from './modules/auth/access.ts';
import { TwoFactorStatusContract, twoFactorStatus, SetupTwoFactorContract, setupTwoFactor, UpdateTwoFactorContract, updateTwoFactor, ConfirmChallengeContract, confirmChallenge } from './modules/auth/two-factor.ts';
import { SessionMeContract, sessionMe } from './modules/auth/access.ts';
import { RequestVerificationContract, requestVerificationCode, ConfirmVerificationContract, confirmVerificationCode } from './modules/auth/verify.ts';
import { RequestAccountRecoveryContract, requestAccountRecovery, ResetAccountRecoveryContract, resetAccountRecovery } from './modules/auth/recovery.ts';
import { ListSessionsContract, listSessions, CloseSessionContract, closeSession, CloseOtherSessionsContract, closeOtherSessions } from './modules/auth/sessions.ts';
import { ChangePasswordContract, UpdateContactContract, SelfDeleteContract } from './modules/auth/account-schemas.ts';
import { changePassword, updateContact, ContactInfoContract, contactInfo, selfDelete } from './modules/auth/account.ts';
import { ReadOwnProfileContract, readOwnProfile, UpdateProfileContract, updateProfile } from './modules/auth/profile.ts';
import {
	ReadSettingsContract,
	readSettings,
	WriteSettingsContract,
	writeSettings,
	RequestExportContract,
	requestExport,
	DownloadExportContract,
	downloadExport
} from './modules/auth/privacy.ts';
import { SearchUsersContract, searchUsers } from './modules/world/profile.ts';
import { GetMemoriaContract, getMemoria } from './modules/world/profile.ts';
import { ListOwnAttributesContract, listOwnAttributes } from './modules/world/attributes.ts';
import { ReplaceAttributesContract, replaceAttributes } from './modules/world/attributes.ts';
import { UpsertAttributeContract, upsertAttribute } from './modules/world/attributes.ts';
import { DeleteAttributeContract, deleteAttribute } from './modules/world/attributes.ts';
import { SetAttributeVisibilityContract, setAttributeVisibility } from './modules/world/attributes.ts';
import { ListPublicAttributesContract, listPublicAttributes } from './modules/world/attributes.ts';
import { GetPublicProfileContract, getPublicProfile } from './modules/world/profile.ts';
import { FollowUserContract, followUser } from './modules/social/ties.ts';
import { UnfollowUserContract, unfollowUser } from './modules/social/ties.ts';
import { AddCloseContract, addClose } from './modules/social/ties.ts';
import { RemoveCloseContract, removeClose } from './modules/social/ties.ts';
import { BOND_APPS } from './modules/social/ties.ts';
import { BlockUserContract, blockUser } from './modules/social/blocks.ts';
import { UnblockUserContract, unblockUser } from './modules/social/blocks.ts';
import { MuteUserContract, muteUser } from './modules/social/blocks.ts';
import { UnmuteUserContract, unmuteUser } from './modules/social/blocks.ts';
import { ListBlockedContract, listBlocked, ListMutedContract, listMuted } from './modules/social/blocks.ts';
import { SuggestAccountsContract, suggestAccounts } from './modules/social/network.ts';
import { ListRequestsContract, listRequests, RespondRequestContract, respondRequest } from './modules/social/ties.ts';
import { GetUnreadCountContract, getUnreadCount, ListNotificationsContract, listNotifications } from './modules/social/notifications.ts';
import { MarkNotificationReadContract, markNotificationRead } from './modules/social/notifications.ts';
import { MarkAllReadContract, markAllRead } from './modules/social/notifications.ts';
import {
	PushKeyContract,
	RemovePushContract,
	SubscribePushContract,
	pushKey,
	removePush,
	subscribePush
} from './modules/social/notifications.ts';
import { ListInboxContract, listInbox } from './modules/social/direct.ts';
import { ReadChatContract, readChat } from './modules/social/direct.ts';
import { SendDirectContract, sendDirect } from './modules/social/direct.ts';
import { EditDirectContract, editDirect } from './modules/social/direct.ts';
import { DeleteDirectContract, deleteDirect } from './modules/social/direct.ts';
import { OpenConversationContract, openConversation } from './modules/social/direct.ts';
import { UpdateConversationContract, updateConversation } from './modules/social/direct.ts';
import { VoteContract, vote } from './modules/social/direct.ts';
import { CloseChatContract, closeChat } from './modules/social/direct.ts';
import { GetDealContract, getDeal } from './modules/social/acuerdo.ts';
import { GetRootContract, getRoot } from './modules/health/probes.ts';
import { HeadRootContract, headRoot } from './modules/health/probes.ts';
import { GetReadinessContract, getReadiness } from './modules/health/probes.ts';
import { ListUsersContract, listUsers } from './modules/admin/users.ts';
import { ChangeUserRoleContract, changeUserRole } from './modules/admin/users.ts';
import { DeleteUserContract, deleteUser } from './modules/admin/users.ts';
import { RestoreUserContract, restoreUser } from './modules/admin/users.ts';
import { ListReportsContract, listReports } from './modules/admin/moderation.ts';
import { UpdateReportContract, updateReport } from './modules/admin/moderation.ts';
import { ListQueueContract, listQueue } from './modules/admin/moderation.ts';
import { ModerateActContract, moderateAct } from './modules/admin/moderation.ts';
import { LiftSuspensionContract, liftSuspension } from './modules/admin/moderation.ts';
import { ListAuditContract, listAudit } from './modules/admin/moderation.ts';
import { ReadCarpetaContract, readCarpeta } from './modules/admin/carpeta.ts';

/** Every migrated endpoint: its contract (for docs) and its app (for mount). */
export const apiRoutes: Array<{ contract: Contract; app: Hono }> = [
	{ contract: EventsContract, app: eventChannel },
	{ contract: ListCanalesContract, app: listCanales },
	{ contract: CreatePostContract, app: createPost },
	{ contract: ListPostsContract, app: listPosts },
	{ contract: GetPostContract, app: getPost },
	{ contract: UpdatePostContract, app: updatePost },
	{ contract: DeletePostContract, app: deletePost },
	{ contract: ListMessagesContract, app: listMessages },
	{ contract: CreateMessageContract, app: createMessage },
	{ contract: UpdateMessageContract, app: updateMessage },
	{ contract: DeleteMessageContract, app: deleteMessage },
	{ contract: SetMeetupContract, app: setMeetup },
	{ contract: JoinPostContract, app: joinPost },
	{ contract: ConfirmAttendanceContract, app: confirmAttendance },
	{ contract: CancelAttendanceContract, app: cancelAttendance },
	{ contract: ListAttendeesContract, app: listAttendees },
	{ contract: ListOffersContract, app: listOffers },
	{ contract: DecideAttendanceContract, app: decideAttendance },
	{ contract: LeaveJoinContract, app: leaveJoin },
	{ contract: ReactPostContract, app: reactPost },
	{ contract: UnreactPostContract, app: unreactPost },
	{ contract: VotePollContract, app: votePoll },
	{ contract: PollResultsContract, app: pollResults },
	{ contract: LinkPreviewContract, app: linkPreview },
	{ contract: ListReactionsContract, app: listReactions },
	{ contract: ReactMessageContract, app: reactMessageEndpoint },
	{ contract: UnreactMessageContract, app: unreactMessageEndpoint },
	{ contract: ListMessageReactionsContract, app: listMessageReactions },
	{ contract: RecordSeenContract, app: recordSeen },
	{ contract: ListSeenContract, app: listSeen },
	{ contract: SavePostContract, app: savePost },
	{ contract: UnsavePostContract, app: unsavePost },
	{ contract: ListSavedContract, app: listSaved },
	{ contract: CreateReportContract, app: createReport },
	{ contract: ShareCardContract, app: shareCard },
	{ contract: PostPdfContract, app: postPdf },
	{ contract: UploadMediaContract, app: uploadMedia },
	{ contract: ReadMediaContract, app: readMedia },
	{ contract: GetTermsContract, app: getTerms },
	{ contract: GetPrivacyContract, app: getPrivacy },
	{ contract: GetRulesContract, app: getRules },
	{ contract: AcceptTermsContract, app: acceptTerms },
	{ contract: CreateGroupContract, app: createGroup },
	{ contract: ListMyGroupsContract, app: listMyGroups },
	{ contract: ListGroupsContract, app: listGroups },
	{ contract: GetGroupContract, app: getGroup },
	{ contract: UpdateGroupContract, app: updateGroup },
	{ contract: DeleteGroupContract, app: deleteGroup },
	{ contract: UpsertMemberContract, app: upsertMember },
	{ contract: RemoveMemberContract, app: removeMember },
	{ contract: ChangeMemberContract, app: changeMember },
	{ contract: ListMembersContract, app: listMembers },
	{ contract: GetMembershipContract, app: getMembership },
	{ contract: RegisterContract, app: register },
	{ contract: LoginContract, app: login },
	{ contract: LogoutContract, app: logout },
	{ contract: TwoFactorStatusContract, app: twoFactorStatus },
	{ contract: SetupTwoFactorContract, app: setupTwoFactor },
	{ contract: UpdateTwoFactorContract, app: updateTwoFactor },
	{ contract: ConfirmChallengeContract, app: confirmChallenge },
	{ contract: SessionMeContract, app: sessionMe },
	{ contract: RequestVerificationContract, app: requestVerificationCode },
	{ contract: ConfirmVerificationContract, app: confirmVerificationCode },
	{ contract: RequestAccountRecoveryContract, app: requestAccountRecovery },
	{ contract: ResetAccountRecoveryContract, app: resetAccountRecovery },
	{ contract: ListSessionsContract, app: listSessions },
	{ contract: CloseSessionContract, app: closeSession },
	{ contract: CloseOtherSessionsContract, app: closeOtherSessions },
	{ contract: ChangePasswordContract, app: changePassword },
	{ contract: CrearPareoContract, app: crearPareo },
	{ contract: EstadoPareoContract, app: estadoPareo },
	{ contract: FichaPareoContract, app: fichaPareo },
	{ contract: FichaCuentaContract, app: leerFicha },
	{ contract: GuardarDatosContract, app: guardarDatos },
	{ contract: AutorizarPareoContract, app: autorizarPareo },
	{ contract: UpdateContactContract, app: updateContact },
	{ contract: ContactInfoContract, app: contactInfo },
	{ contract: SelfDeleteContract, app: selfDelete },
	{ contract: ReadOwnProfileContract, app: readOwnProfile },
	{ contract: UpdateProfileContract, app: updateProfile },
	{ contract: ReadSettingsContract, app: readSettings },
	{ contract: WriteSettingsContract, app: writeSettings },
	{ contract: RequestExportContract, app: requestExport },
	{ contract: DownloadExportContract, app: downloadExport },
	{ contract: SearchUsersContract, app: searchUsers },
	{ contract: GetMemoriaContract, app: getMemoria },
	{ contract: ListOwnAttributesContract, app: listOwnAttributes },
	{ contract: ReplaceAttributesContract, app: replaceAttributes },
	{ contract: UpsertAttributeContract, app: upsertAttribute },
	{ contract: DeleteAttributeContract, app: deleteAttribute },
	{ contract: SetAttributeVisibilityContract, app: setAttributeVisibility },
	{ contract: ListPublicAttributesContract, app: listPublicAttributes },
	{ contract: GetPublicProfileContract, app: getPublicProfile },
	{ contract: FollowUserContract, app: followUser },
	{ contract: UnfollowUserContract, app: unfollowUser },
	{ contract: AddCloseContract, app: addClose },
	{ contract: RemoveCloseContract, app: removeClose },
	...BOND_APPS.flatMap(({ ask, drop }) => [
		{ contract: ask.contract, app: ask.app },
		{ contract: drop.contract, app: drop.app }
	]),
	{ contract: BlockUserContract, app: blockUser },
	{ contract: UnblockUserContract, app: unblockUser },
	{ contract: MuteUserContract, app: muteUser },
	{ contract: UnmuteUserContract, app: unmuteUser },
	{ contract: ListBlockedContract, app: listBlocked },
	{ contract: ListMutedContract, app: listMuted },
	{ contract: SuggestAccountsContract, app: suggestAccounts },
	{ contract: ListRequestsContract, app: listRequests },
	{ contract: RespondRequestContract, app: respondRequest },
	{ contract: ListNotificationsContract, app: listNotifications },
	{ contract: GetUnreadCountContract, app: getUnreadCount },
	{ contract: MarkNotificationReadContract, app: markNotificationRead },
	{ contract: MarkAllReadContract, app: markAllRead },
	{ contract: SubscribePushContract, app: subscribePush },
	{ contract: RemovePushContract, app: removePush },
	{ contract: PushKeyContract, app: pushKey },
	{ contract: ListInboxContract, app: listInbox },
	{ contract: ReadChatContract, app: readChat },
	{ contract: SendDirectContract, app: sendDirect },
	{ contract: EditDirectContract, app: editDirect },
	{ contract: DeleteDirectContract, app: deleteDirect },
	{ contract: OpenConversationContract, app: openConversation },
	{ contract: UpdateConversationContract, app: updateConversation },
	{ contract: VoteContract, app: vote },
	{ contract: CloseChatContract, app: closeChat },
	{ contract: GetDealContract, app: getDeal },
	{ contract: GetRootContract, app: getRoot },
	{ contract: HeadRootContract, app: headRoot },
	{ contract: GetReadinessContract, app: getReadiness },
	{ contract: ListUsersContract, app: listUsers },
	{ contract: ChangeUserRoleContract, app: changeUserRole },
	{ contract: DeleteUserContract, app: deleteUser },
	{ contract: RestoreUserContract, app: restoreUser },
	{ contract: ListReportsContract, app: listReports },
	{ contract: UpdateReportContract, app: updateReport },
	{ contract: ListQueueContract, app: listQueue },
	{ contract: ModerateActContract, app: moderateAct },
	{ contract: LiftSuspensionContract, app: liftSuspension },
	{ contract: ListAuditContract, app: listAudit },
	{ contract: ReadCarpetaContract, app: readCarpeta }
];

/** Mounts all api/* endpoints on the main app. Paths come from contracts. */
export const mountApi = <E extends Env>(app: Hono<E>): void => {
	for (const { app: sub } of apiRoutes) app.route('/', sub);
};

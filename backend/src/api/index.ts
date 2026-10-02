// TYPE: Declarative/Data
// ROLE: The single registry of the new api/* endpoints.
// RESPONSIBILITY: Listing every {contract, app} pair so the main app mounts
// them all and the OpenAPI/Scalar docs generate from the same source.
// DEFINES: apiRoutes (mount all + export contracts).

import type { Env, Hono } from 'hono';
import type { Contract } from './contract.ts';
import { ListCategoriesContract, listCategories } from './modules/postas/list-categories.ts';
import { CreatePostaContract, createPost } from './modules/postas/create-post.ts';
import { GetTermsContract, getTerms } from './modules/legales/get-terms.ts';
import { GetPrivacyContract, getPrivacy } from './modules/legales/get-privacy.ts';
import { GetRulesContract, getRules } from './modules/legales/get-rules.ts';
import { AcceptTermsContract, acceptTerms } from './modules/legales/accept-terms.ts';
import { CreateGroupContract, createGroup } from './modules/grupos/create-group.ts';
import { GetGroupContract, getGroup } from './modules/grupos/get-group.ts';
import { UpdateGroupContract, updateGroup } from './modules/grupos/update-group.ts';
import { DeleteGroupContract, deleteGroup } from './modules/grupos/delete-group.ts';
import { RequestJoinContract, requestJoin } from './modules/grupos/request-join.ts';
import { JoinGroupContract, joinGroup } from './modules/grupos/join-group.ts';
import { InviteMemberContract, inviteMember, InviteMemberAliasContract, inviteMemberAlias } from './modules/grupos/invite-member.ts';
import { AcceptMemberContract, acceptMember } from './modules/grupos/accept-member.ts';
import { RejectMemberContract, rejectMember } from './modules/grupos/reject-member.ts';
import { LeaveGroupContract, leaveGroup } from './modules/grupos/leave-group.ts';
import { RemoveMemberContract, removeMember } from './modules/grupos/remove-member.ts';
import { ChangeRoleContract, changeRole } from './modules/grupos/change-role.ts';
import { TransferGroupContract, transferGroup } from './modules/grupos/transfer-group.ts';
import { ListMembersContract, listMembers } from './modules/grupos/list-members.ts';
import { GetMembershipContract, getMembership } from './modules/grupos/get-membership.ts';

/** Every migrated endpoint: its contract (for docs) and its app (for mount). */
export const apiRoutes: Array<{ contract: Contract; app: Hono }> = [
	{ contract: ListCategoriesContract, app: listCategories },
	{ contract: CreatePostaContract, app: createPost },
	{ contract: GetTermsContract, app: getTerms },
	{ contract: GetPrivacyContract, app: getPrivacy },
	{ contract: GetRulesContract, app: getRules },
	{ contract: AcceptTermsContract, app: acceptTerms },
	{ contract: CreateGroupContract, app: createGroup },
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
	{ contract: GetMembershipContract, app: getMembership }
];

/** Mounts all api/* endpoints on the main app. Paths come from contracts. */
export const mountApi = <E extends Env>(app: Hono<E>): void => {
	for (const { app: sub } of apiRoutes) app.route('/', sub);
};

// TYPE: Functional
// ROLE: Mounts the new api/* grupos endpoints on the legacy prefix.
// RESPONSIBILITY: Wiring every grupos endpoint app under '/' with no logic.
// MAIN OPERATION: gruposRoutes mounts all migrated grupos apps.

import { Hono } from 'hono';
import { acceptMember } from '../../api/modules/grupos/accept-member.ts';
import { changeRole } from '../../api/modules/grupos/change-role.ts';
import { createGroup } from '../../api/modules/grupos/create-group.ts';
import { deleteGroup } from '../../api/modules/grupos/delete-group.ts';
import { getGroup } from '../../api/modules/grupos/get-group.ts';
import { getMembership } from '../../api/modules/grupos/get-membership.ts';
import { inviteMember, inviteMemberAlias } from '../../api/modules/grupos/invite-member.ts';
import { joinGroup } from '../../api/modules/grupos/join-group.ts';
import { leaveGroup } from '../../api/modules/grupos/leave-group.ts';
import { listMembers } from '../../api/modules/grupos/list-members.ts';
import { rejectMember } from '../../api/modules/grupos/reject-member.ts';
import { removeMember } from '../../api/modules/grupos/remove-member.ts';
import { requestJoin } from '../../api/modules/grupos/request-join.ts';
import { transferGroup } from '../../api/modules/grupos/transfer-group.ts';
import { updateGroup } from '../../api/modules/grupos/update-group.ts';

/** Mounts every migrated grupos endpoint under '/'. Paths come from contracts. */
export const gruposRoutes = (): Hono => {
	const app = new Hono();
	app.route('/', createGroup);
	app.route('/', getGroup);
	app.route('/', updateGroup);
	app.route('/', deleteGroup);
	app.route('/', requestJoin);
	app.route('/', joinGroup);
	app.route('/', inviteMember);
	app.route('/', inviteMemberAlias);
	app.route('/', acceptMember);
	app.route('/', rejectMember);
	app.route('/', leaveGroup);
	app.route('/', removeMember);
	app.route('/', changeRole);
	app.route('/', transferGroup);
	app.route('/', listMembers);
	app.route('/', getMembership);
	return app;
};

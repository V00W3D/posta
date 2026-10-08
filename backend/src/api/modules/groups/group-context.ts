// TYPE: Functional
// ROLE: Shared group permission context for the groups endpoints.
// RESPONSIBILITY: Resolving esAdmin and contextoGrupo (vigente id, visibility, roles).
// MAIN OPERATION: groupContext is the permission context over a live group.

import { and, eq } from 'drizzle-orm';
import { orm } from '../../../db.ts';
import { groupMembers, groups } from '../../../schema/groups.ts';
import { roles, users } from '../../../schema/auth.ts';
import { activeGroupId, canActAs } from './group-membership.ts';

/** Admin role of a user (true only for site admins). */
export type GroupContext = {
	groupId: string;
	admin: boolean;
	isManager: boolean;
	own: { rol: string; estado: string } | null;
	visibilidad: string;
};

/** Whether the user is a site admin. */
export const isAdmin = async (userId: string): Promise<boolean> => {
	const f = await orm().select({ rol: roles.name }).from(users).innerJoin(roles, eq(roles.id, users.roleId)).where(eq(users.id, userId)).limit(1);
	return f[0]?.rol === 'admin';
};

/**
 * Permission context of the actor over the live group (404 if missing).
 * Mirrors the old routes helper: vigente id, visibility, admin/isManager flags.
 */
export const groupContext = async (slug: string, userId: string): Promise<GroupContext> => {
	const groupId = await activeGroupId(slug);
	const gv = await orm().select({ visibilidad: groups.visibility }).from(groups).where(eq(groups.id, groupId)).limit(1);
	const visibilidad = (gv[0]?.visibilidad ?? 'publico') as string;
	const admin = await isAdmin(userId);
	const isManager = await canActAs(userId, groupId, 'gestionar', admin);
	const m = await orm().select({ rol: groupMembers.role, estado: groupMembers.status }).from(groupMembers).where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.userId, userId))).limit(1);
	return { groupId, admin, isManager, own: m[0] ?? null, visibilidad };
};

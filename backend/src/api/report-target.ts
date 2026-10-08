// TYPE: Functional
// ROLE: Single owner mapping for reported objects (Eje 9, B3).
// RESPONSIBILITY: Answer who owns a reportable object (post author, profile
// user, group creator, message author). The deleted-filter is the deliberate
// variation: user-facing report creation ignores deleted users/groups (404
// without oracle), the admin queue still resolves them (history matters).
// MAIN OPERATION: ownerOfObject answers the owner id or null when absent.

import { and, eq } from 'drizzle-orm';
import { orm } from '../db.ts';
import { users } from '../schema/auth.ts';
import { groups } from '../schema/groups.ts';
import { postMessages, posts } from '../schema/posts.ts';

/** Reportable object kind (mirrors ReportObject; kept local to avoid a cycle). */
export type ReportTarget = 'posta' | 'perfil' | 'grupo' | 'mensaje';

/** Owner id of a reportable object, or null when truly absent. */
export const ownerOfObject = async (
	objectType: ReportTarget,
	objectId: string,
	opts?: { hideDeleted?: boolean }
): Promise<string | null> => {
	const hide = opts?.hideDeleted === true;
	if (objectType === 'posta') {
		const f = await orm().select({ a: posts.authorId }).from(posts).where(eq(posts.id, objectId)).limit(1);
		return f[0]?.a ?? null;
	}
	if (objectType === 'perfil') {
		const where = hide ? and(eq(users.id, objectId), eq(users.deleted, false)) : eq(users.id, objectId);
		const f = await orm().select({ a: users.id }).from(users).where(where).limit(1);
		return f[0]?.a ?? null;
	}
	if (objectType === 'grupo') {
		const where = hide ? and(eq(groups.id, objectId), eq(groups.deleted, false)) : eq(groups.id, objectId);
		const f = await orm().select({ a: groups.createdBy }).from(groups).where(where).limit(1);
		return f[0]?.a ?? null;
	}
	const f = await orm().select({ a: postMessages.authorId }).from(postMessages).where(eq(postMessages.id, objectId)).limit(1);
	return f[0]?.a ?? null;
};

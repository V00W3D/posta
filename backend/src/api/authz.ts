// TYPE: Functional
// ROLE: Single vocabulary for "can X do Y" (Eje 34).
// RESPONSIBILITY: Site-admin check that never throws; every authorization
// path asks here instead of catching per call site (fail-closed to false).
// MAIN OPERATION: siteAdmin answers the role; callers deny by default.

import { HTTPException } from 'hono/http-exception';
import { userIsAdmin } from './middleware/auth.ts';

/** Site admin check that never throws (DB error counts as not admin). */
export const siteAdmin = async (userId: string): Promise<boolean> => {
	return await userIsAdmin(userId).catch(() => false);
};

/** Privileged who-detail gate: 403 unless viewer is the author or a site admin (C2). */
export const assertCanSeeWho = async (viewerId: string | null, isAuthor: boolean): Promise<void> => {
	const admin = viewerId ? await siteAdmin(viewerId) : false;
	if (!viewerId || (!isAuthor && !admin)) throw new HTTPException(403, { message: 'Prohibido' });
};

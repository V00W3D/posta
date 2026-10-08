// TYPE: Functional
// ROLE: Single vocabulary for "can X do Y" (Eje 34).
// RESPONSIBILITY: Site-admin check that never throws; every authorization
// path asks here instead of catching per call site (fail-closed to false).
// MAIN OPERATION: siteAdmin answers the role; callers deny by default.

import { userIsAdmin } from './middleware/auth.ts';

/** Site admin check that never throws (DB error counts as not admin). */
export const siteAdmin = async (userId: string): Promise<boolean> => {
	return await userIsAdmin(userId).catch(() => false);
};

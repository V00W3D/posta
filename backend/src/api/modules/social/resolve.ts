// TYPE: Functional
// ROLE: Resolución de username vivo a id.
// RESPONSIBILITY: Resolución de username vivo a id.
// MAIN OPERATION: resolveUser

import { sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { orm } from "../../../db.ts";
import { users } from '../../../schema/auth.ts';

/** Símbolo exportado `resolveUser`. */
export const resolveUser = async (username: string): Promise<{ id: string }> => {
	const rows = await orm()
		.select({ id: users.id })
		.from(users)
		.where(sql`lower(${users.username}) = lower(${username}) AND ${users.deleted} = false`)
		.limit(1);
	if (!rows[0]) throw new HTTPException(404, { message: 'No encontrado' });
	return { id: rows[0].id };
};

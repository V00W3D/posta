// TYPE: Functional
// ROLE: Vistas del detalle 1 vez por visitante cada 24h (HMAC, sin bloquear lectura).
// RESPONSIBILITY: Registrar vista deduplicada y devolver si sumó.
// MAIN OPERATION: registrarVista — inserta ventana 24h; true si suma (+1 vistas).

import { and, eq, lt, sql } from 'drizzle-orm';
import { createHmac } from 'node:crypto';
import { orm } from '../../../config/pgsql.ts';
import { postaVistas, postas } from '../../../schema.ts';
import { env } from '../../../config/env.ts';

// Intención: un visitante cuenta una vez cada 24h; el autor nunca.
// Decide la clave (usuario o IP hasheada), purga la ventana vencida e
// inserta; si ya existe, no suma. Falla si: la base falla (se ignora afuera).
export async function registrarVista(
	postaId: string,
	authorId: string,
	userId: string | null,
	ip: string
): Promise<boolean> {
	if (userId && userId === authorId) return false;
	const visitante =
		userId
			? `u:${userId}`
			: `ip:${createHmac('sha256', env.TOKEN_SECRET).update(ip).digest('hex')}`;
	try {
		await orm()
			.delete(postaVistas)
			.where(
				and(eq(postaVistas.postaId, postaId), lt(postaVistas.createdAt, sql`now() - interval '24 hours'`))
			);
		const ins = await orm()
			.insert(postaVistas)
			.values({ postaId, visitante } as never)
			.onConflictDoNothing()
			.returning({ id: postaVistas.id });
		if (!ins[0]) return false;
		await orm()
			.update(postas)
			.set({ vistas: sql`${postas.vistas} + 1` })
			.where(eq(postas.id, postaId));
		return true;
	} catch {
		return false;
	}
}

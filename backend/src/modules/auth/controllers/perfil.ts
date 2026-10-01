// TYPE: Functional
// ROLE: Edita el perfil propio (bio de hasta 280 y nombres) en una sola llamada.
// RESPONSIBILITY: Servir PATCH /me/perfil mapeando bio y nombres a sus destinos.
// MAIN OPERATION: perfilEditarHandler valida bio/nombres y persiste cada parte presente.

import { eq } from 'drizzle-orm';
import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { chequearBio } from 'posta-shared';
import { orm } from '../../../config/pgsql.ts';
import { userNames, users } from '../../../schema.ts';
import { usuarioDe } from '../guard.ts';
import { handler } from '../../../utils/handlers.ts';
import { campo400 } from '../../world/atributos.ts';
import { chequearNombres, nombresDe } from '../../world/controllers.ts';

// PATCH /me/perfil: bio y/o nombres en un solo cuerpo. Cada clave presente se
// valida con su esquema (bio hasta 280, nombres como el alta); ausente no toca.
// Al menos una clave debe venir; si no, 400 con field=cuerpo.
const PerfilInput = v.object({
	bio: v.optional(v.unknown()),
	first_name: v.optional(v.unknown()),
	middle_names: v.optional(v.unknown()),
	last_names: v.optional(v.unknown())
});

// Propósito: unifica bio+nombres para el editor del perfil; decide qué partes
// persistir según las claves presentes. Falla con 400 con campo si algo es inválido.
export const perfilEditarHandler = handler({
	body: PerfilInput,
	handler: async (c, { body }) => {
		const b = body as Record<string, unknown>;
		const traeBio = 'bio' in b;
		const traeNombres = 'first_name' in b || 'middle_names' in b || 'last_names' in b;
		if (!traeBio && !traeNombres) {
			throw new HTTPException(400, {
				message: 'Datos inválidos: cuerpo: al menos bio o nombres'
			});
		}
		const me = usuarioDe(c);
		let bio: string | null | undefined;
		if (traeBio) {
			try {
				bio = chequearBio(b.bio);
			} catch (e) {
				campo400(e);
			}
			await orm().update(users).set({ bio: bio! } as Partial<typeof users.$inferInsert>).where(eq(users.id, me.userId));
		}
		let nombres: { first_name: string; middle_names: string[]; last_names: string[] } | undefined;
		if (traeNombres) {
			if (!('first_name' in b && 'middle_names' in b && 'last_names' in b)) {
				throw new HTTPException(400, {
					message: 'Datos inválidos: nombres: first_name, middle_names y last_names requeridos juntos'
				});
			}
			let n: { first: string; middles: string[]; lasts: string[] };
			try {
				n = chequearNombres(b as { first_name?: unknown; middle_names?: unknown; last_names?: unknown });
			} catch (e) {
				campo400(e);
			}
			await orm().transaction(async (t) => {
				await t.delete(userNames).where(eq(userNames.userId, me.userId));
				const filas: Array<{ userId: string; kind: string; name: string; position: number }> = [
					{ userId: me.userId, kind: 'first', name: n!.first, position: 1 },
					...n!.middles.map((m, i) => ({ userId: me.userId, kind: 'additional', name: m, position: i + 1 })),
					...n!.lasts.map((a, i) => ({ userId: me.userId, kind: 'last', name: a, position: i + 1 }))
				];
				for (const f of filas) await t.insert(userNames).values(f);
			});
			nombres = { first_name: n!.first, middle_names: n!.middles, last_names: n!.lasts };
		}
		const resp: Record<string, unknown> = {};
		if (traeBio) resp.bio = bio;
		if (traeNombres) Object.assign(resp, nombres);
		else if (!traeNombres && traeBio) Object.assign(resp, await nombresDe(me.userId));
		return c.json(resp, 200);
	}
});

// TYPE: Functional
// ROLE: Generador único de handlers GET+PATCH de un campo del perfil.
// RESPONSIBILITY: Producir el par GET/PATCH de foto y bio con esquemas compartidos.
// MAIN OPERATION: campoPerfil — declara columna, claves y validador; devuelve {leer, guardar}.

import { eq } from 'drizzle-orm';
import * as v from 'valibot';
import { ErrorCampo } from 'posta-shared';
import { orm } from '../../config/pgsql.ts';
import { users } from '../../schema.ts';
import { usuarioDe } from '../../api/middleware/auth.ts';
import { handler } from '../../api/middleware/legacy.ts';
import { campo400 } from './atributos.ts';

// Decisión MED-01: la foto acepta URL externa (http/https) o propia
// (/medios/<uuid>, relativa o absoluta); el canvas la dibuja con
// crossOrigin y la propia sirve CORS abierto.

interface CampoDef {
	columna: 'fotoUrl' | 'bio';
	claveBody: string;
	claveResp: string;
	chequear: (raw: unknown) => string | null;
}

// Un solo generador: valida con esquema compartido, vaciar borra (null).
// 400 viaja con el campo y motivo (campo400).
export function campoPerfil(def: CampoDef) {
	const BodyInput = v.object({ [def.claveBody]: v.optional(v.unknown(), null) });
	const leer = handler({
		handler: async (c) => {
			const me = usuarioDe(c);
			const u = await orm()
				.select({ [def.columna]: users[def.columna] })
				.from(users)
				.where(eq(users.id, me.userId))
				.limit(1);
			return c.json({ [def.claveResp]: (u[0] as Record<string, string | null>)?.[def.columna] ?? null }, 200);
		}
	});
	const guardar = handler({
		body: BodyInput,
		handler: async (c, { body }) => {
			const me = usuarioDe(c);
			let valor: string | null;
			try {
				valor = def.chequear((body as Record<string, unknown>)[def.claveBody]);
			} catch (e) {
				if (e instanceof ErrorCampo) campo400(e);
				throw e;
			}
			await orm()
				.update(users)
				.set({ [def.columna]: valor } as Partial<typeof users.$inferInsert>)
				.where(eq(users.id, me.userId));
			// MED-01: si la foto apunta a un medio propio, se marca usado para
			// que el job de huérfanos (INFRA-02) no lo purgue.
			if (def.columna === 'fotoUrl' && valor) {
				const m = /^https?:\/\/[^/]+(\/medios\/[0-9a-f-]{36})/i.exec(valor) ?? /^(\/medios\/[0-9a-f-]{36})/i.exec(valor);
				if (m) {
					const { marcarUsoMedio } = await import('../medios/service.ts');
					await marcarUsoMedio(m[1].split('?')[0].split('/').pop()!, `perfil:${me.userId}`);
				}
			}
			return c.json({ [def.claveResp]: valor }, 200);
		}
	});
	return { leer, guardar };
}

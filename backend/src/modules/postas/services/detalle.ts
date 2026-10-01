// TYPE: Functional
// ROLE: Detalle público (vigente aunque resuelta).
// RESPONSIBILITY: Traer la posta con sus items, sin nada de HTTP.
// MAIN OPERATION: verPosta — detalle; falla si (404 formato ajeno o inexistente).

import { HTTPException } from 'hono/http-exception';
import { guardadasDe } from './interacciones.ts';
import { itemsDe, postaDetallePorId, postaJson } from './store.ts';
import { conteosDe, miasDe, viveEnDe } from './adhesiones.ts';
import { registrarVista } from './vistas.ts';
import type { Visor } from '../../privacidad/visibilidad.ts';

// PRIV-02: el detalle resuelve el visor con su rol (el admin siempre ve).
// userId string = compat (rol se lee una vez); Visor = ya resuelto.
async function visorDe(userId: string | Visor | null): Promise<string | Visor> {
	if (!userId || typeof userId !== 'string') return userId;
	const { orm } = await import('../../../config/pgsql.ts');
	const { roles, users } = await import('../../../schema.ts');
	const { and, eq } = await import('drizzle-orm');
	const filas = await orm()
		.select({ rol: roles.name })
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(and(eq(users.id, userId), eq(users.deleted, false)))
		.limit(1);
	return { id: userId, rol: filas[0]?.rol ?? 'user' };
}

// Detalle público (vigente aunque resuelta); 404 único sin oráculo:
// inexistente, borrada, vencida o invisible (PRIV-01: puedeVer) dan el mismo 404.
// La vista cuenta 1 vez por visitante cada 24h (nunca el autor); la lectura
// sale primero y la escritura no la bloquea (se suma después de leer).
// userId opcional: sin sesión mis_adhesiones es [] y guardada es false.
export async function verPosta(
	id: string,
	userId: string | Visor | null = null,
	ip = 'unknown'
): Promise<Record<string, unknown>> {
	const r = await postaDetallePorId(id);
	if (!r) throw new HTTPException(404, { message: 'No encontrado' });
	const { puedeVer } = await import('../../privacidad/visibilidad.ts');
	const visor = await visorDe(userId);
	const ok = await puedeVer(visor, {
		authorId: (r as unknown as Record<string, string>).author_id,
		visibilidad: ((r as unknown as Record<string, string>).visibilidad as string) ?? 'publica',
		grupoId: ((r as unknown as Record<string, string>).grupo_id as string) ?? null,
		autorVisibilidad: ((r as unknown as Record<string, string>).autor_visibilidad as string) ?? 'publico',
		grupoVisibilidad: ((r as unknown as Record<string, string>).grupo_visibilidad as string) ?? 'publico'
	});
	if (!ok) throw new HTTPException(404, { message: 'No encontrado' });
	const vid = typeof visor === 'string' ? visor : (visor?.id ?? null);
	if (vid && vid !== (r as unknown as Record<string, string>).author_id) {
		const { bloqueadoEntre } = await import('../../social/vinculos.ts');
		if (await bloqueadoEntre(vid, (r as unknown as Record<string, string>).author_id)) throw new HTTPException(404, { message: 'No encontrado' });
	}
	const [conteos, mias, vive, guardadas] = await Promise.all([
		conteosDe([id]),
		vid ? miasDe(vid, [id]) : Promise.resolve({} as Record<string, string[]>),
		viveEnDe([r.author_id]),
		vid ? guardadasDe(vid, [id]) : Promise.resolve(new Set<string>())
	]);
	const sumo = await registrarVista(id, r.author_id, vid, ip);
	const vistas = r.vistas + (sumo ? 1 : 0);
	return {
		...postaJson({ ...r, vistas }, await itemsDe(id)),
		adhesiones: conteos[id] ?? {},
		mis_adhesiones: vid ? (mias[id] ?? []) : [],
		guardada: vid ? guardadas.has(id) : false,
		author_vive_en: vive[r.author_id] ?? null
	};
}

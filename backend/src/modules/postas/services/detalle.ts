// TYPE: Functional
// ROLE: Detalle público (vigente aunque resuelta).
// RESPONSIBILITY: Traer la posta con sus items, sin nada de HTTP.
// MAIN OPERATION: verPosta — detalle; falla si (404 formato ajeno o inexistente).

import { HTTPException } from 'hono/http-exception';
import { guardadasDe } from './interacciones.ts';
import { itemsDe, postaDetallePorId, postaJson } from './store.ts';
import { conteosDe, miasDe, viveEnDe } from './adhesiones.ts';
import { registrarVista } from './vistas.ts';

// Detalle público (vigente aunque resuelta); 404 único sin oráculo:
// inexistente, borrada, vencida o invisible (PRIV-01: puedeVer) dan el mismo 404.
// La vista cuenta 1 vez por visitante cada 24h (nunca el autor); la lectura
// sale primero y la escritura no la bloquea (se suma después de leer).
// userId opcional: sin sesión mis_adhesiones es [] y guardada es false.
export async function verPosta(
	id: string,
	userId: string | null = null,
	ip = 'unknown'
): Promise<Record<string, unknown>> {
	const r = await postaDetallePorId(id);
	if (!r) throw new HTTPException(404, { message: 'No encontrado' });
	const { puedeVer } = await import('../../privacidad/visibilidad.ts');
	const ok = await puedeVer(userId, {
		authorId: (r as unknown as Record<string, string>).author_id,
		visibilidad: ((r as unknown as Record<string, string>).visibilidad as string) ?? 'publica',
		grupoId: ((r as unknown as Record<string, string>).grupo_id as string) ?? null,
		autorVisibilidad: ((r as unknown as Record<string, string>).autor_visibilidad as string) ?? 'publico',
		grupoVisibilidad: ((r as unknown as Record<string, string>).grupo_visibilidad as string) ?? 'publico'
	});
	if (!ok) throw new HTTPException(404, { message: 'No encontrado' });
	if (userId && userId !== (r as unknown as Record<string, string>).author_id) {
		const { bloqueadoEntre } = await import('../../social/vinculos.ts');
		if (await bloqueadoEntre(userId, (r as unknown as Record<string, string>).author_id)) throw new HTTPException(404, { message: 'No encontrado' });
	}
	const [conteos, mias, vive, guardadas] = await Promise.all([
		conteosDe([id]),
		userId ? miasDe(userId, [id]) : Promise.resolve({} as Record<string, string[]>),
		viveEnDe([r.author_id]),
		userId ? guardadasDe(userId, [id]) : Promise.resolve(new Set<string>())
	]);
	const sumo = await registrarVista(id, r.author_id, userId, ip);
	const vistas = r.vistas + (sumo ? 1 : 0);
	return {
		...postaJson({ ...r, vistas }, await itemsDe(id)),
		adhesiones: conteos[id] ?? {},
		mis_adhesiones: userId ? (mias[id] ?? []) : [],
		guardada: userId ? guardadas.has(id) : false,
		author_vive_en: vive[r.author_id] ?? null
	};
}

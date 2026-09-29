// TYPE: Functional
// ROLE: Guardados de postas: guardar/desguardar idempotentes y lista propia paginada.
// RESPONSIBILITY: Marcar favoritos por usuario sin duplicar ni fallar si ya está.
// MAIN OPERATION: guardarPosta inserta si falta; quitarGuardado borra si existe; guardadosDe lista paginada.

import { and, eq, sql } from 'drizzle-orm';
import { orm } from '../../../config/pgsql.ts';
import { postaInteracciones, postas } from '../../../schema.ts';
import { baseFeedFilas, normalizarFilaExport, vigente } from './store.ts';
import { visiblePara } from '../../privacidad/visibilidad.ts';
import { desinteractuar, interactuar, TIPO_GUARDADO } from './interacciones.ts';

// Guarda idempotente: si ya está devuelve false (el handler responde 200), si no true (201).
export async function guardarPosta(userId: string, postaId: string): Promise<boolean> {
	return interactuar(postaId, userId, TIPO_GUARDADO);
}

// Quita idempotente: siempre 204 aunque no existiera.
export async function quitarGuardado(userId: string, postaId: string): Promise<void> {
	await desinteractuar(postaId, userId, TIPO_GUARDADO);
}

// Lista propia paginada con forma de feed (orden guardado desc).
export async function guardadosDe(
	userId: string,
	limit: number,
	offset: number
): Promise<{ filas: ReturnType<typeof normalizarFilaExport>[]; total: string }> {
	const filas = await baseFeedFilas()
		.innerJoin(postaInteracciones, eq(postaInteracciones.postaId, postas.id))
		.where(
			and(
				vigente(),
				visiblePara(userId),
				eq(postaInteracciones.userId, userId),
				eq(postaInteracciones.tipo, TIPO_GUARDADO)
			)
		)
		.orderBy(sql`"posta_interacciones"."created_at" DESC`)
		.limit(limit)
		.offset(offset);
	const conteo = await orm()
		.select({ total: sql<string>`COUNT(*)`.as('total') })
		.from(postaInteracciones)
		.where(and(eq(postaInteracciones.userId, userId), eq(postaInteracciones.tipo, TIPO_GUARDADO)));
	return { filas: filas.map((f) => normalizarFilaExport(f as Record<string, unknown>)), total: String(conteo[0]?.total ?? '0') };
}

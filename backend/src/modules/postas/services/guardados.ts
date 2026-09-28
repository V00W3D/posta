// TYPE: Functional
// ROLE: Guardados de postas: guardar/desguardar idempotentes y lista propia paginada.
// RESPONSIBILITY: Marcar favoritos por usuario sin duplicar ni fallar si ya está.
// MAIN OPERATION: guardarPosta inserta si falta; quitarGuardado borra si existe; guardadosDe lista paginada.

import { and, eq, sql } from 'drizzle-orm';
import { orm } from '../../../config/pgsql.ts';
import { postaGuardados, postas } from '../../../schema.ts';
import { baseFeedFilas, normalizarFilaExport, vigente } from './store.ts';

// Guarda idempotente: si ya está devuelve false (el handler responde 200), si no true (201).
export async function guardarPosta(userId: string, postaId: string): Promise<boolean> {
	const existe = await orm()
		.select({ id: postaGuardados.id })
		.from(postaGuardados)
		.where(and(eq(postaGuardados.userId, userId), eq(postaGuardados.postaId, postaId)))
		.limit(1);
	if (existe[0]) return false;
	await orm().insert(postaGuardados).values({ userId, postaId }).onConflictDoNothing();
	return true;
}

// Quita idempotente: siempre 204 aunque no existiera.
export async function quitarGuardado(userId: string, postaId: string): Promise<void> {
	await orm()
		.delete(postaGuardados)
		.where(and(eq(postaGuardados.userId, userId), eq(postaGuardados.postaId, postaId)));
}

// Lista propia paginada con forma de feed (orden guardado desc).
export async function guardadosDe(
	userId: string,
	limit: number,
	offset: number
): Promise<{ filas: ReturnType<typeof normalizarFilaExport>[]; total: string }> {
	const filas = await baseFeedFilas()
		.innerJoin(postaGuardados, eq(postaGuardados.postaId, postas.id))
		.where(and(vigente(), eq(postaGuardados.userId, userId)))
		.orderBy(sql`"posta_guardados"."created_at" DESC`)
		.limit(limit)
		.offset(offset);
	const conteo = await orm()
		.select({ total: sql<string>`COUNT(*)`.as('total') })
		.from(postaGuardados)
		.where(eq(postaGuardados.userId, userId));
	return { filas: filas.map((f) => normalizarFilaExport(f as Record<string, unknown>)), total: String(conteo[0]?.total ?? '0') };
}

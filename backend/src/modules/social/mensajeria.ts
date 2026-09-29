// TYPE: Functional
// ROLE: Política única de mensajes para posta, directo y grupo.
// RESPONSIBILITY: Validar cuerpo, editar con plazo de 15 minutos y borrar propio con código ajeno configurable.
// MAIN OPERATION: validarCuerpo/editarConPlazo/borrarPropio; ajeno 404 (privado) o 403 (público); falla si no.

import { eq, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../config/pgsql.ts';
import { MENSAJE_LIMITS } from 'posta-shared';
import { postaMensajes } from '../../schema.ts';

// Propósito: una sola regla de cuerpo/edición/borrado para los tres contextos;
// cambia el contexto, no la lógica. Si falla, nada se guarda.
export function validarCuerpo(raw: string): string {
	const cuerpo = raw.trim();
	if (!cuerpo || [...cuerpo].length < MENSAJE_LIMITS.cuerpo.min || [...cuerpo].length > MENSAJE_LIMITS.cuerpo.max)
		throw new HTTPException(400, { message: `Datos inválidos: el cuerpo mide ${MENSAJE_LIMITS.cuerpo.min} a ${MENSAJE_LIMITS.cuerpo.max} caracteres` });
	return cuerpo;
}

export async function editarConPlazo(
	mensajeId: string,
	userId: string,
	cuerpoRaw: string,
	op: { contexto?: 'posta' | 'directo' | 'grupo'; contextoId?: string; ajeno?: 403 | 404 } = {}
): Promise<Record<string, unknown>> {
	const cuerpo = validarCuerpo(cuerpoRaw);
	const f = await orm().select().from(postaMensajes).where(eq(postaMensajes.id, mensajeId)).limit(1);
	const m = f[0];
	const codigo = op.ajeno ?? 404;
	if (!m || m.deletedAt) throw new HTTPException(404, { message: 'No encontrado' });
	if (op.contexto && m.contextoTipo !== op.contexto) throw new HTTPException(404, { message: 'No encontrado' });
	if (op.contextoId && m.contextoId !== op.contextoId) throw new HTTPException(404, { message: 'No encontrado' });
	if (m.authorId !== userId) throw new HTTPException(codigo, { message: codigo === 404 ? 'No encontrado' : 'Prohibido' });
	if (Date.now() - new Date(m.createdAt).getTime() > 15 * 60 * 1000)
		throw new HTTPException(400, { message: 'Datos inválidos: fuera del plazo de edición (15 minutos)' });
	const upd = await orm()
		.update(postaMensajes)
		.set({ cuerpo, editadoAt: sql`now()` })
		.where(eq(postaMensajes.id, mensajeId))
		.returning({ id: postaMensajes.id, cuerpo: postaMensajes.cuerpo, editado_at: postaMensajes.editadoAt, created_at: postaMensajes.createdAt });
	return upd[0] as Record<string, unknown>;
}

export async function borrarPropio(
	mensajeId: string,
	userId: string,
	op: { contexto?: 'posta' | 'directo' | 'grupo'; contextoId?: string; ajeno?: 403 | 404; fisico?: boolean } = {}
): Promise<void> {
	const f = await orm().select().from(postaMensajes).where(eq(postaMensajes.id, mensajeId)).limit(1);
	const m = f[0];
	const codigo = op.ajeno ?? 404;
	if (!m || m.deletedAt) throw new HTTPException(404, { message: 'No encontrado' });
	if (op.contexto && m.contextoTipo !== op.contexto) throw new HTTPException(404, { message: 'No encontrado' });
	if (op.contextoId && m.contextoId !== op.contextoId) throw new HTTPException(404, { message: 'No encontrado' });
	if (m.authorId !== userId) throw new HTTPException(codigo, { message: codigo === 404 ? 'No encontrado' : 'Prohibido' });
	if (op.fisico)
		await orm().delete(postaMensajes).where(eq(postaMensajes.id, mensajeId));
	else
		await orm().update(postaMensajes).set({ deletedAt: sql`now()`, deleted: true }).where(eq(postaMensajes.id, mensajeId));
}

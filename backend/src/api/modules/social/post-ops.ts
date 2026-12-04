// TYPE: Functional
// ROLE: Regla única de cuerpo, edición con plazo y borrado propio.
// RESPONSIBILITY: Regla única de cuerpo, edición con plazo y borrado propio.
// MAIN OPERATION: validateBody, editWithDeadline, deleteOwn

import { eq, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { MESSAGE_LIMITS } from "../../../contracts/index.ts";
import { orm } from "../../../db.ts";
import { postMessages } from '../../../schema/posts.ts';
import { nowMs, msOf } from '../../../time.ts';

/** Símbolo exportado `validateBody`. */
export const validateBody = (raw: string): string => {
	const cuerpo = raw.trim();
	if (!cuerpo || [...cuerpo].length < MESSAGE_LIMITS.cuerpo.min || [...cuerpo].length > MESSAGE_LIMITS.cuerpo.max)
		throw new HTTPException(400, { message: `Datos inválidos: el cuerpo mide ${MESSAGE_LIMITS.cuerpo.min} a ${MESSAGE_LIMITS.cuerpo.max} caracteres` });
	return cuerpo;
}

/**
 * Edita un mensaje propio dentro del plazo de 15 minutos (admin salta plazo y autoría).
 * @param mensajeId Id del mensaje.
 * @param userId Autor que edita (o admin con op.admin).
 * @param cuerpoRaw Nuevo texto crudo.
 * @param op Contexto esperado, código para ajeno y flags admin/físico.
 * @returns Fila actualizada (id, cuerpo, editado_at, created_at).
 * @throws HTTPException 400 fuera de plazo, 403/404 si no corresponde.
 */
/** Símbolo exportado `editWithDeadline`. */
export const editWithDeadline = async (
	mensajeId: string,
	userId: string,
	cuerpoRaw: string,
	op: { contexto?: 'posta' | 'directo' | 'grupo'; contextoId?: string; ajeno?: 403 | 404; admin?: boolean } = {}
): Promise<Record<string, unknown>> => {
	const cuerpo = validateBody(cuerpoRaw);
	const f = await orm().select().from(postMessages).where(eq(postMessages.id, mensajeId)).limit(1);
	const m = f[0];
	const codigo = op.ajeno ?? 404;
	if (!m || m.deletedAt) throw new HTTPException(404, { message: 'No encontrado' });
	if (op.contexto && m.contextoTipo !== op.contexto) throw new HTTPException(404, { message: 'No encontrado' });
	if (op.contextoId && m.contextoId !== op.contextoId) throw new HTTPException(404, { message: 'No encontrado' });
	// Moderación (admin): edita ajeno sin plazo; el resto respeta autoría y 15 minutos.
	if (m.authorId !== userId && !op.admin) throw new HTTPException(codigo, { message: codigo === 404 ? 'No encontrado' : 'Sin permiso' });
	if (!op.admin && nowMs() - msOf(m.createdAt) > 15 * 60 * 1000)
		throw new HTTPException(400, { message: 'Datos inválidos: fuera del plazo de edición (15 minutos)' });
	const upd = await orm()
		.update(postMessages)
		.set({ cuerpo: cuerpo, editadoAt: sql`now()` })
		.where(eq(postMessages.id, mensajeId))
		.returning({ id: postMessages.id, cuerpo: postMessages.cuerpo, editado_at: postMessages.editadoAt, created_at: postMessages.createdAt });
	return upd[0] as Record<string, unknown>;
}

/**
 * Borra un mensaje propio (lógico por defecto; físico con op.fisico, admin borra ajeno).
 * @param mensajeId Id del mensaje.
 * @param userId Quien borra.
 * @param op Contexto esperado, código para ajeno y flags admin/físico.
 * @throws HTTPException 403/404 si no corresponde.
 */
/** Símbolo exportado `deleteOwn`. */
export const deleteOwn = async (
	mensajeId: string,
	userId: string,
	op: { contexto?: 'posta' | 'directo' | 'grupo'; contextoId?: string; ajeno?: 403 | 404; fisico?: boolean; admin?: boolean } = {}
): Promise<void> => {
	const f = await orm().select().from(postMessages).where(eq(postMessages.id, mensajeId)).limit(1);
	const m = f[0];
	const codigo = op.ajeno ?? 404;
	if (!m || m.deletedAt) throw new HTTPException(404, { message: 'No encontrado' });
	if (op.contexto && m.contextoTipo !== op.contexto) throw new HTTPException(404, { message: 'No encontrado' });
	if (op.contextoId && m.contextoId !== op.contextoId) throw new HTTPException(404, { message: 'No encontrado' });
	// Moderación (admin): borra ajeno; el resto solo lo propio.
	if (m.authorId !== userId && !op.admin) throw new HTTPException(codigo, { message: codigo === 404 ? 'No encontrado' : 'Sin permiso' });
	if (op.fisico)
		await orm().delete(postMessages).where(eq(postMessages.id, mensajeId));
	else
		await orm().update(postMessages).set({ deletedAt: sql`now()`, deleted: true }).where(eq(postMessages.id, mensajeId));
}

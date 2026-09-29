// TYPE: Functional
// ROLE: Autoría de postas para el guard único de dueño.
// RESPONSIBILITY: Resolver el autor de una posta (null si inexistente/borrada), sin HTTP.
// MAIN OPERATION: dueñoDePosta — devuelve el autor_id del :id, o null si no existe.

import { and, eq } from 'drizzle-orm';
import type { Context, Next } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../../config/pgsql.ts';
import { postas, users } from '../../../schema.ts';
import { usuarioDe } from '../../auth/guard.ts';

// Resuelve el dueño de la posta del :id para requerirDueño (pública: ajena es
// 403). Borrada o inexistente es null (404); el :id malformado también es null.
export async function dueñoDePosta(c: Context, _userId: string): Promise<string | null> {
	let id: string;
	try {
		id = c.req.param('id');
	} catch {
		return null;
	}
	if (!id) return null;
	const filas = await orm()
		.select({ authorId: postas.authorId })
		.from(postas)
		.where(and(eq(postas.id, id), eq(postas.deleted, false)))
		.limit(1);
	return filas[0]?.authorId ?? null;
}

// Propósito: autor o quien puede publicar por el grupo (GRUP-03).
export async function puedeEditarPosta(userId: string, id: string): Promise<boolean> {
	let f: { authorId: string; grupoId: string | null } | undefined;
	try {
		const filas = await orm()
			.select({ authorId: postas.authorId, grupoId: postas.grupoId })
			.from(postas)
			.where(and(eq(postas.id, id), eq(postas.deleted, false)))
			.limit(1);
		f = filas[0];
	} catch {
		return false;
	}
	if (!f) return false;
	if (f.authorId === userId) return true;
	if (!f.grupoId) return false;
	const { puedeActuarComo } = await import('../../grupos/miembros.ts');
	let esAdmin = false;
	try {
		const u = await orm().select({ rol: users.rol }).from(users).where(eq(users.id, userId)).limit(1);
		esAdmin = (u[0]?.rol as string) === 'admin';
	} catch { esAdmin = false; }
	return puedeActuarComo(userId, f.grupoId, 'publicar', esAdmin);
}
// GRUP-03: la posta de grupo se edita con puedeActuarComo('publicar'); la propia, el autor.
// PRIV-01 inexistente: sin filtro extra (comentario).
export function requerirAutorOPermisoGrupo() {
	return async function (c: Context, next: Next): Promise<Response | void> {
		const me = usuarioDe(c);
		let id: string;
		try {
			id = c.req.param('id');
		} catch {
			throw new HTTPException(404, { message: 'No encontrado' });
		}
		let f: { authorId: string; grupoId: string | null; deleted: boolean } | undefined;
		try {
			const filas = await orm()
				.select({ authorId: postas.authorId, grupoId: postas.grupoId, deleted: postas.deleted })
				.from(postas)
				.where(eq(postas.id, id))
				.limit(1);
			f = filas[0];
		} catch {
			throw new HTTPException(404, { message: 'No encontrado' });
		}
		if (!f) throw new HTTPException(404, { message: 'No encontrado' });
		if (f.authorId === me.userId) {
			await next();
			return;
		}
		if (f.grupoId) {
			const { puedeActuarComo } = await import('../../grupos/miembros.ts');
			let esAdmin = false;
			try {
				const u = await orm().select({ rol: users.rol }).from(users).where(eq(users.id, me.userId)).limit(1);
				esAdmin = (u[0]?.rol as string) === 'admin';
			} catch { esAdmin = false; }
			if (await puedeActuarComo(me.userId, f.grupoId, 'publicar', esAdmin)) {
				await next();
				return;
			}
		}
		throw new HTTPException(f.deleted ? 404 : 403, {
			message: f.deleted ? 'No encontrado' : 'Prohibido'
		});
	};
}

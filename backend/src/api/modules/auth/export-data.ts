// TYPE: Functional
// ROLE: Exportación de data propios (PRIV-05): armar el JSON descargable.
// RESPONSIBILITY: Pedir la copia con clave, avisar que está lista y servirla por enlace de 24 h de un solo uso atado al usuario.
// MAIN OPERATION: requestDataCopy verifica clave y emite token datos_export; downloadDataCopy valida y devuelve el JSON.

import { and, desc, eq, gt, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../../db.ts';
import { posts, postMessages } from '../../../schema/posts.ts';
import { postInteractions, links } from '../../../schema/social.ts';
import { tokens, userAttributes, userNames, users } from '../../../schema/auth.ts';
import { searchLong, consume, emit } from './tokens.ts';
import { copyFiles, toZip } from './export-format.ts';
import { nowMs } from '../../../time.ts';
import { notify } from '../social/notifications-svc.ts';

/** Símbolo exportado `DAY_SECS`. */
export const DAY_SECS = 24 * 60 * 60;

// Pide la copia: verifica la clave actual, limita a una por día y genera el
// JSON al momento (sin job pesado: el enlace es la respuesta y vence en 24 h).
// Falla si: clave incorrecta (403), ya pidió una hoy (429 con Retry-After).
/**
 * Pide la copia de datos propios: verifica la clave y emite un enlace de un solo uso válido 24 h.
 * @param userId - Id del dueño que pide su copia.
 * @param password - Clave actual en claro para verificar identidad.
 * @returns Token de descarga y segundos hasta el vencimiento.
 * @throws HTTPException 403 si la clave no coincide; 429 si ya pidió una hoy.
 */
/** Símbolo exportado `requestDataCopy`. */
export const requestDataCopy = async (userId: string, password: string): Promise<{ token: string; expiresInSecs: number }> => {
	const rows = await orm()
		.select({ passHash: users.passHash })
		.from(users)
		.where(and(eq(users.id, userId), eq(users.deleted, false)))
		.limit(1);
	const u = rows[0];
	const ok = u ? await Bun.password.verify(password, u.passHash) : false;
	if (!ok) throw new HTTPException(403, { message: 'la contraseña no coincide' });
	const previous = await orm()
		.select({ createdAt: tokens.createdAt })
		.from(tokens)
		.where(
			and(
				eq(tokens.userId, userId),
				eq(tokens.kind, 'datos_export'),
				gt(tokens.createdAt, sql`now() - interval '24 hours'`)
			)
		)
		.orderBy(desc(tokens.createdAt))
		.limit(1);
	const previousOne = previous[0]?.createdAt;
	if (previousOne) {
		const waitSecs = Math.max(1, Math.ceil((previousOne.getTime() + DAY_SECS * 1000 - nowMs()) / 1000));
		throw new HTTPException(429, { message: 'ya pediste tu copia hoy', cause: { retryAfterSecs: waitSecs } });
	}
	const data = await buildExport(userId);
	const issued = await emit({
		userId,
		kind: 'datos_export',
		ttlSecs: DAY_SECS,
		payload: JSON.stringify(data)
	});
	// PRIV-05 paso 2 del flujo: la copia queda lista al momento y se avisa
	// en la bandeja propia (best-effort: si el aviso falla, el enlace vale igual).
	try {
		await notify({ destinatario: userId, type: 'datos_listos' });
	} catch { /* el enlace ya quedó */ }
	return { token: issued.raw, expiresInSecs: DAY_SECS };
}

// Sirve la copia: el token debe ser datos_export vigente del mismo usuario
// (sesión exigida en la ruta). Enlace de un solo uso: al descargar se marca
// usado y un segundo intento da 404. Vencido, usado, ajeno o inexistente → 404 sin oráculo.
/**
 * Sirve la copia pedida: valida el token y lo consume (un solo uso).
 * @param userId - Id del dueño; debe coincidir con el del token.
 * @param raw - Token de descarga emitido por `requestDataCopy`.
 * @returns JSON con perfil, postas, mensajes propios, vínculos y guardados.
 * @throws HTTPException 404 si el token venció, ya se usó, es ajeno o no existe.
 */
/** Símbolo exportado `downloadDataCopy`. */
export const downloadDataCopy = async (userId: string, raw: string): Promise<Record<string, unknown>> => {
	let row;
	try {
		row = await searchLong(raw);
	} catch (e) {
		if (e instanceof HTTPException && e.status === 401)
			throw new HTTPException(404, { message: 'No encontrado' });
		throw e;
	}
	if (row.kind !== 'datos_export' || row.userId !== userId)
		throw new HTTPException(404, { message: 'No encontrado' });
	if (!row.payload) throw new HTTPException(404, { message: 'No encontrado' });
	const data = JSON.parse(row.payload) as Record<string, unknown>;
	await consume(row.id);
	return data;
}

/** Formatos de descarga de la copia (el ZIP trae JSON + ambos CSV). */
export type ExportFormat = 'json' | 'zip' | 'csv-postas' | 'csv-mensajes';

/**
 * Sirve la copia en el formato pedido (misma llave de un solo uso que el JSON).
 * @param userId Id del dueño; debe coincidir con el del token.
 * @param raw Token de descarga emitido por `requestDataCopy`.
 * @param format Formato de salida.
 * @returns Respuesta con forma explícita (bytes + tipo + nombre de archivo).
 * @throws HTTPException 404 si el token venció, ya se usó, es ajeno o no existe.
 */
/** Símbolo exportado `downloadDataCopyAs`. */
export const downloadDataCopyAs = async (
	userId: string,
	raw: string,
	format: ExportFormat
): Promise<{ status: number; body: unknown; headers: Record<string, string> }> => {
	const data = await downloadDataCopy(userId, raw);
	const enc = new TextEncoder();
	if (format === 'zip') {
		const files = copyFiles(data);
		return {
			status: 200,
			body: toZip(files),
			headers: {
				'Content-Type': 'application/zip',
				'Content-Disposition': 'attachment; filename="mis-datos.zip"'
			}
		};
	}
	if (format === 'csv-postas' || format === 'csv-mensajes') {
		const want = format === 'csv-postas' ? 'postas.csv' : 'mensajes.csv';
		const file = copyFiles(data).find((f) => f.name === want)!;
		return {
			status: 200,
			body: file.data,
			headers: {
				'Content-Type': 'text/csv; charset=utf-8',
				'Content-Disposition': `attachment; filename="${want}"`
			}
		};
	}
	return { status: 200, body: data, headers: {} };
};

// Arma la copia: perfil, atributos, posts, mensajes propios, vínculos y
// guardados. Nunca incluye hashes, tokens ni data de terceros (los vínculos
// solo llevan usernames, los mensajes solo los que escribió el dueño).
const buildExport = async (userId: string): Promise<Record<string, unknown>> => {
	const db = orm();
	const perfil = await db
		.select({
			username: users.username,
			email: users.email,
			phone: users.phone,
			fotoUrl: users.photoUrl,
			bio: users.bio,
			accountType: users.accountType,
			visibilidad: users.visibility,
			createdAt: users.createdAt
		})
		.from(users)
		.where(eq(users.id, userId))
		.limit(1);
	const names = await db
		.select({ kind: userNames.kind, name: userNames.name, position: userNames.position })
		.from(userNames)
		.where(eq(userNames.userId, userId));
	const atributos = await db
		.select({ clave: userAttributes.key, valor: userAttributes.value, visible: userAttributes.visible })
		.from(userAttributes)
		.where(eq(userAttributes.userId, userId));
	const myPostas = await db
		.select({
			id: posts.id,
			doc: posts.doc,
			canal: posts.canal,
			visibilidad: posts.visibility,
			resolved: posts.resolved,
			createdAt: posts.createdAt
		})
		.from(posts)
		.where(eq(posts.authorId, userId));
	const myMessages = await db
		.select({
			id: postMessages.id,
			contextoTipo: postMessages.contextType,
			contextoId: postMessages.contextId,
			cuerpo: postMessages.body,
			createdAt: postMessages.createdAt
		})
		.from(postMessages)
		.where(eq(postMessages.authorId, userId));
	const userLinks = await db.select().from(links).where(sql`${links.originId} = ${userId} OR ${links.destinationId} = ${userId}`);
	const counterparts = [...new Set(userLinks.flatMap((v) => [v.originId, v.destinationId]).filter((id) => id !== userId))];
	const otherNames = counterparts.length
		? await db.select({ id: users.id, username: users.username }).from(users).where(sql`${users.id} IN (${sql.join(counterparts.map((id) => sql`${id}`), sql`, `)})`)
		: [];
	const nameOf = new Map(otherNames.map((n) => [n.id, n.username] as const));
	const guardados = await db
		.select({ postId: postInteractions.postId, tipo: postInteractions.type, createdAt: postInteractions.createdAt })
		.from(postInteractions)
		.where(and(eq(postInteractions.userId, userId), eq(postInteractions.type, 'guardado')));
	return {
		version: 1,
		perfil: perfil[0] ?? null,
		names,
		atributos,
		postas: myPostas,
		posts: myPostas,
		mensajes_propios: myMessages,
		vinculos: userLinks.map((v) => ({
			type: v.type,
			estado: v.status,
			origen: v.originId === userId ? 'yo' : (nameOf.get(v.originId) ?? '?'),
			destino: v.destinationId === userId ? 'yo' : (nameOf.get(v.destinationId) ?? '?'),
			createdAt: v.createdAt
		})),
		links: userLinks.map((v) => ({
			type: v.type,
			estado: v.status,
			origen: v.originId === userId ? 'yo' : (nameOf.get(v.originId) ?? '?'),
			destino: v.destinationId === userId ? 'yo' : (nameOf.get(v.destinationId) ?? '?'),
			createdAt: v.createdAt
		})),
		guardados
	};
}

// TYPE: Functional
// ROLE: Exportación de datos propios (PRIV-05): armar el JSON descargable.
// RESPONSIBILITY: Pedir la copia con clave, avisar que está lista y servirla por enlace de 24 h de un solo uso atado al usuario.
// MAIN OPERATION: pedirDatos verifica clave y emite token datos_export; descargarDatos valida y devuelve el JSON.

import { and, desc, eq, gt, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../../config/pgsql.ts';
import {
	postas,
	postaInteracciones,
	postaMensajes,
	tokens,
	userAtributos,
	userNames,
	users,
	vinculos
} from '../../../schema.ts';
import { buscarLargo, consumir, emitir } from '../../../modules/auth/services/tokens.ts';

const DIA_SECS = 24 * 60 * 60;

// Pide la copia: verifica la clave actual, limita a una por día y genera el
// JSON al momento (sin job pesado: el enlace es la respuesta y vence en 24 h).
// Falla si: clave incorrecta (403), ya pidió una hoy (429 con Retry-After).
export const pedirDatos = async (userId: string, password: string): Promise<{ token: string; expiraEnSecs: number }> => {
	const filas = await orm()
		.select({ passHash: users.passHash })
		.from(users)
		.where(and(eq(users.id, userId), eq(users.deleted, false)))
		.limit(1);
	const u = filas[0];
	const ok = u ? await Bun.password.verify(password, u.passHash) : false;
	if (!ok) throw new HTTPException(403, { message: 'la contraseña no coincide' });
	const previas = await orm()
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
	const previa = previas[0]?.createdAt;
	if (previa) {
		const espera = Math.max(1, Math.ceil((previa.getTime() + DIA_SECS * 1000 - Date.now()) / 1000));
		throw new HTTPException(429, { message: 'ya pediste tu copia hoy', cause: { retryAfterSecs: espera } });
	}
	const datos = await armarExportacion(userId);
	const emitido = await emitir({
		userId,
		kind: 'datos_export',
		ttlSecs: DIA_SECS,
		payload: JSON.stringify(datos)
	});
	// PRIV-05 paso 2 del flujo: la copia queda lista al momento y se avisa
	// en la bandeja propia (best-effort: si el aviso falla, el enlace vale igual).
	try {
		const { notificar } = await import('../../../modules/social/notificaciones.ts');
		await notificar({ destinatario: userId, tipo: 'datos_listos' });
	} catch { /* el enlace ya quedó */ }
	return { token: emitido.crudo, expiraEnSecs: DIA_SECS };
}

// Sirve la copia: el token debe ser datos_export vigente del mismo usuario
// (sesión exigida en la ruta). Enlace de un solo uso: al descargar se marca
// usado y un segundo intento da 404. Vencido, usado, ajeno o inexistente → 404 sin oráculo.
export const descargarDatos = async (userId: string, crudo: string): Promise<Record<string, unknown>> => {
	let row;
	try {
		row = await buscarLargo(crudo);
	} catch (e) {
		if (e instanceof HTTPException && e.status === 401)
			throw new HTTPException(404, { message: 'No encontrado' });
		throw e;
	}
	if (row.kind !== 'datos_export' || row.userId !== userId)
		throw new HTTPException(404, { message: 'No encontrado' });
	if (!row.payload) throw new HTTPException(404, { message: 'No encontrado' });
	const datos = JSON.parse(row.payload) as Record<string, unknown>;
	await consumir(row.id);
	return datos;
}

// Arma la copia: perfil, atributos, postas, mensajes propios, vínculos y
// guardados. Nunca incluye hashes, tokens ni datos de terceros (los vínculos
// solo llevan usernames, los mensajes solo los que escribió el dueño).
const armarExportacion = async (userId: string): Promise<Record<string, unknown>> => {
	const db = orm();
	const perfil = await db
		.select({
			username: users.username,
			email: users.email,
			phone: users.phone,
			fotoUrl: users.fotoUrl,
			bio: users.bio,
			tipoCuenta: users.tipoCuenta,
			visibilidad: users.visibilidad,
			createdAt: users.createdAt
		})
		.from(users)
		.where(eq(users.id, userId))
		.limit(1);
	const nombres = await db
		.select({ kind: userNames.kind, name: userNames.name, position: userNames.position })
		.from(userNames)
		.where(eq(userNames.userId, userId));
	const atributos = await db
		.select({ clave: userAtributos.clave, valor: userAtributos.valor, visible: userAtributos.visible })
		.from(userAtributos)
		.where(eq(userAtributos.userId, userId));
	const misPostas = await db
		.select({
			id: postas.id,
			titulo: postas.titulo,
			cuerpo: postas.cuerpo,
			categoriaId: postas.categoriaId,
			visibilidad: postas.visibilidad,
			resolved: postas.resolved,
			createdAt: postas.createdAt
		})
		.from(postas)
		.where(eq(postas.authorId, userId));
	const misMensajes = await db
		.select({
			id: postaMensajes.id,
			contextoTipo: postaMensajes.contextoTipo,
			contextoId: postaMensajes.contextoId,
			cuerpo: postaMensajes.cuerpo,
			createdAt: postaMensajes.createdAt
		})
		.from(postaMensajes)
		.where(eq(postaMensajes.authorId, userId));
	const vinc = await db.select().from(vinculos).where(sql`${vinculos.origenId} = ${userId} OR ${vinculos.destinoId} = ${userId}`);
	const contrapartes = [...new Set(vinc.flatMap((v) => [v.origenId, v.destinoId]).filter((id) => id !== userId))];
	const nombresAjenos = contrapartes.length
		? await db.select({ id: users.id, username: users.username }).from(users).where(sql`${users.id} IN (${sql.join(contrapartes.map((id) => sql`${id}`), sql`, `)})`)
		: [];
	const nombreDe = new Map(nombresAjenos.map((n) => [n.id, n.username] as const));
	const guardados = await db
		.select({ postaId: postaInteracciones.postaId, tipo: postaInteracciones.tipo, createdAt: postaInteracciones.createdAt })
		.from(postaInteracciones)
		.where(and(eq(postaInteracciones.userId, userId), eq(postaInteracciones.tipo, 'guardado')));
	return {
		version: 1,
		perfil: perfil[0] ?? null,
		nombres,
		atributos,
		postas: misPostas,
		mensajes_propios: misMensajes,
		vinculos: vinc.map((v) => ({
			tipo: v.tipo,
			estado: v.estado,
			origen: v.origenId === userId ? 'yo' : (nombreDe.get(v.origenId) ?? '?'),
			destino: v.destinoId === userId ? 'yo' : (nombreDe.get(v.destinoId) ?? '?'),
			createdAt: v.createdAt
		})),
		guardados
	};
}

// TYPE: Functional
// ROLE: Infraestructura compartida de auth (tokens, sesiones, apertura de sesión y códigos).
// RESPONSIBILITY: Concentrar la lógica que usan varios endpoints de auth sin nada de HTTP.
// MAIN OPERATION: emitir/buscar/consumir/revocar tokens, listar/revocar sesiones y abrirSesion.

import { and, eq, gt, isNull, lt, ne, or, sql } from 'drizzle-orm';
import { createHash, createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { HTTPException } from 'hono/http-exception';
import { log } from '../../../api/telemetry.ts';
import { orm } from '../../../db.ts';
import { env } from '../../../env.ts';
import { roles, tokens, users } from '../../../schema.ts';
import type { TokenKind as TokenKindBase } from 'posta-shared';
import { anotarAsync, limpiarAsync } from '../../middleware/limits.ts';
import { LEGALES_VERSION } from '../../../api/modules/legales/content.ts';

// Tokens: único lugar donde viven (sesión, verificación, recovery).
// Núcleo FUND-01 (vive en shared: session|email_verify|phone_verify|recovery);
// los kinds de otras cards (email_change de AUTH, datos_export de PRIV)
// extienden sin redefinir.
export type TokenKind =
	| TokenKindBase
	| 'email_change'
	| 'phone_change'
	| 'datos_export';

// Kinds de un solo uso: emitir uno nuevo invalida los vigentes del mismo (user, kind).
const UN_SOLO_USO: ReadonlySet<TokenKind> = new Set([
	'email_verify',
	'phone_verify',
	'recovery',
	'email_change',
	'phone_change'
]);

// Fallos tolerados antes de bloquear un código de 6 dígitos.
export const MAX_INTENTOS_CODIGO = 5;

// AUTH-05: rotación tras 15 min de vida, gracia de 30 s para el token viejo
// (pestañas en paralelo), last_seen_at máx 1/min. Reloj inyectable para tests.
// Propósito: que los tests controlen el tiempo sin tocar la DB; si falla,
// la rotación rota antes o nunca y la gracia deja de proteger.
// Efecto: fijar un reloj falso altera todos los chequeos de tiempo.
let reloj: () => number = () => Date.now();
/** Fija el reloj (tests); devolver el real con restablecerReloj. */
export const fijarReloj = (fn: () => number): void => {
	reloj = fn;
}
/** Vuelve al reloj real. */
export const restablecerReloj = (): void => {
	reloj = () => Date.now();
}
/** Ahora según el reloj inyectable (ms). */
export const ahoraMs = (): number => {
	return reloj();
}
export const ROTACION_SEGS = 15 * 60;
export const GRACIA_SEGS = 30;
export const VISTO_MS = 60_000;

// Error único para inexistente, vencido, usado o revocado (sin oráculo).
const invalido = (): HTTPException => {
	return new HTTPException(401, { message: 'Credenciales inválidas' });
}

// Compara huellas en tiempo constante, sin cortocircuito.
const ctEq = (a: string, b: string): boolean => {
	const x = Buffer.from(a, 'utf8');
	const y = Buffer.from(b, 'utf8');
	if (x.length !== y.length) return false;
	return timingSafeEqual(x, y);
}

// Huella SHA-256 para tokens largos (32 bytes aleatorios en base64url).
const hashLargo = (crudo: string): string => {
	return createHash('sha256').update(crudo, 'utf8').digest('hex');
}

// Huella HMAC-SHA256(secreto, user_id|kind|código) para códigos de 6 dígitos:
// incluye user_id y kind para que dos usuarios con el mismo código no choquen
// contra el índice único de token_hash.
const hashCodigo = (userId: string, kind: TokenKind, codigo: string): string => {
	return createHmac('sha256', env.TOKEN_SECRET)
		.update(`${userId}|${kind}|${codigo.trim()}`, 'utf8')
		.digest('hex');
}

export type EmitirDto = {
	userId: string;
	kind: TokenKind;
	/** Vida útil en segundos. */
	ttlSecs: number;
	payload?: string | null;
	ip?: string | null;
	userAgent?: string | null;
	persistente?: boolean;
	familyId?: string | null;
	/** Si se pasa, se emite un código de 6 dígitos en vez de un token largo. */
	codigo?: string | null;
}

export type TokenEmitido = {
	id: string;
	/** Valor en claro: se devuelve una sola vez, jamás se guarda ni se loguea. */
	crudo: string;
	familyId: string | null;
}

// Emite un token de cualquier kind; en kinds de un solo uso invalida los vigentes
// del mismo (user, kind). Devuelve el crudo una sola vez.
export const emitir = async (dto: EmitirDto): Promise<TokenEmitido> => {
	const ahora = sql`now()`;
	if (UN_SOLO_USO.has(dto.kind)) {
		await orm()
			.update(tokens)
			.set({ revokedAt: ahora })
			.where(
				and(
					eq(tokens.userId, dto.userId),
					eq(tokens.kind, dto.kind),
					isNull(tokens.revokedAt),
					isNull(tokens.usedAt)
				)
			);
	}
	const esCodigo = dto.codigo != null;
	const crudo = esCodigo
		? dto.codigo!.trim()
		: randomBytes(32).toString('base64url');
	const huella = esCodigo
		? hashCodigo(dto.userId, dto.kind, crudo)
		: hashLargo(crudo);
	const familyId =
		dto.kind === 'session' ? (dto.familyId ?? randomUUID()) : (dto.familyId ?? null);
	const filas = await orm()
		.insert(tokens)
		.values({
			userId: dto.userId,
			kind: dto.kind,
			tokenHash: huella,
			familyId,
			persistente: dto.persistente ?? false,
			payload: dto.payload ?? null,
			ip: dto.ip ?? null,
			userAgent: dto.userAgent ?? null,
			expiresAt: sql`now() + (${dto.ttlSecs} * INTERVAL '1 second')`
		} as never)
		.returning({ id: tokens.id });
	return { id: filas[0]!.id, crudo, familyId };
}

export type TokenFila = typeof tokens.$inferSelect;

// Busca un token largo por su valor en claro (se hashea internamente) y verifica
// vigencia: inexistente, vencido, usado o revocado dan el mismo 401.
export const buscarLargo = async (crudo: string): Promise<TokenFila> => {
	const huella = hashLargo(crudo.trim());
	const filas = await orm()
		.select()
		.from(tokens)
		.where(eq(tokens.tokenHash, huella))
		.limit(1);
	const row = filas[0];
	if (!row || !ctEq(row.tokenHash, huella) || !vigente(row)) throw invalido();
	return row;
}

// Busca un código de 6 dígitos por (user_id, kind) y lo compara en tiempo
// constante. Cada fallo suma un intento; al 5to el código queda bloqueado (429).
// Inexistente, vencido, usado, revocado o bloqueado dan el mismo error que un
// código erróneo, salvo el bloqueo que es 429.
export const buscarCodigo = async (
	userId: string,
	kind: TokenKind,
	codigo: string
): Promise<TokenFila> => {
	const filas = await orm()
		.select()
		.from(tokens)
		.where(
			and(
				eq(tokens.userId, userId),
				eq(tokens.kind, kind),
				isNull(tokens.usedAt),
				isNull(tokens.revokedAt),
				gt(tokens.expiresAt, sql`now()`)
			)
		)
		.limit(1);
	const row = filas[0];
	const huella = hashCodigo(userId, kind, codigo);
	if (!row || !ctEq(row.tokenHash, huella)) {
		if (row) {
			const intentos = (row.intentos ?? 0) + 1;
			if (intentos >= MAX_INTENTOS_CODIGO) {
				await orm()
					.update(tokens)
					.set({ intentos, revokedAt: sql`now()` })
					.where(eq(tokens.id, row.id));
				throw new HTTPException(429, { message: 'Demasiados intentos' });
			}
			await orm().update(tokens).set({ intentos }).where(eq(tokens.id, row.id));
		}
		throw invalido();
	}
	return row;
}

// Vigencia en memoria (reloj inyectable, para no depender del reloj de la
// DB en tests): sin revocar, sin usar y sin vencer.
const vigente = (row: TokenFila): boolean => {
	if (row.revokedAt != null || row.usedAt != null) return false;
	return new Date(row.expiresAt).getTime() > ahoraMs();
}

// Consume un token de un solo uso (marca used_at); el segundo uso falla con 401.
export const consumir = async (id: string): Promise<void> => {
	const filas = await orm()
		.update(tokens)
		.set({ usedAt: sql`now()` })
		.where(and(eq(tokens.id, id), isNull(tokens.usedAt)))
		.returning({ id: tokens.id });
	if (!filas[0]) throw invalido();
}

// Consume un token largo por (kind, valor en claro) en un paso atómico:
// hash → verifica vigencia con el reloj inyectable → marca used_at solo si
// sigue sin usar. Vencido, usado, revocado o inexistente: mismo error
// genérico. Dos consumos concurrentes: solo uno marca used_at.
export const consumirLargo = async (kind: TokenKind, crudo: string): Promise<TokenFila> => {
	const huella = hashLargo(crudo.trim());
	const filas = await orm()
		.select()
		.from(tokens)
		.where(and(eq(tokens.kind, kind), eq(tokens.tokenHash, huella)))
		.limit(1);
	const row = filas[0];
	if (!row || !ctEq(row.tokenHash, huella) || !vigente(row)) throw invalido();
	const marcadas = await orm()
		.update(tokens)
		.set({ usedAt: sql`now()` })
		.where(and(eq(tokens.id, row.id), isNull(tokens.usedAt), isNull(tokens.revokedAt)))
		.returning();
	if (!marcadas[0]) throw invalido();
	return marcadas[0] as TokenFila;
}

// Revoca un token puntual por su id.
export const revocarPorId = async (id: string): Promise<void> => {
	await orm()
		.update(tokens)
		.set({ revokedAt: sql`now()` })
		.where(and(eq(tokens.id, id), isNull(tokens.revokedAt)));
}

// Revoca una familia entera (cadena de rotación de una sesión).
export const revocarFamilia = async (familyId: string): Promise<void> => {
	await orm()
		.update(tokens)
		.set({ revokedAt: sql`now()` })
		.where(and(eq(tokens.familyId, familyId), isNull(tokens.revokedAt)));
}

// Revoca todos los tokens de un usuario, opcionalmente de un solo kind.
export const revocarUsuario = async (userId: string, kind?: TokenKind): Promise<void> => {
	const conds = [eq(tokens.userId, userId), isNull(tokens.revokedAt)];
	if (kind) conds.push(eq(tokens.kind, kind));
	await orm()
		.update(tokens)
		.set({ revokedAt: sql`now()` })
		.where(and(...conds));
}

// Limpia tokens vencidos (la llama un job); devuelve cuántos borró.
export const limpiar = async (): Promise<number> => {
	const filas = await orm()
		.delete(tokens)
		.where(lt(tokens.expiresAt, sql`now()`))
		.returning({ id: tokens.id });
	return filas.length;
}

// Refresca last_seen_at como máximo una vez por minuto (sesiones).
export const marcarVisto = async (id: string, visto: Date | null): Promise<void> => {
	if (visto && ahoraMs() - new Date(visto).getTime() < VISTO_MS) return;
	await orm().update(tokens).set({ lastSeenAt: sql`now()` }).where(eq(tokens.id, id));
}

// Busca una sesión por su crudo sin exigir vigencia: devuelve la fila aunque
// esté usada (para gracia/robo). Inexistente da el mismo 401 sin oráculo.
export const buscarSesionCruda = async (crudo: string): Promise<TokenFila> => {
	const huella = hashLargo(crudo.trim());
	const filas = await orm()
		.select()
		.from(tokens)
		.where(eq(tokens.tokenHash, huella))
		.limit(1);
	const row = filas[0];
	if (!row || !ctEq(row.tokenHash, huella)) throw invalido();
	return row;
}

// Token vigente más nuevo de una familia (el reemplazo tras rotar).
export const vigenteDeFamilia = async (familyId: string): Promise<TokenFila | null> => {
	const filas = await orm()
		.select()
		.from(tokens)
		.where(and(eq(tokens.familyId, familyId), isNull(tokens.usedAt), isNull(tokens.revokedAt)))
		.limit(10);
	const vivas = filas.filter((r) => new Date(r.expiresAt).getTime() > ahoraMs());
	vivas.sort((a, b) => +new Date(b.createdAt!) - +new Date(a.createdAt!));
	return vivas[0] ?? null;
}

// Rota una sesión: emite un token nuevo de la misma familia y marca el viejo
// con used_at (gracia de 30 s para pestañas en paralelo). Devuelve el crudo nuevo.
export const rotarSesion = async (row: TokenFila, ttlSecs: number): Promise<TokenEmitido> => {
	const nuevo = await emitir({
		userId: row.userId,
		kind: 'session',
		ttlSecs,
		ip: row.ip,
		userAgent: row.userAgent,
		persistente: row.persistente ?? false,
		familyId: row.familyId
	});
	await orm()
		.update(tokens)
		.set({ usedAt: sql`now()` })
		.where(and(eq(tokens.id, row.id), isNull(tokens.usedAt)));
	return nuevo;
}

// Códigos de un solo uso: generar el código de 6 dígitos y enmascarar destinos.
export const codigo6 = (): string => {
	return String(randomInt(100000, 1000000));
}

export const enmascarar = (dest: string): string => {
	const at = dest.indexOf('@');
	if (at >= 0) return `${dest[0] ?? ''}***@${dest.slice(at + 1)}`;
	return dest.length <= 4 ? '***' : `***${dest.slice(-4)}`;
}

// Tiempos de vida de la sesión única (cookie posta_sid).
export const SESSION_HORAS = 24;
export const SESSION_DIAS = 30;

// Sesiones activas por familia: listar y revocar.

export type SesionActiva = {
	family_id: string;
	dispositivo: string;
	navegador: string;
	sistema: string;
	ip: string | null;
	last_seen_at: string;
	actual: boolean;
	creada_at: string;
}

// user_agent → navegador/SO aproximados (substring, sin dependencia nueva).
const parsearAgente = (ua: string | null): { navegador: string; sistema: string } => {
	const s = ua ?? '';
	let navegador = 'Desconocido';
	if (/edg/i.test(s)) navegador = 'Edge';
	else if (/opr|opera/i.test(s)) navegador = 'Opera';
	else if (/chrome/i.test(s)) navegador = 'Chrome';
	else if (/firefox/i.test(s)) navegador = 'Firefox';
	else if (/safari/i.test(s)) navegador = 'Safari';
	else if (/curl/i.test(s)) navegador = 'curl';
	let sistema = 'Desconocido';
	if (/android/i.test(s)) sistema = 'Android';
	else if (/iphone|ipad|ios/i.test(s)) sistema = 'iOS';
	else if (/windows/i.test(s)) sistema = 'Windows';
	else if (/mac os|macintosh/i.test(s)) sistema = 'macOS';
	else if (/linux/i.test(s)) sistema = 'Linux';
	return { navegador, sistema };
}

// IP aproximada: nunca se expone completa (AUTH-12 El sistema 1). IPv4
// conserva /24, IPv6 los primeros 4 grupos, resto enmascarado; si no
// parsea, devuelve null en vez de la original.
// Propósito: dar zona aproximada sin permitir identificar el origen exacto.
export const aproximarIp = (ip: string | null): string | null => {
	if (!ip) return null;
	if (ip.includes('.')) {
		const p = ip.split('.');
		if (p.length !== 4 || p.some((x) => !/^\d{1,3}$/.test(x))) return null;
		return `${p[0]}.${p[1]}.${p[2]}.0`;
	}
	if (ip.includes(':')) return `${ip.split(':').slice(0, 4).join(':')}::`;
	return null;
}

// Familias session vigentes del usuario (no revocadas, no usadas, no vencidas),
// una fila por family_id con el token más reciente (ip/UA/último uso).
export const listarSesiones = async (userId: string, familiaActual: string | null): Promise<SesionActiva[]> => {
	const filas = await orm()
		.select()
		.from(tokens)
		.where(
			and(
				eq(tokens.userId, userId),
				eq(tokens.kind, 'session'),
				isNull(tokens.revokedAt),
				isNull(tokens.usedAt),
				sql`${tokens.expiresAt} > now()`
			)
		);
	const vivas = filas.filter((r) => new Date(r.expiresAt).getTime() > ahoraMs() && r.familyId);
	vivas.sort((a, b) => +new Date(b.lastSeenAt!) - +new Date(a.lastSeenAt!));
	const porFamilia = new Map<string, (typeof vivas)[number]>();
	for (const r of vivas) if (!porFamilia.has(r.familyId!)) porFamilia.set(r.familyId!, r);
	return [...porFamilia.values()].map((r) => {
		const { navegador, sistema } = parsearAgente(r.userAgent);
		return {
			family_id: r.familyId!,
			dispositivo: sistema,
			navegador,
			sistema,
			ip: aproximarIp(r.ip ?? null),
			last_seen_at: new Date(r.lastSeenAt!).toISOString(),
			actual: r.familyId === familiaActual,
			creada_at: new Date(r.createdAt!).toISOString()
		};
	});
}

// Dueño de una familia (user_id del token session vigente), o null si no existe.
// Propósito: el DELETE puntual distingue ajeno (404) de propio sin oráculo.
export const familiaDe = async (familyId: string): Promise<string | null> => {
	const filas = await orm()
		.select({ userId: tokens.userId })
		.from(tokens)
		.where(
			and(
				eq(tokens.familyId, familyId),
				eq(tokens.kind, 'session'),
				isNull(tokens.revokedAt),
				isNull(tokens.usedAt),
				sql`${tokens.expiresAt} > now()`
			)
		)
		.limit(1);
	return filas[0]?.userId ?? null;
}

// Revoca una familia solo si es del usuario; ajena o inexistente es 404.
export const revocarFamiliaAjena = async (familyId: string, userId: string): Promise<void> => {
	const dueño = await familiaDe(familyId);
	if (!dueño || dueño !== userId)
		throw new HTTPException(404, { message: 'No encontrado' });
	await revocarFamilia(familyId);
}

// Revoca todas las familias del usuario menos la actual; devuelve cuántas cerró.
export const revocarTodasMenos = async (userId: string, familiaActual: string | null): Promise<number> => {
	const conds = [
		eq(tokens.userId, userId),
		eq(tokens.kind, 'session'),
		isNull(tokens.revokedAt),
		isNull(tokens.usedAt),
		sql`${tokens.expiresAt} > now()`
	];
	const filas = await orm()
		.update(tokens)
		.set({ revokedAt: sql`now()` })
		.where(
			familiaActual
				? and(...conds, ne(tokens.familyId, familiaActual))
				: and(...conds)
		)
		.returning({ familyId: tokens.familyId });
	return new Set(filas.map((f) => f.familyId)).size;
}

// Apertura de sesión única: verifica clave y emite el token session.

// Hash dummy precomputado (Argon2id válido) para logins de cuentas
// inexistentes: iguala el timing sin tocar la DB.
const DUMMY_HASH =
	'$argon2id$v=19$m=19456,t=2,p=1$cG9zdGEtZHVtbXktc2FsdA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

// Verifica clave contra hash; cualquier fallo responde false.
const verifyPassword = async (plain: string, hash: string): Promise<boolean> => {
	try {
		return await Bun.password.verify(plain, hash);
	} catch {
		return false;
	}
}

// Verifica contra el dummy cuando la cuenta no existe (anti-enumeración).
const verifyDummy = async (plain: string): Promise<boolean> => {
	return verifyPassword(plain, DUMMY_HASH);
}

// Abre sesión única; con recordarme dura 30 días y la cookie es persistente,
// sin él dura 24 horas y la cookie muere al cerrar el navegador.
// AUTH-12: si la cuenta tiene baja voluntaria vigente (<30d), la restaura
// (deleted=false, parcela reservada→ocupada) y avisa con restaurada=true.
// Baja de admin o plazo vencido: 401 genérico, sin restaurar ni revelar nada.
// NOTA: pasado el plazo la purga la haría el job de INFRA-02 (inexistente:
// solo comentario, acá no se borra nada).
// MOD-02: suspendido con clave correcta recibe 403 {code:'suspendida',hasta}
// con el motivo; con clave incorrecta ya salió 401 arriba (sin oráculo).
// Suspendida y vencida (plazo pasado) entra igual que una cuenta normal.
export const abrirSesion = async (
	identifier: string,
	password: string,
	userAgent: string,
	ip: string,
	recordarme = false
): Promise<{ crudo: string; userId: string; username: string; tipoCuenta: string; rol: string; persistente: boolean; restaurada: boolean; terminosAceptados: boolean; terminosVersion: string; emailVerificado: boolean }> => {
	const lookup = identifier.includes('@') ? identifier.trim().toLowerCase() : identifier.trim();
	const ua = (userAgent ?? '').trim() || 'unknown';
	const filas = await orm()
		.select({ id: users.id, passHash: users.passHash, username: users.username, tipoCuenta: users.tipoCuenta, rol: roles.name, vemail: users.vemail, deleted: users.deleted, deletedAt: users.deletedAt, bajaMotivo: users.bajaMotivo, terminosVersion: users.terminosVersion, suspendidoHasta: users.suspendidoHasta, suspensionMotivo: users.suspensionMotivo })
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(
			or(sql`lower(${users.username}) = ${lookup.toLowerCase()}`, sql`lower(${users.email}) = ${lookup.toLowerCase()}`)
		)
		.limit(1);
	const found = filas[0];
	if (!found) {
		await verifyDummy(password);
		const a = await anotarAsync('login', `id:${lookup}`);
		const espera = a ?? (await anotarAsync('login', `ip:${ip}`));
		if (espera != null)
			throw new HTTPException(429, {
				message: 'Demasiados intentos',
				cause: { retryAfterSecs: espera }
			});
		log.info(JSON.stringify({ evento: 'login fallido', ...{ ip } }));
		throw new HTTPException(401, { message: 'Credenciales inválidas' });
	}
	if (!(await verifyPassword(password, found.passHash))) {
		const b = await anotarAsync('login', `id:${lookup}`);
		const espera = b ?? (await anotarAsync('login', `ip:${ip}`));
		if (espera != null)
			throw new HTTPException(429, {
				message: 'Demasiados intentos',
				cause: { retryAfterSecs: espera }
			});
		log.info(JSON.stringify({ evento: 'login fallido', ...{ userId: found.id, ip } }));
		throw new HTTPException(401, { message: 'Credenciales inválidas' });
	}
	await limpiarAsync('login', `id:${lookup}`);
	await limpiarAsync('login', `ip:${ip}`);
	if (found.suspendidoHasta) {
		const hasta = new Date(found.suspendidoHasta).getTime();
		if (!Number.isNaN(hasta) && hasta > Date.now()) {
			const h = new Date(hasta).toISOString();
			log.info(JSON.stringify({ evento: 'login suspendido', ...{ userId: found.id, ip } }));
			throw new HTTPException(403, {
				message: 'Cuenta suspendida',
				cause: { code: 'suspendida', hasta: h, motivo: found.suspensionMotivo ?? null }
			});
		}
	}
	let restaurada = false;
	if (found.deleted) {
		const dentro = found.deletedAt != null && Date.now() - new Date(found.deletedAt).getTime() < 30 * 24 * 60 * 60 * 1000;
		if (found.bajaMotivo !== 'voluntaria' || !dentro) {
			log.info(JSON.stringify({ evento: 'login fallido', ...{ ip } }));
			throw new HTTPException(401, { message: 'Credenciales inválidas' });
		}
		await orm().transaction(async (t) => {
			await t
				.update(users)
				.set({ deleted: false, deletedAt: null, bajaMotivo: null })
				.where(and(eq(users.id, found.id), eq(users.deleted, true)));
			await t.execute(sql`UPDATE "parcelas" SET "estado" = 'ocupada', "liberada_at" = NULL WHERE "ocupante_id" = ${found.id} AND "ocupante_tipo" = 'usuario' AND "estado" = 'reservada'`);
		});
		restaurada = true;
		log.info(JSON.stringify({ evento: 'cuenta restaurada tras baja voluntaria', ...{ userId: found.id, ip } }));
	}
	const emitido = await emitir({
		userId: found.id,
		kind: 'session',
		ttlSecs: recordarme ? SESSION_DIAS * 24 * 60 * 60 : SESSION_HORAS * 60 * 60,
		ip,
		userAgent: ua,
		persistente: recordarme
	});
	log.info(JSON.stringify({ evento: 'sesión abierta', ...{ userId: found.id, ip } }));
	const terminosAceptados = found.terminosVersion === LEGALES_VERSION;
	return { crudo: emitido.crudo, userId: found.id, username: found.username, tipoCuenta: found.tipoCuenta, rol: found.rol, persistente: recordarme, restaurada, terminosAceptados, terminosVersion: LEGALES_VERSION, emailVerificado: found.vemail != null };
}

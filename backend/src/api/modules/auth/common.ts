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
import { recordAsync, clearAsync } from '../../middleware/limits.ts';
import { LEGAL_VERSION } from '../../../api/modules/legales/content.ts';

// Tokens: único lugar donde viven (sesión, verificación, recovery).
// Núcleo FUND-01 (vive en shared: session|email_verify|phone_verify|recovery);
// los kinds de otras cards (email_change de AUTH, datos_export de PRIV)
// extienden sin redefinir.
/** Símbolo exportado `TokenKind`. */
export type TokenKind =
	| TokenKindBase
	| 'email_change'
	| 'phone_change'
	| 'datos_export';

// Kinds de un solo uso: emitir uno nuevo invalida los vigentes del mismo (user, kind).
const SINGLE_USE: ReadonlySet<TokenKind> = new Set([
	'email_verify',
	'phone_verify',
	'recovery',
	'email_change',
	'phone_change'
]);

// Fallos tolerados antes de bloquear un código de 6 dígitos.
/** Símbolo exportado `MAX_CODE_ATTEMPTS`. */
export const MAX_CODE_ATTEMPTS = 5;

// AUTH-05: rotación tras 15 min de vida, gracia de 30 s para el token viejo
// (pestañas en paralelo), last_seen_at máx 1/min. Reloj inyectable para tests.
// Propósito: que los tests controlen el tiempo sin tocar la DB; si falla,
// la rotación rota antes o nunca y la gracia deja de proteger.
// Efecto: fijar un reloj falso altera todos los chequeos de tiempo.
let clock: () => number = () => Date.now();
/** Fija el reloj (tests); devolver el real con restablecerReloj. */
export const setClock = (fn: () => number): void => {
	clock = fn;
}
/** Vuelve al reloj real. */
export const resetClock = (): void => {
	clock = () => Date.now();
}
/** Ahora según el reloj inyectable (ms). */
export const nowMs = (): number => {
	return clock();
}
/** Símbolo exportado `ROTATION_SECS`. */
export const ROTATION_SECS = 15 * 60;
/** Símbolo exportado `GRACE_SECS`. */
export const GRACE_SECS = 30;
/** Símbolo exportado `SEEN_MS`. */
export const SEEN_MS = 60_000;

// Error único para inexistente, vencido, usado o revocado (sin oráculo).
const invalid = (): HTTPException => {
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
const hashLong = (raw: string): string => {
	return createHash('sha256').update(raw, 'utf8').digest('hex');
}

// Huella HMAC-SHA256(secreto, user_id|kind|código) para códigos de 6 dígitos:
// incluye user_id y kind para que dos usuarios con el mismo código no choquen
// contra el índice único de token_hash.
const hashCode = (userId: string, kind: TokenKind, code: string): string => {
	return createHmac('sha256', env.TOKEN_SECRET)
		.update(`${userId}|${kind}|${code.trim()}`, 'utf8')
		.digest('hex');
}

/** Símbolo exportado `EmitDto`. */
export type EmitDto = {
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
	code?: string | null;
}

/** Símbolo exportado `EmittedToken`. */
export type EmittedToken = {
	id: string;
	/** Valor en claro: se devuelve una sola vez, jamás se guarda ni se loguea. */
	raw: string;
	familyId: string | null;
}

// Emite un token de cualquier kind; en kinds de un solo uso invalida los vigentes
// del mismo (user, kind). Devuelve el crudo una sola vez.
/** Símbolo exportado `emit`. */
export const emit = async (dto: EmitDto): Promise<EmittedToken> => {
	const ahora = sql`now()`;
	if (SINGLE_USE.has(dto.kind)) {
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
	const isCode = dto.code != null;
	const raw = isCode
		? dto.code!.trim()
		: randomBytes(32).toString('base64url');
	const digest = isCode
		? hashCode(dto.userId, dto.kind, raw)
		: hashLong(raw);
	const familyId =
		dto.kind === 'session' ? (dto.familyId ?? randomUUID()) : (dto.familyId ?? null);
	const rows = await orm()
		.insert(tokens)
		.values({
			userId: dto.userId,
			kind: dto.kind,
			tokenHash: digest,
			familyId,
			persistente: dto.persistente ?? false,
			payload: dto.payload ?? null,
			ip: dto.ip ?? null,
			userAgent: dto.userAgent ?? null,
			expiresAt: sql`now() + (${dto.ttlSecs} * INTERVAL '1 second')`
		} as never)
		.returning({ id: tokens.id });
	return { id: rows[0]!.id, raw, familyId };
}

/** Símbolo exportado `TokenRow`. */
export type TokenRow = typeof tokens.$inferSelect;

// Busca un token largo por su valor en claro (se hashea internamente) y verifica
// vigencia: inexistente, vencido, usado o revocado dan el mismo 401.
/** Símbolo exportado `searchLong`. */
export const searchLong = async (raw: string): Promise<TokenRow> => {
	const digest = hashLong(raw.trim());
	const rows = await orm()
		.select()
		.from(tokens)
		.where(eq(tokens.tokenHash, digest))
		.limit(1);
	const row = rows[0];
	if (!row || !ctEq(row.tokenHash, digest) || !isValid(row)) throw invalid();
	return row;
}

// Busca un código de 6 dígitos por (user_id, kind) y lo compara en tiempo
// constante. Cada fallo suma un intento; al 5to el código queda bloqueado (429).
// Inexistente, vencido, usado, revocado o bloqueado dan el mismo error que un
// código erróneo, salvo el bloqueo que es 429.
/** Símbolo exportado `searchCode`. */
export const searchCode = async (
	userId: string,
	kind: TokenKind,
	code: string
): Promise<TokenRow> => {
	const rows = await orm()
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
	const row = rows[0];
	const digest = hashCode(userId, kind, code);
	if (!row || !ctEq(row.tokenHash, digest)) {
		if (row) {
			const attempts = (row.attempts ?? 0) + 1;
			if (attempts >= MAX_CODE_ATTEMPTS) {
				await orm()
					.update(tokens)
					.set({ attempts, revokedAt: sql`now()` })
					.where(eq(tokens.id, row.id));
				throw new HTTPException(429, { message: 'Demasiados intentos' });
			}
			await orm().update(tokens).set({ attempts }).where(eq(tokens.id, row.id));
		}
		throw invalid();
	}
	return row;
}

// Vigencia en memoria (reloj inyectable, para no depender del reloj de la
// DB en tests): sin revocar, sin usar y sin vencer.
const isValid = (row: TokenRow): boolean => {
	if (row.revokedAt != null || row.usedAt != null) return false;
	return new Date(row.expiresAt).getTime() > nowMs();
}

// Consume un token de un solo uso (marca used_at); el segundo uso falla con 401.
/** Símbolo exportado `consume`. */
export const consume = async (id: string): Promise<void> => {
	const rows = await orm()
		.update(tokens)
		.set({ usedAt: sql`now()` })
		.where(and(eq(tokens.id, id), isNull(tokens.usedAt)))
		.returning({ id: tokens.id });
	if (!rows[0]) throw invalid();
}

// Consume un token largo por (kind, valor en claro) en un paso atómico:
// hash → verifica vigencia con el reloj inyectable → marca used_at solo si
// sigue sin usar. Vencido, usado, revocado o inexistente: mismo error
// genérico. Dos consumos concurrentes: solo uno marca used_at.
/** Símbolo exportado `consumeLong`. */
export const consumeLong = async (kind: TokenKind, raw: string): Promise<TokenRow> => {
	const digest = hashLong(raw.trim());
	const rows = await orm()
		.select()
		.from(tokens)
		.where(and(eq(tokens.kind, kind), eq(tokens.tokenHash, digest)))
		.limit(1);
	const row = rows[0];
	if (!row || !ctEq(row.tokenHash, digest) || !isValid(row)) throw invalid();
	const marked = await orm()
		.update(tokens)
		.set({ usedAt: sql`now()` })
		.where(and(eq(tokens.id, row.id), isNull(tokens.usedAt), isNull(tokens.revokedAt)))
		.returning();
	if (!marked[0]) throw invalid();
	return marked[0] as TokenRow;
}

// Revoca un token puntual por su id.
/** Símbolo exportado `revokeById`. */
export const revokeById = async (id: string): Promise<void> => {
	await orm()
		.update(tokens)
		.set({ revokedAt: sql`now()` })
		.where(and(eq(tokens.id, id), isNull(tokens.revokedAt)));
}

// Revoca una familia entera (cadena de rotación de una sesión).
/** Símbolo exportado `revokeFamily`. */
export const revokeFamily = async (familyId: string): Promise<void> => {
	await orm()
		.update(tokens)
		.set({ revokedAt: sql`now()` })
		.where(and(eq(tokens.familyId, familyId), isNull(tokens.revokedAt)));
}

// Revoca todos los tokens de un usuario, opcionalmente de un solo kind.
/** Símbolo exportado `revokeUser`. */
export const revokeUser = async (userId: string, kind?: TokenKind): Promise<void> => {
	const conds = [eq(tokens.userId, userId), isNull(tokens.revokedAt)];
	if (kind) conds.push(eq(tokens.kind, kind));
	await orm()
		.update(tokens)
		.set({ revokedAt: sql`now()` })
		.where(and(...conds));
}

// Limpia tokens vencidos (la llama un job); devuelve cuántos borró.
/** Símbolo exportado `cleanTokens`. */
export const cleanTokens = async (): Promise<number> => {
	const rows = await orm()
		.delete(tokens)
		.where(lt(tokens.expiresAt, sql`now()`))
		.returning({ id: tokens.id });
	return rows.length;
}

// Refresca last_seen_at como máximo una vez por minuto (sesiones).
/** Símbolo exportado `markSeen`. */
export const markSeen = async (id: string, seen: Date | null): Promise<void> => {
	if (seen && nowMs() - new Date(seen).getTime() < SEEN_MS) return;
	await orm().update(tokens).set({ lastSeenAt: sql`now()` }).where(eq(tokens.id, id));
}

// Busca una sesión por su crudo sin exigir vigencia: devuelve la fila aunque
// esté usada (para gracia/robo). Inexistente da el mismo 401 sin oráculo.
/** Símbolo exportado `searchRawSession`. */
export const searchRawSession = async (raw: string): Promise<TokenRow> => {
	const digest = hashLong(raw.trim());
	const rows = await orm()
		.select()
		.from(tokens)
		.where(eq(tokens.tokenHash, digest))
		.limit(1);
	const row = rows[0];
	if (!row || !ctEq(row.tokenHash, digest)) throw invalid();
	return row;
}

// Token vigente más nuevo de una familia (el reemplazo tras rotar).
/** Símbolo exportado `validInFamily`. */
export const validInFamily = async (familyId: string): Promise<TokenRow | null> => {
	const rows = await orm()
		.select()
		.from(tokens)
		.where(and(eq(tokens.familyId, familyId), isNull(tokens.usedAt), isNull(tokens.revokedAt)))
		.limit(10);
	const alive = rows.filter((r) => new Date(r.expiresAt).getTime() > nowMs());
	alive.sort((a, b) => +new Date(b.createdAt!) - +new Date(a.createdAt!));
	return alive[0] ?? null;
}

// Rota una sesión: emite un token nuevo de la misma familia y marca el viejo
// con used_at (gracia de 30 s para pestañas en paralelo). Devuelve el crudo nuevo.
/** Símbolo exportado `rotateSession`. */
export const rotateSession = async (row: TokenRow, ttlSecs: number): Promise<EmittedToken> => {
	const issued = await emit({
		userId: row.userId,
		kind: 'session',
		ttlSecs,
		ip: row.ip,
		userAgent: row.userAgent,
		persistente: row.persistent ?? false,
		familyId: row.familyId
	});
	await orm()
		.update(tokens)
		.set({ usedAt: sql`now()` })
		.where(and(eq(tokens.id, row.id), isNull(tokens.usedAt)));
	return issued;
}

// Códigos de un solo uso: generar el código de 6 dígitos y enmascarar destinos.
/** Símbolo exportado `code6`. */
export const code6 = (): string => {
	return String(randomInt(100000, 1000000));
}

/** Símbolo exportado `mask`. */
export const mask = (target: string): string => {
	const at = target.indexOf('@');
	if (at >= 0) return `${target[0] ?? ''}***@${target.slice(at + 1)}`;
	return target.length <= 4 ? '***' : `***${target.slice(-4)}`;
}

// Tiempos de vida de la sesión única (cookie posta_sid).
/** Símbolo exportado `SESSION_HOURS`. */
export const SESSION_HOURS = 24;
/** Símbolo exportado `SESSION_DAYS`. */
export const SESSION_DAYS = 30;

// Sesiones activas por familia: listar y revocar.

// WIRE: las claves de SesionActiva viajan tal cual al JSON de GET /me/sesiones.
/** Símbolo exportado `ActiveSession`. */
export type ActiveSession = {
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
const parseAgent = (ua: string | null): { navegador: string; sistema: string } => {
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
// conserva /24, IPv6 los primeros 4 groups, resto enmascarado; si no
// parsea, devuelve null en vez de la original.
// Propósito: dar zona aproximada sin permitir identificar el origen exacto.
/** Símbolo exportado `approximateIp`. */
export const approximateIp = (ip: string | null): string | null => {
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
/** Símbolo exportado `listSessions`. */
export const listSessions = async (userId: string, currentFamily: string | null): Promise<ActiveSession[]> => {
	const rows = await orm()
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
	const alive = rows.filter((r) => new Date(r.expiresAt).getTime() > nowMs() && r.familyId);
	alive.sort((a, b) => +new Date(b.lastSeenAt!) - +new Date(a.lastSeenAt!));
	const byFamily = new Map<string, (typeof alive)[number]>();
	for (const r of alive) if (!byFamily.has(r.familyId!)) byFamily.set(r.familyId!, r);
	return [...byFamily.values()].map((r) => {
		const { navegador, sistema } = parseAgent(r.userAgent);
		return {
			family_id: r.familyId!,
			dispositivo: sistema,
			navegador,
			sistema,
			ip: approximateIp(r.ip ?? null),
			last_seen_at: new Date(r.lastSeenAt!).toISOString(),
			actual: r.familyId === currentFamily,
			creada_at: new Date(r.createdAt!).toISOString()
		};
	});
}

// Dueño de una familia (user_id del token session vigente), o null si no existe.
// Propósito: el DELETE puntual distingue ajeno (404) de propio sin oráculo.
/** Símbolo exportado `familyOf`. */
export const familyOf = async (familyId: string): Promise<string | null> => {
	const rows = await orm()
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
	return rows[0]?.userId ?? null;
}

// Revoca una familia solo si es del usuario; ajena o inexistente es 404.
/** Símbolo exportado `revokeOtherFamily`. */
export const revokeOtherFamily = async (familyId: string, userId: string): Promise<void> => {
	const owner = await familyOf(familyId);
	if (!owner || owner !== userId)
		throw new HTTPException(404, { message: 'No encontrado' });
	await revokeFamily(familyId);
}

// Revoca todas las familias del usuario menos la actual; devuelve cuántas cerró.
/** Símbolo exportado `revokeAllExcept`. */
export const revokeAllExcept = async (userId: string, currentFamily: string | null): Promise<number> => {
	const conds = [
		eq(tokens.userId, userId),
		eq(tokens.kind, 'session'),
		isNull(tokens.revokedAt),
		isNull(tokens.usedAt),
		sql`${tokens.expiresAt} > now()`
	];
	const rows = await orm()
		.update(tokens)
		.set({ revokedAt: sql`now()` })
		.where(
			currentFamily
				? and(...conds, ne(tokens.familyId, currentFamily))
				: and(...conds)
		)
		.returning({ familyId: tokens.familyId });
	return new Set(rows.map((f) => f.familyId)).size;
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
/** Símbolo exportado `openSession`. */
export const openSession = async (
	identifier: string,
	password: string,
	userAgent: string,
	ip: string,
	remember = false
): Promise<{ raw: string; userId: string; username: string; accountType: string; rol: string; persistente: boolean; restored: boolean; termsAccepted: boolean; terminosVersion: string; emailVerified: boolean }> => {
	const lookup = identifier.includes('@') ? identifier.trim().toLowerCase() : identifier.trim();
	const ua = (userAgent ?? '').trim() || 'unknown';
	const rows = await orm()
		.select({ id: users.id, passHash: users.passHash, username: users.username, accountType: users.accountType, rol: roles.name, vemail: users.vemail, deleted: users.deleted, deletedAt: users.deletedAt, bajaMotivo: users.deactivationReason, terminosVersion: users.termsVersion, suspendidoHasta: users.suspendedUntil, suspensionMotivo: users.suspensionReason })
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(
			or(sql`lower(${users.username}) = ${lookup.toLowerCase()}`, sql`lower(${users.email}) = ${lookup.toLowerCase()}`)
		)
		.limit(1);
	const found = rows[0];
	if (!found) {
		await verifyDummy(password);
		const a = await recordAsync('login', `id:${lookup}`);
		const wait = a ?? (await recordAsync('login', `ip:${ip}`));
		if (wait != null)
			throw new HTTPException(429, {
				message: 'Demasiados intentos',
				cause: { retryAfterSecs: wait }
			});
		log.info(JSON.stringify({ evento: 'login fallido', ...{ ip } }));
		throw new HTTPException(401, { message: 'Credenciales inválidas' });
	}
	if (!(await verifyPassword(password, found.passHash))) {
		const b = await recordAsync('login', `id:${lookup}`);
		const wait = b ?? (await recordAsync('login', `ip:${ip}`));
		if (wait != null)
			throw new HTTPException(429, {
				message: 'Demasiados intentos',
				cause: { retryAfterSecs: wait }
			});
		log.info(JSON.stringify({ evento: 'login fallido', ...{ userId: found.id, ip } }));
		throw new HTTPException(401, { message: 'Credenciales inválidas' });
	}
	await clearAsync('login', `id:${lookup}`);
	await clearAsync('login', `ip:${ip}`);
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
	let restored = false;
	if (found.deleted) {
		const withinWindow = found.deletedAt != null && Date.now() - new Date(found.deletedAt).getTime() < 30 * 24 * 60 * 60 * 1000;
		if (found.bajaMotivo !== 'voluntaria' || !withinWindow) {
			log.info(JSON.stringify({ evento: 'login fallido', ...{ ip } }));
			throw new HTTPException(401, { message: 'Credenciales inválidas' });
		}
		await orm().transaction(async (t) => {
			await t
				.update(users)
				.set({ deleted: false, deletedAt: null, deactivationReason: null })
				.where(and(eq(users.id, found.id), eq(users.deleted, true)));
			await t.execute(sql`UPDATE "parcelas" SET "estado" = 'ocupada', "liberada_at" = NULL WHERE "ocupante_id" = ${found.id} AND "ocupante_tipo" = 'usuario' AND "estado" = 'reservada'`);
		});
		restored = true;
		log.info(JSON.stringify({ evento: 'cuenta restaurada tras baja voluntaria', ...{ userId: found.id, ip } }));
	}
	const issued = await emit({
		userId: found.id,
		kind: 'session',
		ttlSecs: remember ? SESSION_DAYS * 24 * 60 * 60 : SESSION_HOURS * 60 * 60,
		ip,
		userAgent: ua,
		persistente: remember
	});
	log.info(JSON.stringify({ evento: 'sesión abierta', ...{ userId: found.id, ip } }));
	const termsAccepted = found.terminosVersion === LEGAL_VERSION;
	return { raw: issued.raw, userId: found.id, username: found.username, accountType: found.accountType, rol: found.rol, persistente: remember, restored, termsAccepted, terminosVersion: LEGAL_VERSION, emailVerified: found.vemail != null };
}

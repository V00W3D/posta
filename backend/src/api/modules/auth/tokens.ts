// TYPE: Functional
// ROLE: Tokens de auth (emisión, búsqueda, consumo, rotación).
// RESPONSIBILITY: Ciclo de vida de tokens de sesión y códigos.
// MAIN OPERATION: emit, searchLong, searchCode, consume, rotateSession.

import { and, eq, gt, isNull, lt, sql } from 'drizzle-orm';
import { createHash, createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { HTTPException } from 'hono/http-exception';
import { orm, type Db } from '../../../db.ts';
import { env } from '../../../env.ts';
import { tokens } from '../../../schema/auth.ts';
import type { TokenKind as TokenKindBase } from '../../../contracts/index.ts';
import { nowMs, msOf, aliveRows } from '../../../time.ts';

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
/** Símbolo exportado `SINGLE_USE`. */
export const SINGLE_USE: ReadonlySet<TokenKind> = new Set([
	'email_verify',
	'phone_verify',
	'recovery',
	'email_change',
	'phone_change'
]);

// Fallos tolerados antes de bloquear un código de 6 dígitos.
/** Símbolo exportado `MAX_CODE_ATTEMPTS`. Intentos de código POR TOKEN (revoca el token; F2: no es el cupo `recovery` de limits, que frena spam por ip). */
export const MAX_CODE_ATTEMPTS = 5;

// AUTH-05: rotación tras 15 min de vida, gracia de 30 s para el token viejo
// (pestañas en paralelo), last_seen_at máx 1/min.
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
	return msOf(row.expiresAt) > nowMs();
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
export const cleanTokens = async (d?: Db): Promise<number> => {
	const rows = await (d ?? orm())
		.delete(tokens)
		.where(lt(tokens.expiresAt, sql`now()`))
		.returning({ id: tokens.id });
	return rows.length;
}

// Refresca last_seen_at como máximo una vez por minuto (sesiones).
/** Símbolo exportado `markSeen`. */
export const markSeen = async (id: string, seen: Date | null): Promise<void> => {
	if (seen && nowMs() - msOf(seen) < SEEN_MS) return;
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
	const alive = aliveRows(rows, { expiresOf: (r) => msOf(r.expiresAt), latestOf: (r) => msOf(r.createdAt!) });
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

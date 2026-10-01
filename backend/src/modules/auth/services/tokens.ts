// TYPE: Functional
// ROLE: Único lugar donde viven todos los tokens (sesión, verificación, recovery).
// RESPONSIBILITY: Emitir, buscar, consumir, revocar y limpiar tokens con hash, vencimiento e intentos.
// MAIN OPERATION: emitir/buscar/consumir/revocar/limpiar — ningún otro servicio de auth toca la tabla tokens.

import { and, eq, gt, isNull, lt, sql } from 'drizzle-orm';
import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../../config/pgsql.ts';
import { env } from '../../../config/env.ts';
import { tokens } from '../../../schema.ts';
import type { TokenKind as TokenKindBase } from 'posta-shared';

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
export function fijarReloj(fn: () => number): void {
	reloj = fn;
}
/** Vuelve al reloj real. */
export function restablecerReloj(): void {
	reloj = () => Date.now();
}
/** Ahora según el reloj inyectable (ms). */
export function ahoraMs(): number {
	return reloj();
}
export const ROTACION_SEGS = 15 * 60;
export const GRACIA_SEGS = 30;
export const VISTO_MS = 60_000;

// Error único para inexistente, vencido, usado o revocado (sin oráculo).
function invalido(): HTTPException {
	return new HTTPException(401, { message: 'Credenciales inválidas' });
}

// Compara huellas en tiempo constante, sin cortocircuito.
function ctEq(a: string, b: string): boolean {
	const x = Buffer.from(a, 'utf8');
	const y = Buffer.from(b, 'utf8');
	if (x.length !== y.length) return false;
	return timingSafeEqual(x, y);
}

// Huella SHA-256 para tokens largos (32 bytes aleatorios en base64url).
function hashLargo(crudo: string): string {
	return createHash('sha256').update(crudo, 'utf8').digest('hex');
}

// Huella HMAC-SHA256(secreto, user_id|kind|código) para códigos de 6 dígitos:
// incluye user_id y kind para que dos usuarios con el mismo código no choquen
// contra el índice único de token_hash.
function hashCodigo(userId: string, kind: TokenKind, codigo: string): string {
	return createHmac('sha256', env.TOKEN_SECRET)
		.update(`${userId}|${kind}|${codigo.trim()}`, 'utf8')
		.digest('hex');
}

export interface EmitirDto {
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

export interface TokenEmitido {
	id: string;
	/** Valor en claro: se devuelve una sola vez, jamás se guarda ni se loguea. */
	crudo: string;
	familyId: string | null;
}

// Emite un token de cualquier kind; en kinds de un solo uso invalida los vigentes
// del mismo (user, kind). Devuelve el crudo una sola vez.
export async function emitir(dto: EmitirDto): Promise<TokenEmitido> {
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
export async function buscarLargo(crudo: string): Promise<TokenFila> {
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
export async function buscarCodigo(
	userId: string,
	kind: TokenKind,
	codigo: string
): Promise<TokenFila> {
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
function vigente(row: TokenFila): boolean {
	if (row.revokedAt != null || row.usedAt != null) return false;
	return new Date(row.expiresAt).getTime() > ahoraMs();
}

// Consume un token de un solo uso (marca used_at); el segundo uso falla con 401.
export async function consumir(id: string): Promise<void> {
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
export async function consumirLargo(kind: TokenKind, crudo: string): Promise<TokenFila> {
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
export async function revocarPorId(id: string): Promise<void> {
	await orm()
		.update(tokens)
		.set({ revokedAt: sql`now()` })
		.where(and(eq(tokens.id, id), isNull(tokens.revokedAt)));
}

// Revoca una familia entera (cadena de rotación de una sesión).
export async function revocarFamilia(familyId: string): Promise<void> {
	await orm()
		.update(tokens)
		.set({ revokedAt: sql`now()` })
		.where(and(eq(tokens.familyId, familyId), isNull(tokens.revokedAt)));
}

// Revoca todos los tokens de un usuario, opcionalmente de un solo kind.
export async function revocarUsuario(userId: string, kind?: TokenKind): Promise<void> {
	const conds = [eq(tokens.userId, userId), isNull(tokens.revokedAt)];
	if (kind) conds.push(eq(tokens.kind, kind));
	await orm()
		.update(tokens)
		.set({ revokedAt: sql`now()` })
		.where(and(...conds));
}

// Limpia tokens vencidos (la llama un job); devuelve cuántos borró.
export async function limpiar(): Promise<number> {
	const filas = await orm()
		.delete(tokens)
		.where(lt(tokens.expiresAt, sql`now()`))
		.returning({ id: tokens.id });
	return filas.length;
}

// Refresca last_seen_at como máximo una vez por minuto (sesiones).
export async function marcarVisto(id: string, visto: Date | null): Promise<void> {
	if (visto && ahoraMs() - new Date(visto).getTime() < VISTO_MS) return;
	await orm().update(tokens).set({ lastSeenAt: sql`now()` }).where(eq(tokens.id, id));
}

// Busca una sesión por su crudo sin exigir vigencia: devuelve la fila aunque
// esté usada (para gracia/robo). Inexistente da el mismo 401 sin oráculo.
export async function buscarSesionCruda(crudo: string): Promise<TokenFila> {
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
export async function vigenteDeFamilia(familyId: string): Promise<TokenFila | null> {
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
export async function rotarSesion(row: TokenFila, ttlSecs: number): Promise<TokenEmitido> {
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

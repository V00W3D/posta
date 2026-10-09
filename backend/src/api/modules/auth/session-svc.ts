// TYPE: Functional
// ROLE: Sesiones de auth (lista, revoca, abre).
// RESPONSIBILITY: Sesión única por cookie y control de familias/dispositivos.
// MAIN OPERATION: openSession, listSessions, revokeAllExcept.

import { and, eq, isNull, ne, or, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { log } from '../../../api/telemetry.ts';
import { orm } from '../../../db.ts';
import { roles, tokens, users } from '../../../schema/auth.ts';
import { recordAsync, clearAsync } from '../../middleware/limits.ts';
import { LEGAL_VERSION } from '../../../api/modules/legales/index.ts';
import { emit, revokeFamily } from './tokens.ts';
import { nowMs, msOf, aliveRows } from '../../../time.ts';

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
	const alive = aliveRows(rows, { expiresOf: (r) => msOf(r.expiresAt), latestOf: (r) => msOf(r.lastSeenAt!), extra: (r) => Boolean(r.familyId) });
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
// (deleted=false) y avisa con restaurada=true.
// Baja de admin o plazo vencido: 401 genérico, sin restaurar ni revelar nada.
// NOTA: pasado el plazo la purga la haría el job de INFRA-02 (inexistente:
// solo comentario, acá no se borra nada).
// MOD-02: suspendido con clave correcta recibe 403 {code:'suspendida',hasta}
// con el motivo; con clave incorrecta ya salió 401 arriba (sin oráculo).
// 2FA-01: credenciales verificadas sin abrir sesión (el login con TOTP
// activo emite el desafío primero y la sesión recién al confirmar el código).
/** Símbolo exportado `VerifiedAccount`. */
export type VerifiedAccount = {
	id: string;
	username: string;
	accountType: string;
	rol: string;
	vemail: string | null;
	terminosVersion: string | null;
	totpSecreto: string | null;
	totpActivo: boolean;
};

/**
 * Verifica identidad + clave con timing y cupos del login (restaura baja vigente).
 * @throws HTTPException 401/429/403 con las mismas respuestas del login.
 */
export const checkCredentials = async (
	identifier: string,
	password: string,
	ip: string
): Promise<{ found: VerifiedAccount; restored: boolean }> => {
	const lookup = identifier.includes('@') ? identifier.trim().toLowerCase() : identifier.trim();
	const rows = await orm()
		.select({ id: users.id, passHash: users.passHash, username: users.username, accountType: users.accountType, rol: roles.name, vemail: users.vemail, deleted: users.deleted, deletedAt: users.deletedAt, bajaMotivo: users.deactivationReason, terminosVersion: users.termsVersion, suspendidoHasta: users.suspendedUntil, suspensionMotivo: users.suspensionReason, totpSecreto: users.totpSecreto, totpActivo: users.totpActivo })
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
				message: 'Cupo agotado',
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
				message: 'Cupo agotado',
				cause: { retryAfterSecs: wait }
			});
		log.info(JSON.stringify({ evento: 'login fallido', ...{ userId: found.id, ip } }));
		throw new HTTPException(401, { message: 'Credenciales inválidas' });
	}
	await clearAsync('login', `id:${lookup}`);
	await clearAsync('login', `ip:${ip}`);
	if (found.suspendidoHasta) {
		const hasta = msOf(found.suspendidoHasta);
		if (!Number.isNaN(hasta) && hasta > nowMs()) {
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
		const withinWindow = found.deletedAt != null && nowMs() - msOf(found.deletedAt) < 30 * 24 * 60 * 60 * 1000;
		if (found.bajaMotivo !== 'voluntaria' || !withinWindow) {
			log.info(JSON.stringify({ evento: 'login fallido', ...{ ip } }));
			throw new HTTPException(401, { message: 'Credenciales inválidas' });
		}
		await orm().transaction(async (t) => {
			await t
				.update(users)
				.set({ deleted: false, deletedAt: null, deactivationReason: null })
				.where(and(eq(users.id, found.id), eq(users.deleted, true)));
		});
		restored = true;
		log.info(JSON.stringify({ evento: 'cuenta restaurada tras baja voluntaria', ...{ userId: found.id, ip } }));
	}
	return {
		found: {
			id: found.id,
			username: found.username,
			accountType: found.accountType,
			rol: found.rol,
			vemail: found.vemail,
			terminosVersion: found.terminosVersion,
			totpSecreto: found.totpSecreto,
			totpActivo: found.totpActivo
		},
		restored
	};
};

// Abre sesión única; con recordarme dura 30 días y la cookie es persistente,
// sin él dura 24 horas y la cookie muere al cerrar el navegador.
// AUTH-12 / MOD-02: ver checkCredentials (misma verificación y restauración).
/** Símbolo exportado `openSession`. */
export const openSession = async (
	identifier: string,
	password: string,
	userAgent: string,
	ip: string,
	remember = false
): Promise<{ raw: string; userId: string; username: string; accountType: string; rol: string; persistente: boolean; restored: boolean; termsAccepted: boolean; terminosVersion: string; emailVerified: boolean }> => {
	const { found, restored } = await checkCredentials(identifier, password, ip);
	const ua = (userAgent ?? '').trim() || 'unknown';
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

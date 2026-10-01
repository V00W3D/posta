// TYPE: Functional
// ROLE: Sesiones activas del usuario agrupadas por familia (AUTH-10).
// RESPONSIBILITY: Listar familias session vigentes y revocar una o todas menos la actual.
// MAIN OPERATION: listarSesiones/familiaDe/revocarFamiliaAjena/revocarTodasMenos — tokens session vigentes por family_id.

import { and, eq, isNull, ne } from 'drizzle-orm';
import { sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../../config/pgsql.ts';
import { tokens } from '../../../schema.ts';
import { ahoraMs, revocarFamilia } from './tokens.ts';

export interface SesionActiva {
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
function parsearAgente(ua: string | null): { navegador: string; sistema: string } {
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
export function aproximarIp(ip: string | null): string | null {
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
export async function listarSesiones(userId: string, familiaActual: string | null): Promise<SesionActiva[]> {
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
export async function familiaDe(familyId: string): Promise<string | null> {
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
export async function revocarFamiliaAjena(familyId: string, userId: string): Promise<void> {
	const dueño = await familiaDe(familyId);
	if (!dueño || dueño !== userId)
		throw new HTTPException(404, { message: 'No encontrado' });
	await revocarFamilia(familyId);
}

// Revoca todas las familias del usuario menos la actual; devuelve cuántas cerró.
export async function revocarTodasMenos(userId: string, familiaActual: string | null): Promise<number> {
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

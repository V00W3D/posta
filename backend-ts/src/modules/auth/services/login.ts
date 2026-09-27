// TYPE: Functional
// ROLE: Apertura de sesión espejo de services/login.rs (access 15 min + refresh 30d).
// RESPONSIBILITY: Verificar clave y emitir el par de tokens, sin nada de HTTP.
// MAIN OPERATION: abrirSesion — devuelve access, refresh crudo y datos; falla si (401 clave/usuario).

import { and, eq, or } from 'drizzle-orm';
import { sql } from 'drizzle-orm';
import { createHash, randomUUID } from 'node:crypto';
import { orm } from '../../../config/pgsql.ts';
import { devices, deviceTypes, refreshTokens, sessions, users } from '../../../schema.ts';
import { HTTPException } from 'hono/http-exception';
import { anotar, limpiar } from './limites.ts';
import { ACCESS_MINUTOS, REFRESH_DIAS } from './sesion.ts';

// Hash dummy precomputado (Argon2id válido) para logins de cuentas
// inexistentes: iguala el timing sin tocar la DB.
const DUMMY_HASH =
	'$argon2id$v=19$m=19456,t=2,p=1$cG9zdGEtZHVtbXktc2FsdA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

// Verifica clave contra hash; cualquier fallo responde false.
async function verifyPassword(plain: string, hash: string): Promise<boolean> {
	try {
		return await Bun.password.verify(plain, hash);
	} catch {
		return false;
	}
}

// Verifica contra el dummy cuando la cuenta no existe (anti-enumeración).
async function verifyDummy(plain: string): Promise<boolean> {
	return verifyPassword(plain, DUMMY_HASH);
}

// Huella SHA-256 para guardar tokens sin guardar el crudo.
function hashToken(token: string): string {
	return createHash('sha256').update(token, 'utf8').digest('hex');
}

// Token opaco (UUID crudo) + su huella para persistir.
function generateToken(): { token: string; tokenHash: string } {
	const token = randomUUID().replaceAll('-', '') + randomUUID().replaceAll('-', '');
	return { token, tokenHash: hashToken(token) };
}

// Abre sesión access 15 min + refresh 30d; devuelve access, refresh crudo y datos del usuario.
export async function abrirSesion(
	identity: string,
	password: string,
	userAgent: string,
	ip: string
): Promise<{ token: string; refreshRaw: string; userId: string; username: string }> {
	const lookup = identity.includes('@') ? identity.trim().toLowerCase() : identity.trim();
	const ua = (userAgent ?? '').trim() || 'unknown';
	const filas = await orm()
		.select({ id: users.id, passHash: users.passHash, username: users.username })
		.from(users)
		.where(
			and(or(eq(users.username, lookup), eq(users.email, lookup)), eq(users.deleted, false))
		)
		.limit(1);
	const found = filas[0];
	if (!found) {
		await verifyDummy(password);
		const espera = anotar('login:id', lookup) ?? anotar('login:ip', ip);
		if (espera != null)
			throw new HTTPException(429, {
				message: 'Demasiados intentos',
				cause: { retryAfterSecs: espera }
			});
		console.info(JSON.stringify({ evento: 'login fallido', ...{ ip } }));
		throw new HTTPException(401, { message: 'Credenciales inválidas' });
	}
	if (!(await verifyPassword(password, found.passHash))) {
		const espera = anotar('login:id', lookup) ?? anotar('login:ip', ip);
		if (espera != null)
			throw new HTTPException(429, {
				message: 'Demasiados intentos',
				cause: { retryAfterSecs: espera }
			});
		console.info(JSON.stringify({ evento: 'login fallido', ...{ userId: found.id, ip } }));
		throw new HTTPException(401, { message: 'Credenciales inválidas' });
	}
	limpiar('login:id', lookup);
	limpiar('login:ip', ip);
	const { token, tokenHash } = generateToken();
	const { token: refreshRaw, tokenHash: refreshHash } = generateToken();
	await orm().transaction(async (t) => {
		const fp = hashToken(`web-${found.id}-${ua}`);
		const devFilas = await t
			.select({ id: devices.id })
			.from(devices)
			.where(eq(devices.fingerprintHash, fp))
			.limit(1);
		let devId: string;
		if (devFilas[0]) {
			devId = devFilas[0].id;
			await t
				.update(devices)
				.set({ lastSeenAt: sql`now()`, lastUserAgent: ua })
				.where(eq(devices.id, devId));
		} else {
			const tipo = await t
				.select({ id: deviceTypes.id })
				.from(deviceTypes)
				.where(eq(deviceTypes.name, 'web'))
				.limit(1);
			if (!tipo[0]) throw new HTTPException(500, { message: 'Error interno del servidor' });
			const ins = await t
				.insert(devices)
				.values({ deviceTypeId: tipo[0].id, fingerprintHash: fp, lastUserAgent: ua })
				.returning({ id: devices.id });
			devId = ins[0]!.id;
		}
		await t.insert(sessions).values({
			userId: found.id,
			deviceId: devId,
			tokenHash,
			expiresAt: sql`NOW() + (${ACCESS_MINUTOS} * INTERVAL '1 minute')`
		} as never);
		const fam = crypto.randomUUID();
		await t.insert(refreshTokens).values({
			userId: found.id,
			tokenHash: refreshHash,
			familia: fam,
			expiraAt: sql`NOW() + (${REFRESH_DIAS} * INTERVAL '1 day')`
		} as never);
	});
	console.info(JSON.stringify({ evento: 'sesión abierta', ...{ userId: found.id, ip } }));
	return { token, refreshRaw, userId: found.id, username: found.username };
}

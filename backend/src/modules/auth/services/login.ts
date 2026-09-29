// TYPE: Functional
// ROLE: Apertura de sesión única (un token opaco en cookie HttpOnly).
// RESPONSIBILITY: Verificar clave y emitir el token session vía tokens.*, sin nada de HTTP.
// MAIN OPERATION: abrirSesion — devuelve el crudo una sola vez y los datos; falla si (401 clave/usuario).

import { and, eq, or } from 'drizzle-orm';
import { orm } from '../../../config/pgsql.ts';
import { users } from '../../../schema.ts';
import { HTTPException } from 'hono/http-exception';
import { anotar, limpiar } from './limites.ts';
import { emitir } from './tokens.ts';
import { SESSION_DIAS, SESSION_HORAS } from './sesion.ts';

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

// Abre sesión única; con recordarme dura 30 días y la cookie es persistente,
// sin él dura 24 horas y la cookie muere al cerrar el navegador.
export async function abrirSesion(
	identity: string,
	password: string,
	userAgent: string,
	ip: string,
	recordarme = false
): Promise<{ crudo: string; userId: string; username: string; persistente: boolean }> {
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
		const espera = anotar('login', `id:${lookup}`) ?? anotar('login', `ip:${ip}`);
		if (espera != null)
			throw new HTTPException(429, {
				message: 'Demasiados intentos',
				cause: { retryAfterSecs: espera }
			});
		console.info(JSON.stringify({ evento: 'login fallido', ...{ ip } }));
		throw new HTTPException(401, { message: 'Credenciales inválidas' });
	}
	if (!(await verifyPassword(password, found.passHash))) {
		const espera = anotar('login', `id:${lookup}`) ?? anotar('login', `ip:${ip}`);
		if (espera != null)
			throw new HTTPException(429, {
				message: 'Demasiados intentos',
				cause: { retryAfterSecs: espera }
			});
		console.info(JSON.stringify({ evento: 'login fallido', ...{ userId: found.id, ip } }));
		throw new HTTPException(401, { message: 'Credenciales inválidas' });
	}
	limpiar('login', `id:${lookup}`);
	limpiar('login', `ip:${ip}`);
	const emitido = await emitir({
		userId: found.id,
		kind: 'session',
		ttlSecs: recordarme ? SESSION_DIAS * 24 * 60 * 60 : SESSION_HORAS * 60 * 60,
		ip,
		userAgent: ua,
		persistente: recordarme
	});
	console.info(JSON.stringify({ evento: 'sesión abierta', ...{ userId: found.id, ip } }));
	return { crudo: emitido.crudo, userId: found.id, username: found.username, persistente: recordarme };
}

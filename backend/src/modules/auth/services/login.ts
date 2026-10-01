// TYPE: Functional
// ROLE: Apertura de sesión única (un token opaco en cookie HttpOnly).
// RESPONSIBILITY: Verificar clave, suspensión y bajas voluntarias, y emitir el token session vía tokens.*, sin nada de HTTP.
// MAIN OPERATION: abrirSesion — devuelve el crudo una sola vez y los datos; falla si (401 clave/usuario/baja, 403 suspendida con clave correcta).

import { log } from '../../../config/logger.ts';
import { and, eq, or, sql } from 'drizzle-orm';
import { orm } from '../../../config/pgsql.ts';
import { roles, users } from '../../../schema.ts';
import { HTTPException } from 'hono/http-exception';
import { anotarAsync, limpiarAsync } from './limites.ts';
import { emitir } from './tokens.ts';
import { SESSION_DIAS, SESSION_HORAS } from './sesion.ts';
import { LEGALES_VERSION } from '../../legales/contenido.ts';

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
// AUTH-12: si la cuenta tiene baja voluntaria vigente (<30d), la restaura
// (deleted=false, parcela reservada→ocupada) y avisa con restaurada=true.
// Baja de admin o plazo vencido: 401 genérico, sin restaurar ni revelar nada.
// NOTA: pasado el plazo la purga la haría el job de INFRA-02 (inexistente:
// solo comentario, acá no se borra nada).
// MOD-02: suspendido con clave correcta recibe 403 {code:'suspendida',hasta}
// con el motivo; con clave incorrecta ya salió 401 arriba (sin oráculo).
// Suspendida y vencida (plazo pasado) entra igual que una cuenta normal.
export async function abrirSesion(
	identifier: string,
	password: string,
	userAgent: string,
	ip: string,
	recordarme = false
): Promise<{ crudo: string; userId: string; username: string; tipoCuenta: string; rol: string; persistente: boolean; restaurada: boolean; terminosAceptados: boolean; terminosVersion: string; emailVerificado: boolean }> {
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

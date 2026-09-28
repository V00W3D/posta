// TYPE: Functional
// ROLE: Alta de cuentas (sin sesión, devuelve user_id).
// RESPONSIBILITY: Crear usuario, sexos y nombres en una transacción, sin nada de HTTP.
// MAIN OPERATION: registrar — crea la cuenta; falla si (duplicado, rol/sexo inválido).

import { eq } from 'drizzle-orm';
import { sql } from 'drizzle-orm';
import { orm } from '../../../config/pgsql.ts';
import { roles, sexes, userNames, users } from '../../../schema.ts';
import { HTTPException } from 'hono/http-exception';
import { normalizarRegister, type RegisterInput } from '../contracts/register.ts';

// Crea la cuenta (sin sesión); devuelve el user_id.
export async function registrar(input: RegisterInput): Promise<string> {
	const norm = normalizarRegister(input);
	if (norm.last_names.length === 0)
		throw new HTTPException(400, {
			message: 'Datos inválidos: ' + 'last_names: de 1 a 10 apellidos'
		});
	const passHash = await Bun.password.hash(norm.password, { algorithm: 'argon2id' });
	const userId = await orm().transaction(async (t) => {
		const rolFilas = await t
			.select({ id: roles.id })
			.from(roles)
			.where(eq(roles.name, 'user'))
			.limit(1);
		const rol = rolFilas[0];
		if (!rol?.id) throw new HTTPException(500, { message: 'Error interno del servidor' });
		let sexId: string | null = null;
		const sexName = norm.sex ?? 'otro';
		const sFilas = await t
			.select({ id: sexes.id })
			.from(sexes)
			.where(eq(sexes.name, sexName))
			.limit(1);
		if (!sFilas[0]) {
			const ins = await t
				.insert(sexes)
				.values({ name: sexName })
				.onConflictDoUpdate({ target: sexes.name, set: { name: sql`EXCLUDED.name` } })
				.returning({ id: sexes.id });
			sexId = ins[0]?.id ?? null;
		} else sexId = sFilas[0].id;
		const ins = await t
			.insert(users)
			.values({
				username: norm.username,
				passHash,
				email: norm.email,
				roleId: rol.id,
				phone: norm.phone ?? null,
				tipoCuenta: norm.tipo_cuenta ?? 'persona',
				sexId
			})
			.returning({ id: users.id });
		const u = ins[0];
		if (!u) throw new HTTPException(500, { message: 'Error interno del servidor' });
		const nombres: Array<[string, string, number]> = [
			['first', norm.first_name, 1],
			...(norm.middle_names ?? []).map((n, i): [string, string, number] => [
				'additional',
				n,
				i + 1
			]),
			...norm.last_names.map((n, i): [string, string, number] => ['last', n, i + 1])
		];
		for (const [k, n, p] of nombres) {
			await t.insert(userNames).values({ userId: u.id, kind: k, name: n, position: p });
		}
		return u.id as string;
	});
	console.info(JSON.stringify({ evento: 'usuario registrado', ...{ userId } }));
	return userId;
}

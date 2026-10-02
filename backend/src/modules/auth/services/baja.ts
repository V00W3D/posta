// TYPE: Functional
// ROLE: Baja voluntaria de la cuenta propia (DELETE /me, AUTH-12).
// RESPONSIBILITY: Verificar la clave y dar de baja con motivo voluntaria, parcela reservada 30d y sesiones revocadas.
// MAIN OPERATION: darDeBajaPropia — marca deleted+baja_motivo voluntaria, reserva la parcela y revoca todo.

import { and, eq, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../../config/pgsql.ts';
import { users } from '../../../schema.ts';
import { liberarParcela } from '../../world/parcelas.ts';
import { revocarUsuario } from './tokens.ts';

// Da de baja la cuenta propia: verifica la clave con Argon2, marca
// deleted+baja_motivo='voluntaria', deja la parcela 'reservada' 30 días
// (liberarParcela) sin mover a nadie, y revoca todas las sesiones.
// Falla si: clave incorrecta (400 con campo password), cuenta ya dada de baja (404).
// NOTA MAPA-02: pasado el plazo la purga la hace purgarCuentas (api/jobs/tasks.ts,
// INFRA-05, cada 24h): borra el usuario y su fila de parcela. Acá no se borra
// nada, la fila queda para auditoría.
export async function darDeBajaPropia(userId: string, password: string): Promise<void> {
	const filas = await orm()
		.select({ passHash: users.passHash })
		.from(users)
		.where(and(eq(users.id, userId), eq(users.deleted, false)))
		.limit(1);
	const u = filas[0];
	const ok = u ? await Bun.password.verify(password, u.passHash) : false;
	if (!ok) throw new HTTPException(400, { message: 'la clave no coincide', cause: { field: 'password' } });
	await orm().transaction(async (t) => {
		const devueltas = await t
			.update(users)
			.set({ deleted: true, deletedAt: sql`now()`, bajaMotivo: 'voluntaria' })
			.where(and(eq(users.id, userId), eq(users.deleted, false)))
			.returning({ id: users.id });
		if (devueltas.length === 0) throw new HTTPException(404, { message: 'No encontrado' });
		await liberarParcela(t, userId);
	});
	await revocarUsuario(userId, 'session');
}

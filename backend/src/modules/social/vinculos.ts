// TYPE: Functional
// ROLE: Vínculos seguir/cercano entre usuarios (tabla única vinculos).
// RESPONSIBILITY: Vincular/desvincular idempotentes y estado del vínculo.
// MAIN OPERATION: vincular inserta sigue/cercano; desvincular borra; estadoDe resume sigue/pendiente/ninguno+cercano.

import { and, eq, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../config/pgsql.ts';
import { users, vinculos } from '../../schema.ts';

// Propósito: seguir y marcar cercano con las mismas reglas; cercano exige
// seguir previo y no notifica. Si falla, el vínculo no existe.
// PRIV-02 NO existe: todas las cuentas son públicas → sigue siempre aceptado.
// TODO(PRIV-02): cuenta privada → estado pendiente + aceptar/rechazar.
// SOC-02 NO existe: sin chequeo de bloqueo (comentario, no rama).
// SOC-06 NO existe: sin notificaciones (comentario, no inserto).

async function destinoPorUsername(username: string): Promise<{ id: string; deleted: boolean }> {
	const filas = await orm()
		.select({ id: users.id, deleted: users.deleted })
		.from(users)
		.where(sql`lower(${users.username}) = lower(${username})`)
		.limit(1);
	const row = filas[0];
	// Baja oculta vínculos: cuenta borrada o inexistente se ve igual (404).
	if (!row || row.deleted) throw new HTTPException(404, { message: 'No encontrado' });
	return { id: row.id, deleted: row.deleted };
}

export async function vincular(origenId: string, username: string, tipo: 'sigue' | 'cercano'): Promise<{ estado: string; cercano: boolean }> {
	const dest = await destinoPorUsername(username);
	if (dest.id === origenId) throw new HTTPException(400, { message: 'Datos inválidos: no podés seguirte a vos mismo' });
	if (tipo === 'cercano') {
		const previo = await orm()
			.select({ id: vinculos.id })
			.from(vinculos)
			.where(and(eq(vinculos.origenId, origenId), eq(vinculos.destinoId, dest.id), eq(vinculos.tipo, 'sigue')))
			.limit(1);
		if (!previo[0]) throw new HTTPException(400, { message: 'Datos inválidos: seguí a la cuenta antes de marcarla como cercana' });
		await orm().insert(vinculos).values({ origenId, destinoId: dest.id, tipo, estado: 'aceptado' }).onConflictDoNothing();
		return { estado: 'sigue', cercano: true };
	}
	await orm().insert(vinculos).values({ origenId, destinoId: dest.id, tipo: 'sigue', estado: 'aceptado' }).onConflictDoNothing();
	return { estado: 'sigue', cercano: await esCercano(origenId, dest.id) };
}

export async function desvincular(origenId: string, username: string, tipo: 'sigue' | 'cercano'): Promise<void> {
	const filas = await orm()
		.select({ id: users.id })
		.from(users)
		.where(sql`lower(${users.username}) = lower(${username})`)
		.limit(1);
	if (!filas[0]) throw new HTTPException(404, { message: 'No encontrado' });
	if (tipo === 'sigue') {
		await orm().delete(vinculos).where(and(eq(vinculos.origenId, origenId), eq(vinculos.destinoId, filas[0].id), eq(vinculos.tipo, 'sigue')));
		// Al dejar de seguir se cae el cercano (lista de confianza solo sobre seguidos).
		await orm().delete(vinculos).where(and(eq(vinculos.origenId, origenId), eq(vinculos.destinoId, filas[0].id), eq(vinculos.tipo, 'cercano')));
		return;
	}
	await orm().delete(vinculos).where(and(eq(vinculos.origenId, origenId), eq(vinculos.destinoId, filas[0].id), eq(vinculos.tipo, 'cercano')));
}

async function esCercano(origenId: string, destinoId: string): Promise<boolean> {
	const filas = await orm()
		.select({ id: vinculos.id })
		.from(vinculos)
		.where(and(eq(vinculos.origenId, origenId), eq(vinculos.destinoId, destinoId), eq(vinculos.tipo, 'cercano')))
		.limit(1);
	return Boolean(filas[0]);
}

// Estado visible: sigue|pendiente|ninguno + flag cercano. Sin sesión o con
// cuenta borrada → ninguno (baja oculta vínculos, sin borrar hasta la purga).
export async function estadoDe(origenId: string | null, username: string): Promise<{ estado: string; cercano: boolean }> {
	const filas = await orm()
		.select({ id: users.id, deleted: users.deleted })
		.from(users)
		.where(sql`lower(${users.username}) = lower(${username})`)
		.limit(1);
	const row = filas[0];
	if (!row || row.deleted) throw new HTTPException(404, { message: 'No encontrado' });
	if (!origenId) return { estado: 'ninguno', cercano: false };
	const v = await orm()
		.select({ tipo: vinculos.tipo, estado: vinculos.estado })
		.from(vinculos)
		.where(and(eq(vinculos.origenId, origenId), eq(vinculos.destinoId, row.id)));
	let estado = 'ninguno';
	let cercano = false;
	for (const r of v) {
		if (r.tipo === 'sigue') estado = r.estado === 'pendiente' ? 'pendiente' : 'sigue';
		if (r.tipo === 'cercano') cercano = true;
	}
	return { estado, cercano };
}

// Política seguir: quién puede seguir a quién (hoy todos, salvo uno mismo y borrados).
export function puedeSeguir(origenId: string, destinoId: string): boolean {
	return origenId !== destinoId && Boolean(destinoId);
}

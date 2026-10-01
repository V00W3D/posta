// TYPE: Functional
// ROLE: Tests de MAPA-02: reserva 30d, liberación y restauración de parcela.
// RESPONSIBILITY: Verificar que la celda se libera a los 30 días y no antes, y que restaurar conserva la celda.
// MAIN OPERATION: bun test contra TEST_PG_DB=posta_test; sin DB se saltean.

import { describe, test, expect } from 'bun:test';
import { and, eq, sql } from 'drizzle-orm';
import { HAS_DB, registrar, sufijo } from './helpers.ts';
import { orm } from '../src/config/pgsql.ts';
import { parcelas, users } from '../src/schema.ts';
import { purgarCuentas } from '../src/modules/jobs/tareas.ts';
import { restaurar } from '../src/modules/admin/services/admin.ts';
import { asignarParcela } from '../src/modules/world/parcelas.ts';

const saltar = !HAS_DB;
if (saltar) console.warn('sin TEST_PG_DB: se saltean tests MAPA-02');

describe('MAPA-02 reserva y liberación', () => {
	test('CA-MAPA-02-01: la celda se libera a los 30 días y no antes', async () => {
		if (saltar) return;
		const a = await registrar(`mapa02_${sufijo()}`);
		const parcA = (await orm().select().from(parcelas).where(and(eq(parcelas.ocupanteId, a.user_id), eq(parcelas.ocupanteTipo, 'usuario'))))[0]!;
		expect(parcA.estado).toBe('ocupada');
		// Baja voluntaria reciente: parcela queda reservada y la purga no la toca.
		await orm().execute(sql`UPDATE users SET deleted = true, deleted_at = now() - interval '1 day', baja_motivo = 'voluntaria' WHERE id = ${a.user_id}::uuid`);
		await orm().update(parcelas).set({ estado: 'reservada', liberadaAt: sql`now()` }).where(and(eq(parcelas.ocupanteId, a.user_id), eq(parcelas.ocupanteTipo, 'usuario')));
		expect(await purgarCuentas()).toBe(0);
		expect((await orm().select().from(users).where(eq(users.id, a.user_id))).length).toBe(1);
		expect((await orm().select().from(parcelas).where(and(eq(parcelas.ocupanteId, a.user_id), eq(parcelas.ocupanteTipo, 'usuario'))))[0]?.estado).toBe('reservada');
		// Vencida (+31d): la purga borra usuario y fila; la celda queda reutilizable.
		await orm().execute(sql`UPDATE users SET deleted_at = now() - interval '31 days' WHERE id = ${a.user_id}::uuid`);
		expect(await purgarCuentas()).toBeGreaterThanOrEqual(1);
		expect((await orm().select().from(users).where(eq(users.id, a.user_id))).length).toBe(0);
		expect((await orm().select().from(parcelas).where(and(eq(parcelas.ocupanteId, a.user_id), eq(parcelas.ocupanteTipo, 'usuario')))).length).toBe(0);
		// La coordenada liberada queda sin fila (disponible para la espiral).
		expect((await orm().select().from(parcelas).where(and(eq(parcelas.x, parcA.x), eq(parcelas.y, parcA.y)))).length).toBe(0);
		// Un alta nueva reutiliza celdas liberadas: el re-alta de b recupera su propia celda.
		const b = await registrar(`mapa02_${sufijo()}`);
		const parcB = (await orm().select().from(parcelas).where(and(eq(parcelas.ocupanteId, b.user_id), eq(parcelas.ocupanteTipo, 'usuario'))))[0]!;
		await orm().delete(parcelas).where(and(eq(parcelas.ocupanteId, b.user_id), eq(parcelas.ocupanteTipo, 'usuario')));
		const celda = await orm().transaction((t) => asignarParcela(t, b.user_id));
		expect(celda).toEqual({ x: parcB.x, y: parcB.y });
	});

	test('CA-MAPA-02-02: restaurar dentro del plazo conserva la celda', async () => {
		if (saltar) return;
		const u = await registrar(`mapa02_${sufijo()}`);
		const antes = (await orm().select().from(parcelas).where(and(eq(parcelas.ocupanteId, u.user_id), eq(parcelas.ocupanteTipo, 'usuario'))))[0]!;
		await orm().execute(sql`UPDATE users SET deleted = true, deleted_at = now() - interval '1 day', baja_motivo = 'voluntaria' WHERE id = ${u.user_id}::uuid`);
		await orm().update(parcelas).set({ estado: 'reservada', liberadaAt: sql`now()` }).where(and(eq(parcelas.ocupanteId, u.user_id), eq(parcelas.ocupanteTipo, 'usuario')));
		await restaurar(u.user_id);
		const despues = (await orm().select().from(parcelas).where(and(eq(parcelas.ocupanteId, u.user_id), eq(parcelas.ocupanteTipo, 'usuario'))))[0]!;
		expect(despues.estado).toBe('ocupada');
		expect({ x: despues.x, y: despues.y }).toEqual({ x: antes.x, y: antes.y });
		// Restaurada: la purga no la toca aunque deleted_at sea viejo (deleted=false).
		expect(await purgarCuentas()).toBe(0);
		expect((await orm().select().from(users).where(eq(users.id, u.user_id))).length).toBe(1);
	});
});

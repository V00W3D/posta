// TYPE: Functional
// ROLE: Parcelas persistentes de la ciudad (dueño estable de cada caja).
// RESPONSIBILITY: Asignar celda única con contador atómico y liberar sin mover a nadie.
// MAIN OPERATION: asignarParcela toma el próximo slot del contador; liberarParcela la suelta.

import { and, eq, sql } from 'drizzle-orm';
import { parcelas } from '../../schema.ts';import type { Db } from '../../config/pgsql.ts';

// Propósito: celda única por ocupante sin locks manuales. El UPDATE del contador
// (una sola fila) serializa altas concurrentes con el lock de fila de Postgres:
// dos altas simultáneas reciben slots distintos. La grilla crece en la fila
// y=0 sin ancho fijo ni tope; las celdas liberadas NO se reutilizan (política
// de reutilización PENDIENTE, tasks MAPA-01). Grupos no existen (GRUP-01):
// solo ocupante_tipo 'usuario' (comentario, sin rama de grupo).
export async function asignarParcela(
	t: Omit<Db, 'transaction'> | Db,
	ocupanteId: string,
	ocupanteTipo = 'usuario'
): Promise<{ x: number; y: number }> {
	const filas = await t.execute(sql`UPDATE ciudad_seq SET proximo = proximo + 1 WHERE id = 1 RETURNING proximo - 1 AS slot`);
	const slot = Number((filas as unknown as Array<{ slot: string }>)[0]?.slot ?? NaN);
	if (!Number.isInteger(slot) || slot < 0) throw new Error('contador de ciudad sin inicializar');
	const celda = { x: slot, y: 0 };
	await t.insert(parcelas).values({ x: celda.x, y: celda.y, ocupanteTipo, ocupanteId, estado: 'ocupada' });
	return celda;
}

// Propósito: liberar la parcela del ocupante sin mover a nadie más.
// AUTH-12 no existe (sin motivo de baja): se deja 'reservada' con comentario,
// nunca se borra la fila ni se reordena (comentario, no rama por motivo).
// GRUP-01: la baja de grupo libera con ocupante_tipo='grupo' (mismo helper).
export async function liberarParcela(
	t: Omit<Db, 'transaction'> | Db,
	ocupanteId: string,
	ocupanteTipo = 'usuario'
): Promise<void> {
	await t
		.update(parcelas)
		.set({ estado: 'reservada', liberadaAt: sql`now()` })
		.where(and(eq(parcelas.ocupanteId, ocupanteId), eq(parcelas.ocupanteTipo, ocupanteTipo), eq(parcelas.estado, 'ocupada')));
}

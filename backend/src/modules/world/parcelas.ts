// TYPE: Functional
// ROLE: Parcelas persistentes de la ciudad (dueño estable de cada caja).
// RESPONSIBILITY: Asignar primera celda libre en espiral desde el origen y liberar sin mover a nadie.
// MAIN OPERATION: asignarParcela toma la primera celda libre en espiral; liberarParcela la reserva.

import { and, eq, sql } from 'drizzle-orm';
import { parcelas } from '../../schema.ts';import type { Db } from '../../config/pgsql.ts';

// Propósito: primera celda libre en espiral cuadrada desde (0,0), con bloqueo
// de transacción. El pg_advisory_xact_lock serializa altas concurrentes dentro
// de la transacción de alta (register/grupos); el UNIQUE (x,y) es la red de
// seguridad ante carreras. Las celdas liberadas (estado != 'ocupada') se
// reutilizan por ser las primeras libres de la espiral. Nunca se mueve a nadie.
function* espiral(): Generator<{ x: number; y: number }> {
	let x = 0;
	let y = 0;
	yield { x, y };
	let paso = 1;
	while (true) {
		for (let i = 0; i < paso; i++) { x += 1; yield { x, y }; }
		for (let i = 0; i < paso; i++) { y += 1; yield { x, y }; }
		paso += 1;
		for (let i = 0; i < paso; i++) { x -= 1; yield { x, y }; }
		for (let i = 0; i < paso; i++) { y -= 1; yield { x, y }; }
		paso += 1;
	}
}

export async function asignarParcela(
	t: Omit<Db, 'transaction'> | Db,
	ocupanteId: string,
	ocupanteTipo = 'usuario'
): Promise<{ x: number; y: number }> {
	// Bloqueo a nivel de transacción: serializa la búsqueda primera-libre.
	await t.execute(sql`SELECT pg_advisory_xact_lock(721071)`);
	for (let intento = 0; intento < 20; intento++) {
		// Todas las filas (ocupadas y reservadas): una reservada sigue
		// ocupando su (x,y) hasta que MAPA-02 la libere; reutilizarla
		// sería robar la gracia de 30 días. Solo una celda sin fila es libre.
		const ocupadas = await t.select({ x: parcelas.x, y: parcelas.y }).from(parcelas);
		const vistas = new Set(ocupadas.map((c) => `${c.x},${c.y}`));
		let celda = { x: 0, y: 0 };
		for (const c of espiral()) {
			if (!vistas.has(`${c.x},${c.y}`)) { celda = c; break; }
		}
		try {
			await t.insert(parcelas).values({ x: celda.x, y: celda.y, ocupanteTipo, ocupanteId, estado: 'ocupada' });
			return celda;
		} catch (e) {
			// Carrera residual (snapshot concurrente): reintentar con el mapa fresco.
			const msg = String(e);
			if (/uq_parcelas_xy|duplicate|unique/i.test(msg) && intento < 19) continue;
			throw e;
		}
	}
	throw new Error('sin celda libre tras reintentos');
}

// Propósito: liberar la parcela del ocupante sin mover a nadie más.
// La fila pasa a 'reservada' (MAPA-02 decide la reutilización); nunca se borra
// ni se reordena. DECISIÓN MAPA-02: no hay columna reservada_hasta; el plazo
// de 30d se mide con users.deleted_at (ver purgarCuentas); liberada_at solo
// registra el momento de la reserva.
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

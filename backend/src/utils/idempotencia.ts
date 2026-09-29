// TYPE: Functional
// ROLE: Idempotencia genérica por Idempotency-Key (reintento seguro sin duplicar efectos).
// RESPONSIBILITY: Normalizar la key, reusar la respuesta guardada y envolver cualquier producción.
// MAIN OPERATION: idempotente(c, userId, producir) — sin key ejecuta directo; con key reusa el cuerpo+status.

import type { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { contadores, memIdemBuscar, memIdemGuardar, memReset } from './contadores.ts';

// Registro en el almacén Contadores con TTL de 24 h (memoria por defecto,
// PG compartida con CONTADORES=pg: una key guardada por una instancia se
// reconoce en la otra). Si el almacén cae, la idempotencia se salta y se
// ejecuta directo (fail-open: no es auth).
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Normaliza la Idempotency-Key: ausente = null; inválida (no uuid v4) = 400. */
export function claveIdempotente(raw: string | null | undefined): string | null {
	if (raw == null) return null;
	const v = raw.trim();
	if (!UUID_V4.test(v))
		throw new HTTPException(400, {
			message: 'Datos inválidos: ' + 'Idempotency-Key inválida: mandá un uuid v4'
		});
	return v.toLowerCase();
}

// Compat sync (tests viejos): memoria del proceso.
export function idemBuscar(
	userId: string,
	key: string
): { cuerpo: string; location: string | null; status: number } | null {
	return memIdemBuscar(userId, key);
}

export function idemGuardar(
	userId: string,
	key: string,
	cuerpo: string,
	location: string | null,
	status: number
): void {
	memIdemGuardar(userId, key, { cuerpo, location, status });
}

/** Solo para tests. */
export function _resetIdem(): void {
	memReset();
}

// Vía real async sobre el almacén activo (caída = ejecuta directo, fail-open).
export async function idemBuscarAsync(
	userId: string,
	key: string
): Promise<{ cuerpo: string; location: string | null; status: number } | null> {
	try {
		return await contadores().idemBuscar(userId, key);
	} catch {
		return null;
	}
}

export async function idemGuardarAsync(
	userId: string,
	key: string,
	cuerpo: string,
	location: string | null,
	status: number
): Promise<void> {
	try {
		await contadores().idemGuardar(userId, key, { cuerpo, location, status });
	} catch {
		// Sin almacén no se guarda el reintento; la respuesta ya se produjo.
	}
}

// Envuelve una producción con Idempotency-Key: sin key ejecuta directo; con key
// el reintento devuelve el mismo status, cuerpo y Location sin repetir el efecto.
// `producir` devuelve el cuerpo ya serializado (para reusar byte a byte).
export async function idempotente(
	c: Context,
	userId: string,
	producir: () => Promise<{ cuerpo: string; location?: string | null; status?: number }>
): Promise<Response> {
	const key = claveIdempotente(c.req.header('Idempotency-Key'));
	if (key) {
		const previa = await idemBuscarAsync(userId, key);
		if (previa) {
			if (previa.location) c.header('Location', previa.location);
			c.header('Content-Type', 'application/json');
			return c.body(previa.cuerpo, previa.status as 200);
		}
	}
	const r = await producir();
	const status = r.status ?? 200;
	if (key) await idemGuardarAsync(userId, key, r.cuerpo, r.location ?? null, status);
	if (r.location) c.header('Location', r.location);
	c.header('Content-Type', 'application/json');
	return c.body(r.cuerpo, status as 200);
}

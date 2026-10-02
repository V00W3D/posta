// TYPE: Functional
// ROLE: Idempotencia genérica por Idempotency-Key (reintento seguro sin duplicar efectos).
// RESPONSIBILITY: Normalizar la key, reusar la respuesta guardada y envolver cualquier producción.
// MAIN OPERATION: idempotente(c, userId, producir, huella?) — sin key ejecuta directo; con key reusa o 422 si la huella cambió.

import type { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { createHash } from 'node:crypto';
import { contadores, memIdemBuscar, memIdemGuardar, memReset } from '../config/counters.ts';
import type { IdemGuardada } from '../config/counters.ts';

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
			message: 'Datos inválidos: ' + 'Idempotency-Key inválida: mandá un uuid v4',
			cause: { field: 'Idempotency-Key' }
		});
	return v.toLowerCase();
}

// Compat sync (tests viejos): memoria del proceso.
export function idemBuscar(
	userId: string,
	key: string
): { cuerpo: string; location: string | null; status: number; huella?: string } | null {
	const e = memIdemBuscar(userId, key);
	if (!e) return null;
	const out: { cuerpo: string; location: string | null; status: number; huella?: string } = {
		cuerpo: e.cuerpo,
		location: e.location,
		status: e.status
	};
	if (e.huella != null) out.huella = e.huella;
	return out;
}

export function idemGuardar(
	userId: string,
	key: string,
	cuerpo: string,
	location: string | null,
	status: number,
	huella?: string
): void {
	memIdemGuardar(userId, key, huella == null ? { cuerpo, location, status } : { cuerpo, location, status, huella });
}

/** Solo para tests. */
export function _resetIdem(): void {
	memReset();
}

// Vía real async sobre el almacén activo (caída = ejecuta directo, fail-open).
export async function idemBuscarAsync(
	userId: string,
	key: string
): Promise<IdemGuardada | null> {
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
	status: number,
	huella?: string
): Promise<void> {
	try {
		await contadores().idemGuardar(
			userId,
			key,
			huella == null ? { cuerpo, location, status } : { cuerpo, location, status, huella }
		);
	} catch {
		// Sin almacén no se guarda el reintento; la respuesta ya se produjo.
	}
}

/** Huella del body para detectar reintento con otro contenido (misma key = 422). */
export function huellaDe(valor: unknown): string {
	return createHash('sha256').update(JSON.stringify(valor) ?? 'null', 'utf8').digest('hex');
}

// Envuelve una producción con Idempotency-Key: sin key ejecuta directo; con key
// el reintento devuelve el mismo status, cuerpo y Location sin repetir el efecto.
// Misma key con huella distinta (body cambiado): 422 sin ejecutar.
// `producir` devuelve el cuerpo ya serializado (para reusar byte a byte).
export async function idempotente(
	c: Context,
	userId: string,
	producir: () => Promise<{ cuerpo: string; location?: string | null; status?: number }>,
	huella?: string
): Promise<Response> {
	const key = claveIdempotente(c.req.header('Idempotency-Key'));
	if (key) {
		const previa = await idemBuscarAsync(userId, key);
		if (previa) {
			if (huella != null && previa.huella != null && previa.huella !== huella)
				throw new HTTPException(422, {
					message: 'Datos inválidos: la Idempotency-Key ya se usó con otro contenido'
				});
			if (previa.location) c.header('Location', previa.location);
			c.header('Content-Type', 'application/json');
			return c.body(previa.cuerpo, previa.status as 200);
		}
	}
	const r = await producir();
	const status = r.status ?? 200;
	if (key)
		await idemGuardarAsync(
			userId,
			key,
			r.cuerpo,
			r.location ?? null,
			status,
			huella
		);
	if (r.location) c.header('Location', r.location);
	c.header('Content-Type', 'application/json');
	return c.body(r.cuerpo, status as 200);
}

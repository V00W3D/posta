// TYPE: Functional
// ROLE: Idempotencia genérica por Idempotency-Key (reintento seguro sin duplicar efectos).
// RESPONSIBILITY: Normalizar la key, reusar la respuesta guardada y envolver cualquier producción.
// MAIN OPERATION: idempotente(c, userId, producir) — sin key ejecuta directo; con key reusa el cuerpo+status.

import type { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';

// Registro EN MEMORIA POR INSTANCIA con TTL de 24 h (igual que el alta de postas
// que generaliza): si hay varias instancias, un reintento que caiga en otra
// repite el efecto. Documentado y aceptado por FUND-03; una versión con DB
// queda para después del TFI.
const IDEM_TTL_MS = 24 * 60 * 60 * 1000;
const idemReg = new Map<string, { cuerpo: string; location: string | null; status: number; creada: number }>();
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

export function idemBuscar(
	userId: string,
	key: string
): { cuerpo: string; location: string | null; status: number } | null {
	const e = idemReg.get(`${userId}:${key}`);
	if (!e) return null;
	if (Date.now() - e.creada >= IDEM_TTL_MS) {
		idemReg.delete(`${userId}:${key}`);
		return null;
	}
	return { cuerpo: e.cuerpo, location: e.location, status: e.status };
}

export function idemGuardar(
	userId: string,
	key: string,
	cuerpo: string,
	location: string | null,
	status: number
): void {
	for (const [k, v] of idemReg) {
		if (Date.now() - v.creada >= IDEM_TTL_MS) idemReg.delete(k);
	}
	idemReg.set(`${userId}:${key}`, { cuerpo, location, status, creada: Date.now() });
}

/** Solo para tests. */
export function _resetIdem(): void {
	idemReg.clear();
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
		const previa = idemBuscar(userId, key);
		if (previa) {
			if (previa.location) c.header('Location', previa.location);
			c.header('Content-Type', 'application/json');
			return c.body(previa.cuerpo, previa.status as 200);
		}
	}
	const r = await producir();
	const status = r.status ?? 200;
	if (key) idemGuardar(userId, key, r.cuerpo, r.location ?? null, status);
	if (r.location) c.header('Location', r.location);
	c.header('Content-Type', 'application/json');
	return c.body(r.cuerpo, status as 200);
}

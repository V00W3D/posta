// TYPE: Functional
// ROLE: Generic idempotency by Idempotency-Key (safe retry without duplicated effects).
// RESPONSIBILITY: Normalizing the key, reusing the stored answer and wrapping any production.
// MAIN OPERATION: runIdempotent(c, owner, body, produce) — no key runs direct; with key reuses or 422 on hash change.

import type { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { createHash } from 'node:crypto';
import { counters } from '../api/stores/counters.ts';
import type { StoredAnswer } from '../api/stores/counters.ts';

// Registry in the Counters store with 24 h TTL (memory by default,
// shared PG with CONTADORES=pg: a key saved by one instance is
// recognized by the other). If the store falls, idempotency is skipped and
// it runs direct (fail-open: not auth).
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Normaliza la Idempotency-Key: ausente = null; inválida (no uuid v4) = 400.
 * @param raw Header crudo. @returns Clave en minúsculas o null. @throws HTTPException 400 si es inválida.
 */
export const normalizeKey = (raw: string | null | undefined): string | null => {
	if (raw == null) return null;
	const v = raw.trim();
	if (!UUID_V4.test(v))
		throw new HTTPException(400, {
			message: 'Datos inválidos: ' + 'Idempotency-Key inválida: mandá un uuid v4',
			cause: { field: 'Idempotency-Key' }
		});
	return v.toLowerCase();
};

// Camino asincrónico real sobre el store activo (caída = corre directo, fail-open).
/**
 * Busca la respuesta guardada en el store activo; null si no hay o si el store cae.
 * @param userId Dueño de la clave. @param key Clave de idempotencia. @returns Respuesta guardada o null.
 */
export const findSavedAsync = async (userId: string, key: string): Promise<StoredAnswer | null> => {
	try {
		return await counters().findAnswer(userId, key);
	} catch {
		return null;
	}
};

/**
 * Guarda la respuesta en el store activo; si el store cae no hace nada.
 * @param userId Dueño de la clave. @param key Clave. @param body Cuerpo serializado. @param location Location o null. @param status Estado HTTP. @param hash Hash del body.
 */
export const saveSavedAsync = async (
	userId: string,
	key: string,
	body: string,
	location: string | null,
	status: number,
	hash?: string
): Promise<void> => {
	try {
		await counters().saveAnswer(
			userId,
			key,
			hash == null ? { body, location, status } : { body, location, status, hash }
		);
	} catch {
		// Without a store the retry is not saved; the answer was already produced.
	}
};

/** Hash del body para detectar reintento con otro contenido (misma clave = 422). @param value Body a hashear. @returns Hex sha256. */
export const bodyHash = (value: unknown): string => {
	return createHash('sha256').update(JSON.stringify(value) ?? 'null', 'utf8').digest('hex');
};

/**
 * Corre produce() una vez por clave y repite la respuesta guardada.
 * - No key: runs directly (same as before, no behavior change).
 * - Same key + same body hash: answers the stored status, body and Location
 *   without running the effect again.
 * - Same key + different body: 422 without running anything.
 * Storage fails open (the answer was already produced).
 */
/** Símbolo exportado `runIdempotent`. */
export const runIdempotent = async (
	c: Context,
	owner: string,
	body: unknown,
	produce: () => Promise<Response>
): Promise<Response> => {
	// Malformed key fails here with 400 carrying the header as field.
	const key = normalizeKey(c.req.header('Idempotency-Key'));
	if (!key) return produce();
	// Same body hash as the stored one: otherwise someone reuses keys.
	const hash = bodyHash(body);
	const prev = await findSavedAsync(owner, key);
	if (prev) {
		if (prev.hash != null && prev.hash !== hash)
			throw new HTTPException(422, { message: 'Datos inválidos: la Idempotency-Key ya se usó con otro contenido' });
		if (prev.location) c.header('Location', prev.location);
		c.header('Content-Type', 'application/json');
		return c.body(prev.body, prev.status as 200);
	}
	// First time: run, then store a clone (status + body + Location + hash).
	const res = await produce();
	const stored = res.clone();
	await saveSavedAsync(owner, key, await stored.text(), res.headers.get('location'), res.status, hash);
	return res;
};

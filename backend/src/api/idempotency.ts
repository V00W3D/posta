// TYPE: Functional
// ROLE: Generic idempotency by Idempotency-Key (safe retry without duplicated effects).
// RESPONSIBILITY: Normalizing the key, reusing the stored answer and wrapping any production.
// MAIN OPERATION: runIdempotent(c, owner, body, produce) — no key runs direct; with key reuses or 422 on hash change.

import type { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { createHash } from 'node:crypto';
import { memFindAnswer, memReset, memSaveAnswer } from '../api/stores/counters.ts';
import { counters } from '../api/stores/counters.ts';
import type { StoredAnswer } from '../api/stores/counters.ts';

// Registry in the Counters store with 24 h TTL (memory by default,
// shared PG with CONTADORES=pg: a key saved by one instance is
// recognized by the other). If the store falls, idempotency is skipped and
// it runs direct (fail-open: not auth).
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Normalizes the Idempotency-Key: missing = null; invalid (not uuid v4) = 400. */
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

// Sync compat (old tests): process memory.
export const findSaved = (userId: string, key: string): { body: string; location: string | null; status: number; hash?: string } | null => {
	const e = memFindAnswer(userId, key);
	if (!e) return null;
	const out: { body: string; location: string | null; status: number; hash?: string } = {
		body: e.body,
		location: e.location,
		status: e.status
	};
	if (e.hash != null) out.hash = e.hash;
	return out;
};

export const saveSaved = (userId: string, key: string, body: string, location: string | null, status: number, hash?: string): void => {
	memSaveAnswer(userId, key, hash == null ? { body, location, status } : { body, location, status, hash });
};

/** Tests only. */
export const resetSaved = (): void => {
	memReset();
};

// Real async path over the active store (fall = run direct, fail-open).
export const findSavedAsync = async (userId: string, key: string): Promise<StoredAnswer | null> => {
	try {
		return await counters().findAnswer(userId, key);
	} catch {
		return null;
	}
};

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

/** Body hash to detect retry with other content (same key = 422). */
export const bodyHash = (value: unknown): string => {
	return createHash('sha256').update(JSON.stringify(value) ?? 'null', 'utf8').digest('hex');
};

// Wraps a production with Idempotency-Key: no key runs direct; with key
// the retry answers the same status, body and Location without repeating.
// Same key with another hash (changed body): 422 without running.
// `produce` answers the already serialized body (byte-for-byte reuse).
export const idempotent = async (
	c: Context,
	userId: string,
	produce: () => Promise<{ body: string; location?: string | null; status?: number }>,
	hash?: string
): Promise<Response> => {
	const key = normalizeKey(c.req.header('Idempotency-Key'));
	if (key) {
		const prev = await findSavedAsync(userId, key);
		if (prev) {
			if (hash != null && prev.hash != null && prev.hash !== hash)
				throw new HTTPException(422, {
					message: 'Datos inválidos: la Idempotency-Key ya se usó con otro contenido'
				});
			if (prev.location) c.header('Location', prev.location);
			c.header('Content-Type', 'application/json');
			return c.body(prev.body, prev.status as 200);
		}
	}
	const r = await produce();
	const status = r.status ?? 200;
	if (key) await saveSavedAsync(userId, key, r.body, r.location ?? null, status, hash);
	if (r.location) c.header('Location', r.location);
	c.header('Content-Type', 'application/json');
	return c.body(r.body, status as 200);
};

/**
 * Runs produce() once per key and replays the stored answer on retry.
 * - No key: runs directly (same as before, no behavior change).
 * - Same key + same body hash: answers the stored status, body and Location
 *   without running the effect again.
 * - Same key + different body: 422 without running anything.
 * Storage fails open (the answer was already produced).
 */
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

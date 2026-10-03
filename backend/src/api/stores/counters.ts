// TYPE: Functional
// ROLE: Store behind one interface (memory for tests, shared PG for prod).
// RESPONSIBILITY: Counting rate-limit windows and idempotency keys with the
// same API on any instance. DB columns keep their names (no migration);
// only the code speaks English.
// MAIN OPERATION: counters() answers the active store (CONTADORES=pg or memory).

/** A stored idempotent answer. DB columns stay Spanish; this shape does not. */
export type StoredAnswer = {
	body: string;
	location: string | null;
	status: number;
	/** Body hash (sha-256 hex); missing = old key, reused without comparing. */
	hash?: string | null;
};

// A store counts rate-limit windows and keeps idempotent answers.
// Memory is per process (tests/single-instance dev); PG is shared.
/** Símbolo exportado `Counters`. */
export type Counters = {
	count(name: string, key: string, windowSecs: number, max: number, nowMs?: number): Promise<number | null>;
	clear(name: string, key: string): Promise<void>;
	reset(): Promise<void>;
	findAnswer(userId: string, key: string): Promise<StoredAnswer | null>;
	saveAnswer(userId: string, key: string, v: StoredAnswer): Promise<void>;
};

/** TTL de la clave de idempotencia guardada: 24 h en ms. */
export const IDEM_TTL_MS = 24 * 60 * 60 * 1000;

// Per-process memory: used by tests and the single-instance default.
// Two memory instances do NOT share across processes (documented); to share,
// CONTADORES=pg. Maps are static: every memory of the same process sees the
// same (as before with per-module maps).
const memRates = new Map<string, Map<string, { n: number; start: number }>>();
const memSaved = new Map<string, StoredAnswer & { created: number }>();

const memMap = (name: string): Map<string, { n: number; start: number }> => {
	let m = memRates.get(name);
	if (!m) {
		m = new Map();
		memRates.set(name, m);
	}
	return m;
};

/** Sync memory core (kept for the old limites/idempotency API). */
export const memCount = (name: string, key: string, windowSecs: number, max: number, nowMs = Date.now()): number | null => {
	const windowMs = windowSecs * 1000;
	const m = memMap(name);
	for (const [k, v] of m) {
		if (nowMs - v.start >= windowMs) m.delete(k);
	}
	const e = m.get(key);
	if (!e) {
		m.set(key, { n: 1, start: nowMs });
		return null;
	}
	e.n += 1;
	if (e.n > max) {
		return Math.max(1, Math.ceil((windowMs - (nowMs - e.start)) / 1000));
	}
	return null;
};

/**
 * Limpia la ventana de conteo en memoria (núcleo sincrónico).
 * @param name Política. @param key Clave de conteo.
 */
export const memClear = (name: string, key: string): void => {
	memRates.get(name)?.delete(key);
};

/** Vacía conteos y respuestas en memoria (solo tests). */
export const memReset = (): void => {
	memRates.clear();
	memSaved.clear();
};

/**
 * Busca la respuesta idempotente en memoria (expira a las 24 h).
 * @param userId Dueño de la clave. @param key Clave. @returns Respuesta o null.
 */
export const memFindAnswer = (userId: string, key: string): StoredAnswer | null => {
	const e = memSaved.get(`${userId}:${key}`);
	if (!e) return null;
	if (Date.now() - e.created >= IDEM_TTL_MS) {
		memSaved.delete(`${userId}:${key}`);
		return null;
	}
	const base: StoredAnswer = { body: e.body, location: e.location, status: e.status };
	return e.hash != null ? { ...base, hash: e.hash } : base;
};

/**
 * Guarda la respuesta idempotente en memoria con timestamp de creación.
 * @param userId Dueño de la clave. @param key Clave. @param v Respuesta a guardar.
 */
export const memSaveAnswer = (userId: string, key: string, v: StoredAnswer): void => {
	for (const [k, e] of memSaved) {
		if (Date.now() - e.created >= IDEM_TTL_MS) memSaved.delete(k);
	}
	memSaved.set(`${userId}:${key}`, { ...v, created: Date.now() });
};

/** In-process store: counts and answers from the maps above. */
export const memoryCounters = (): Counters => ({
	// Counts one event; over quota answers the seconds to wait.
	count: async (name, key, windowSecs, max, nowMs = Date.now()) => memCount(name, key, windowSecs, max, nowMs),
	clear: async (name, key) => {
		memClear(name, key);
	},
	reset: async () => {
		memReset();
	},
	findAnswer: async (userId, key) => memFindAnswer(userId, key),
	saveAnswer: async (userId, key, v) => {
		memSaveAnswer(userId, key, v);
	}
});

// Shared PG: two instances on the same base share counting (atomic upsert
// with row lock; no Redis per YAGNI). Tables rate_contadores and idem_claves
// (migration 0024). If the base falls, methods throw and the caller decides:
// auth fails closed (429), the rest carries on (fail-open).
/** Símbolo exportado `pgCounters`. */
export const pgCounters = (): Counters => ({
	count: async (name, key, windowSecs, max, nowMs = Date.now()) => {
		const { pool } = await import('../../db.ts');
		const windowMs = windowSecs * 1000;
		const rows = await pool().begin(async (tx) => {
			const cur = await tx`SELECT n, inicio_ms FROM rate_contadores WHERE nombre = ${name} AND clave = ${key} FOR UPDATE`;
			const e = cur[0] as { n: number; inicio_ms: string } | undefined;
			if (!e || nowMs - Number(e.inicio_ms) >= windowMs) {
				await tx`INSERT INTO rate_contadores (nombre, clave, n, inicio_ms) VALUES (${name}, ${key}, 1, ${nowMs})
					ON CONFLICT (nombre, clave) DO UPDATE SET n = 1, inicio_ms = ${nowMs}`;
				return [];
			}
			const n = Number(e.n) + 1;
			await tx`UPDATE rate_contadores SET n = ${n} WHERE nombre = ${name} AND clave = ${key}`;
			if (n > max) {
				return [{ wait: Math.max(1, Math.ceil((windowMs - (nowMs - Number(e.inicio_ms))) / 1000)) }];
			}
			return [];
		});
		return (rows[0] as { wait: number } | undefined)?.wait ?? null;
	},
	clear: async (name, key) => {
		const { pool } = await import('../../db.ts');
		await pool()`DELETE FROM rate_contadores WHERE nombre = ${name} AND clave = ${key}`;
	},
	reset: async () => {
		const { pool } = await import('../../db.ts');
		await pool()`DELETE FROM rate_contadores`;
		await pool()`DELETE FROM idem_claves`;
	},
	findAnswer: async (userId, key) => {
		const { pool } = await import('../../db.ts');
		const cur = await pool()`SELECT cuerpo, location, status, huella, creada_ms FROM idem_claves WHERE user_id = ${userId} AND key = ${key}`;
		const e = cur[0] as { cuerpo: string; location: string | null; status: number; huella: string | null; creada_ms: string } | undefined;
		if (!e) return null;
		if (Date.now() - Number(e.creada_ms) >= IDEM_TTL_MS) {
			await pool()`DELETE FROM idem_claves WHERE user_id = ${userId} AND key = ${key}`;
			return null;
		}
		const out: StoredAnswer = { body: e.cuerpo, location: e.location, status: e.status };
		if (e.huella != null) out.hash = e.huella;
		return out;
	},
	saveAnswer: async (userId, key, v) => {
		const { pool } = await import('../../db.ts');
		const now = Date.now();
		await pool()`DELETE FROM idem_claves WHERE ${now} - creada_ms >= ${IDEM_TTL_MS}`;
		await pool()`INSERT INTO idem_claves (user_id, key, cuerpo, location, status, huella, creada_ms)
			VALUES (${userId}, ${key}, ${v.body}, ${v.location}, ${v.status}, ${v.hash ?? null}, ${now})
			ON CONFLICT (user_id, key) DO UPDATE SET cuerpo = ${v.body}, location = ${v.location}, status = ${v.status}, huella = ${v.hash ?? null}, creada_ms = ${now}`;
	}
});

// Active store registry: memory by default; CONTADORES=pg in multi-instance
// production. Tests inject with useCounters() (two "instances" on the same Pg
// share; two memories do not).
let active: Counters = memoryCounters();

/** Active store (by configuration, without touching the policies). */
export const counters = (): Counters => {
	if (process.env.CONTADORES === 'pg' && active !== pgStore) {
		active = pgStore;
	}
	return active;
};

// Single shared PG store: one object so identity checks stay meaningful.
const pgStore: Counters = pgCounters();

/** Tests only: injects the store (simulates 1 or N instances). */
export const useCounters = (c: Counters): void => {
	active = c;
};

/** Tests only: back to empty memory. */
export const resetCounters = async (): Promise<void> => {
	active = memoryCounters();
};

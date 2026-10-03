// TYPE: Functional
// ROLE: Hub de eventos en tiempo real (WS) con fan-out local y LISTEN/NOTIFY.
// RESPONSIBILITY: Publicar eventos propios por usuario con buffer para reconnect.
// MAIN OPERATION: publicar(userId, evento) entrega local + NOTIFY; falla si nada (best-effort).

/**
 * Evento del hub dirigido a un solo usuario (tipo + datos del frame WS).
 */
export type HubEvent = {
	type: string; // WIRE: clave JSON del frame WS/SSE, no renombrar.
	datos?: Record<string, unknown>; // WIRE: clave JSON del frame, no renombrar.
}

type StoredEvent = HubEvent & {
	id: number;
}

type Listener = (e: StoredEvent) => void;

const MAX_BUFFER = 50;
const MAX_CONEXIONES = 3;

const buffers = new Map<string, StoredEvent[]>();
const listeners = new Map<string, Set<Listener>>();
const seq = new Map<string, number>();
let listenStarted = false;

/** Solo tests: limpia el hub en proceso. */
export const _resetEvents = (): void => {
	buffers.clear();
	listeners.clear();
	seq.clear();
}

/**
 * Buffer en memoria de eventos del usuario (solo tests e inspección).
 * @param userId Dueño del buffer.
 * @returns Eventos guardados para reconnect.
 */
/** Símbolo exportado `_bufferOf`. */
export const _bufferOf = (userId: string): StoredEvent[] => {
	return buffers.get(userId) ?? [];
}

/** Suscribe un listener a los eventos propios; devuelve desuscribir. Límite 3 por usuario. */
export const subscribe = (userId: string, fn: Listener): (() => void) => {
	let set = listeners.get(userId);
	if (!set) {
		set = new Set();
		listeners.set(userId, set);
	}
	if (set.size >= MAX_CONEXIONES) throw new Error('Demasiadas conexiones');
	set.add(fn);
	return () => {
		set!.delete(fn);
		if (set!.size === 0) listeners.delete(userId);
	};
}

/** Entrega local a los suscriptos propios (aislamiento por user:<id>). */
const deliverLocal = (userId: string, e: StoredEvent): void => {
	for (const fn of listeners.get(userId) ?? []) {
		try {
			fn(e);
		} catch {
			// Un listener roto no corta a los demás.
		}
	}
}

/** Asegura el LISTEN de PG una vez por proceso (multi-instancia). Best-effort. */
const ensureListen = async (): Promise<void> => {
	if (listenStarted) return;
	listenStarted = true;
	try {
		const { pool } = await import('../../../db.ts');
		const sql = pool();
		await sql`LISTEN posta_eventos`;
		// postgres.js emite notifications via sql.listen en versiones nuevas;
		// si no hay soporte, el fan-out local igual funciona en una instancia.
		const conNotify = sql as unknown as { listen?: (ch: string, cb: (p: string) => void) => Promise<void> };
		if (typeof conNotify.listen === 'function') {
			await conNotify.listen('posta_eventos', (payload: string) => {
				try {
					const m = JSON.parse(payload) as { userId: string; evento: StoredEvent };
					if (!m.userId || !m.evento) return;
					// Remoto: guarda en buffer y entrega solo si no está ya.
					const buf = buffers.get(m.userId) ?? [];
					if (!buf.some((g) => g.id === m.evento.id)) {
						buf.push(m.evento);
						while (buf.length > MAX_BUFFER) buf.shift();
						buffers.set(m.userId, buf);
						deliverLocal(m.userId, m.evento);
					}
				} catch {
					// Payload ajeno se ignora.
				}
			});
		}
	} catch {
		// Sin PG el hub local igual funciona (tests puros).
	}
}

/**
 * Publica un evento solo para ese usuario. Guarda en buffer (reconnect por
 * Last-Event-ID), entrega a suscriptos locales y propaga por NOTIFY.
 */
export const publish = async (userId: string, event: HubEvent): Promise<number> => {
	const id = (seq.get(userId) ?? 0) + 1;
	seq.set(userId, id);
	const g: StoredEvent = { ...event, id };
	const buf = buffers.get(userId) ?? [];
	buf.push(g);
	while (buf.length > MAX_BUFFER) buf.shift();
	buffers.set(userId, buf);
	deliverLocal(userId, g);
	// Multi-instancia: NOTIFY best-effort (nunca rompe la petición).
	try {
		const { pool } = await import('../../../db.ts');
		await pool()`SELECT pg_notify('posta_eventos', ${JSON.stringify({ userId, evento: g })})`;
	} catch {
		// Sin PG o fallo de red: el local ya se entregó.
	}
	void ensureListen();
	return id;
}

/** Lo perdido desde lastId (exclusivo), sin duplicar; lastId inválido → todo el buffer. */
export const missedSince = (userId: string, lastId: string | null): StoredEvent[] => {
	const buf = buffers.get(userId) ?? [];
	if (!lastId) return [...buf];
	const n = Number(lastId);
	if (!Number.isFinite(n)) return [...buf];
	return buf.filter((g) => g.id > n);
}

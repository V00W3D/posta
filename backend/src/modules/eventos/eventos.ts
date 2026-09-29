// TYPE: Functional
// ROLE: Hub de eventos en tiempo real (SSE) con fan-out local y LISTEN/NOTIFY.
// RESPONSIBILITY: Publicar eventos propios por usuario con buffer para reconnect.
// MAIN OPERATION: publicar(userId, evento) entrega local + NOTIFY; falla si nada (best-effort).

export interface Evento {
	tipo: string;
	datos?: Record<string, unknown>;
}

interface Guardado extends Evento {
	id: number;
}

type Listener = (e: Guardado) => void;

const MAX_BUFFER = 50;
const MAX_CONEXIONES = 3;

const buffers = new Map<string, Guardado[]>();
const listeners = new Map<string, Set<Listener>>();
const seq = new Map<string, number>();
let listenArranque = false;

/** Solo tests: limpia el hub en proceso. */
export function _resetEventos(): void {
	buffers.clear();
	listeners.clear();
	seq.clear();
}

export function _bufferDe(userId: string): Guardado[] {
	return buffers.get(userId) ?? [];
}

/** Suscribe un listener a los eventos propios; devuelve desuscribir. Límite 3 por usuario. */
export function suscribir(userId: string, fn: Listener): () => void {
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
function entregarLocal(userId: string, e: Guardado): void {
	for (const fn of listeners.get(userId) ?? []) {
		try {
			fn(e);
		} catch {
			// Un listener roto no corta a los demás.
		}
	}
}

/** Asegura el LISTEN de PG una vez por proceso (multi-instancia). Best-effort. */
async function asegurarListen(): Promise<void> {
	if (listenArranque) return;
	listenArranque = true;
	try {
		const { pool } = await import('../../config/pgsql.ts');
		const sql = pool();
		await sql`LISTEN posta_eventos`;
		// postgres.js emite notificaciones via sql.listen en versiones nuevas;
		// si no hay soporte, el fan-out local igual funciona en una instancia.
		const conNotify = sql as unknown as { listen?: (ch: string, cb: (p: string) => void) => Promise<void> };
		if (typeof conNotify.listen === 'function') {
			await conNotify.listen('posta_eventos', (payload: string) => {
				try {
					const m = JSON.parse(payload) as { userId: string; evento: Guardado };
					if (!m.userId || !m.evento) return;
					// Remoto: guarda en buffer y entrega solo si no está ya.
					const buf = buffers.get(m.userId) ?? [];
					if (!buf.some((g) => g.id === m.evento.id)) {
						buf.push(m.evento);
						while (buf.length > MAX_BUFFER) buf.shift();
						buffers.set(m.userId, buf);
						entregarLocal(m.userId, m.evento);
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
export async function publicar(userId: string, evento: Evento): Promise<number> {
	const id = (seq.get(userId) ?? 0) + 1;
	seq.set(userId, id);
	const g: Guardado = { ...evento, id };
	const buf = buffers.get(userId) ?? [];
	buf.push(g);
	while (buf.length > MAX_BUFFER) buf.shift();
	buffers.set(userId, buf);
	entregarLocal(userId, g);
	// Multi-instancia: NOTIFY best-effort (nunca rompe la petición).
	try {
		const { pool } = await import('../../config/pgsql.ts');
		await pool()`SELECT pg_notify('posta_eventos', ${JSON.stringify({ userId, evento: g })})`;
	} catch {
		// Sin PG o fallo de red: el local ya se entregó.
	}
	void asegurarListen();
	return id;
}

/** Lo perdido desde lastId (exclusivo), sin duplicar; lastId inválido → todo el buffer. */
export function perdidosDesde(userId: string, lastId: string | null): Guardado[] {
	const buf = buffers.get(userId) ?? [];
	if (!lastId) return [...buf];
	const n = Number(lastId);
	if (!Number.isFinite(n)) return [...buf];
	return buf.filter((g) => g.id > n);
}

/** Formatea un evento SSE con id. */
export function formatoSSE(e: Guardado): string {
	return `id: ${e.id}\ndata: ${JSON.stringify({ tipo: e.tipo, datos: e.datos ?? {} })}\n\n`;
}

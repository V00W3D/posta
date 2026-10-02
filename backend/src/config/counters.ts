// TYPE: Functional
// ROLE: Almacén de contadores detrás de una interfaz (memoria para test, PG compartida para prod).
// RESPONSIBILITY: Contar rate-limits e idempotency-keys con la misma API en cualquier instancia.
// MAIN OPERATION: contadores() devuelve el almacén activo (CONTADORES=pg o memoria); Pg usa upsert con lock de fila.

export interface IdemGuardada {
	cuerpo: string;
	location: string | null;
	status: number;
	/** Huella del body (sha-256 hex); ausente = key vieja, se reusa sin comparar. */
	huella?: string | null;
}

// Un almacén cuenta ventanas de rate-limit y guarda respuestas idempotentes.
// La memoria es por proceso (tests/dev de una instancia); PG es compartida.
export interface Contadores {
	anotar(nombre: string, clave: string, ventanaSecs: number, max: number, ahoraMs?: number): Promise<number | null>;
	limpiar(nombre: string, clave: string): Promise<void>;
	reset(): Promise<void>;
	idemBuscar(userId: string, key: string): Promise<IdemGuardada | null>;
	idemGuardar(userId: string, key: string, v: IdemGuardada): Promise<void>;
}

export const IDEM_TTL_MS = 24 * 60 * 60 * 1000;

// Memoria por proceso: la usan los tests y el default de una sola instancia.
// Dos instancias con memoria NO comparten (documentado); para compartir, CONTADORES=pg.
// Memoria por proceso: la usan los tests y el default de una sola instancia.
// Dos instancias con memoria NO comparten entre procesos (documentado); para
// compartir, CONTADORES=pg. Los mapas son estáticos: todas las memorias del
// mismo proceso ven lo mismo (igual que antes con los mapas por módulo).
const memTasas = new Map<string, Map<string, { n: number; inicio: number }>>();
const memIdem = new Map<string, IdemGuardada & { creada: number }>();

function memMapa(nombre: string): Map<string, { n: number; inicio: number }> {
	let m = memTasas.get(nombre);
	if (!m) {
		m = new Map();
		memTasas.set(nombre, m);
	}
	return m;
}

/** Núcleo sync de memoria (compat con la API vieja de limites/idempotencia). */
export function memAnotar(nombre: string, clave: string, ventanaSecs: number, max: number, ahoraMs = Date.now()): number | null {
	const ventanaMs = ventanaSecs * 1000;
	const m = memMapa(nombre);
	for (const [k, v] of m) {
		if (ahoraMs - v.inicio >= ventanaMs) m.delete(k);
	}
	const e = m.get(clave);
	if (!e) {
		m.set(clave, { n: 1, inicio: ahoraMs });
		return null;
	}
	e.n += 1;
	if (e.n > max) {
		return Math.max(1, Math.ceil((ventanaMs - (ahoraMs - e.inicio)) / 1000));
	}
	return null;
}

export function memLimpiar(nombre: string, clave: string): void {
	memTasas.get(nombre)?.delete(clave);
}

export function memReset(): void {
	memTasas.clear();
	memIdem.clear();
}

export function memIdemBuscar(userId: string, key: string): IdemGuardada | null {
	const e = memIdem.get(`${userId}:${key}`);
	if (!e) return null;
	if (Date.now() - e.creada >= IDEM_TTL_MS) {
		memIdem.delete(`${userId}:${key}`);
		return null;
	}
	const sinHuella: IdemGuardada = { cuerpo: e.cuerpo, location: e.location, status: e.status };
	return e.huella != null ? { ...sinHuella, huella: e.huella } : sinHuella;
}

export function memIdemGuardar(userId: string, key: string, v: IdemGuardada): void {
	for (const [k, e] of memIdem) {
		if (Date.now() - e.creada >= IDEM_TTL_MS) memIdem.delete(k);
	}
	memIdem.set(`${userId}:${key}`, { ...v, creada: Date.now() });
}

export class ContadoresMemoria implements Contadores {
	// Cuenta un evento; al agotar el cupo devuelve los segundos de espera.
	async anotar(nombre: string, clave: string, ventanaSecs: number, max: number, ahoraMs = Date.now()): Promise<number | null> {
		return memAnotar(nombre, clave, ventanaSecs, max, ahoraMs);
	}

	async limpiar(nombre: string, clave: string): Promise<void> {
		memLimpiar(nombre, clave);
	}

	async reset(): Promise<void> {
		memReset();
	}

	async idemBuscar(userId: string, key: string): Promise<IdemGuardada | null> {
		return memIdemBuscar(userId, key);
	}

	async idemGuardar(userId: string, key: string, v: IdemGuardada): Promise<void> {
		memIdemGuardar(userId, key, v);
	}
}

// PG compartida: dos instancias contra la misma base comparten el conteo
// (upsert atómico con lock de fila; sin Redis por YAGNI). Tablas rate_contadores
// e idem_claves (migración 0024). Si la base cae, los métodos tiran y el
// llamador decide: auth falla cerrado (429), el resto sigue (fail-open).
export class ContadoresPg implements Contadores {
	async anotar(nombre: string, clave: string, ventanaSecs: number, max: number, ahoraMs = Date.now()): Promise<number | null> {
		const { pool } = await import('../config/pgsql.ts');
		const ventanaMs = ventanaSecs * 1000;
		const filas = await pool().begin(async (tx) => {
			const cur = await tx`SELECT n, inicio_ms FROM rate_contadores WHERE nombre = ${nombre} AND clave = ${clave} FOR UPDATE`;
			const e = cur[0] as { n: number; inicio_ms: string } | undefined;
			if (!e || ahoraMs - Number(e.inicio_ms) >= ventanaMs) {
				await tx`INSERT INTO rate_contadores (nombre, clave, n, inicio_ms) VALUES (${nombre}, ${clave}, 1, ${ahoraMs})
					ON CONFLICT (nombre, clave) DO UPDATE SET n = 1, inicio_ms = ${ahoraMs}`;
				return [];
			}
			const n = Number(e.n) + 1;
			await tx`UPDATE rate_contadores SET n = ${n} WHERE nombre = ${nombre} AND clave = ${clave}`;
			if (n > max) {
				return [{ espera: Math.max(1, Math.ceil((ventanaMs - (ahoraMs - Number(e.inicio_ms))) / 1000)) }];
			}
			return [];
		});
		return (filas[0] as { espera: number } | undefined)?.espera ?? null;
	}

	async limpiar(nombre: string, clave: string): Promise<void> {
		const { pool } = await import('../config/pgsql.ts');
		await pool()`DELETE FROM rate_contadores WHERE nombre = ${nombre} AND clave = ${clave}`;
	}

	async reset(): Promise<void> {
		const { pool } = await import('../config/pgsql.ts');
		await pool()`DELETE FROM rate_contadores`;
		await pool()`DELETE FROM idem_claves`;
	}

	async idemBuscar(userId: string, key: string): Promise<IdemGuardada | null> {
		const { pool } = await import('../config/pgsql.ts');
		const cur = await pool()`SELECT cuerpo, location, status, huella, creada_ms FROM idem_claves WHERE user_id = ${userId} AND key = ${key}`;
		const e = cur[0] as { cuerpo: string; location: string | null; status: number; huella: string | null; creada_ms: string } | undefined;
		if (!e) return null;
		if (Date.now() - Number(e.creada_ms) >= IDEM_TTL_MS) {
			await pool()`DELETE FROM idem_claves WHERE user_id = ${userId} AND key = ${key}`;
			return null;
		}
		const out: IdemGuardada = { cuerpo: e.cuerpo, location: e.location, status: e.status };
		if (e.huella != null) out.huella = e.huella;
		return out;
	}

	async idemGuardar(userId: string, key: string, v: IdemGuardada): Promise<void> {
		const { pool } = await import('../config/pgsql.ts');
		const ahora = Date.now();
		await pool()`DELETE FROM idem_claves WHERE ${ahora} - creada_ms >= ${IDEM_TTL_MS}`;
		await pool()`INSERT INTO idem_claves (user_id, key, cuerpo, location, status, huella, creada_ms)
			VALUES (${userId}, ${key}, ${v.cuerpo}, ${v.location}, ${v.status}, ${v.huella ?? null}, ${ahora})
			ON CONFLICT (user_id, key) DO UPDATE SET cuerpo = ${v.cuerpo}, location = ${v.location}, status = ${v.status}, huella = ${v.huella ?? null}, creada_ms = ${ahora}`;
	}
}

// Registro del almacén activo: memoria por defecto; CONTADORES=pg en producción
// multi-instancia. Los tests inyectan con usarContadores() (dos "instancias"
// contra el mismo Pg comparten; dos memorias no).
let activo: Contadores = new ContadoresMemoria();

/** Almacén activo (por configuración, sin tocar las políticas). */
export function contadores(): Contadores {
	if (process.env.CONTADORES === 'pg' && !(activo instanceof ContadoresPg)) {
		activo = new ContadoresPg();
	}
	return activo;
}

/** Solo para tests: inyecta el almacén (simula 1 o N instancias). */
export function usarContadores(c: Contadores): void {
	activo = c;
}

/** Solo para tests: vuelve a memoria vacía. */
export async function resetContadores(): Promise<void> {
	activo = new ContadoresMemoria();
}

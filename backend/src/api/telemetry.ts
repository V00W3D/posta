// TYPE: Functional
// ROLE: Logger estructurado único del backend (nivel/evento/request_id/user_id/duracion_ms).
// RESPONSIBILITY: Emitir logs JSON por stdout/stderr saneando secretos, sin console.*.
// MAIN OPERATION: log.info/warn/error/debug — sanea y escribe; falla si (nunca tira).

// Toda salida de log del backend pasa por acá. El resto de src tiene
// prohibido `console.*` (lo verifica backend/tests/telemetry.test.ts).
// Los secretos jamás se registran: sanear() los reemplaza por '[oculto]'.

const KEYS_SECRETAS = [
	'password',
	'clave',
	'pass',
	'pass_hash',
	'token',
	'token_hash',
	'codigo',
	'code_verif',
	'cookie',
	'set-cookie',
	'authorization',
	'secret',
	'secreto'
];

const NIVELES: Record<string, number> = { debug: 10, info: 20, warn: 30, error: 40 };

// Request-id ambiente: el middleware lo fija por request y `escribir` lo
// adhiere solo a cada línea. Los llamados nunca pasan request_id a mano.
import { AsyncLocalStorage } from 'node:async_hooks';
const als = new AsyncLocalStorage<{ requestId: string }>();

/**
 * Corre fn con el request-id ambiente para los logs (lo fija el middleware).
 * @param requestId Id del request. @param fn Trabajo a correr. @returns Lo que devuelva fn.
 */
export const withRequestId = <T>(requestId: string, fn: () => T): T => {
	return als.run({ requestId }, fn);
};

const nivelMinimo = (): number => {
	const n = (process.env.LOG_LEVEL ?? 'info').trim().toLowerCase();
	return NIVELES[n] ?? 20;
}

const esSecreta = (key: string): boolean => {
	const k = key.toLowerCase();
	return KEYS_SECRETAS.some((s) => k.includes(s));
}

// Sanea un valor: reemplaza secretos por '[oculto]'. Puro y testeable.
/**
 * Sanea un valor para logs: reemplaza secretos por '[oculto]'.
 * @param valor Valor a sanear. @returns Valor saneado. @example sanear({ clave: 'x' })
 */
export const sanear = (valor: unknown): unknown => {
	if (Array.isArray(valor)) return valor.map(sanear);
	if (valor && typeof valor === 'object') {
		const out: Record<string, unknown> = {};
		for (const [k, v] of Object.entries(valor as Record<string, unknown>)) {
			out[k] = esSecreta(k) ? '[oculto]' : sanear(v);
		}
		return out;
	}
	if (typeof valor === 'string') {
		// Si ya viene serializado (llamadas viejas con JSON.stringify), se
		// parsea para sanear y se re-serializa; si no parsea, se emite tal cual.
		const t = valor.trim();
		if (t.startsWith('{')) {
			try {
				return JSON.stringify(sanear(JSON.parse(t)));
			} catch {
				return valor;
			}
		}
		return valor;
	}
	return valor;
}

const escribir = (nivel: 'debug' | 'info' | 'warn' | 'error', evento: string, campos: Record<string, unknown> = {}): void => {
	if ((NIVELES[nivel] ?? 20) < nivelMinimo()) return;
	// Compat: llamadas viejas que mandan todo serializado en `evento`
	// (`log.info(JSON.stringify({evento, ...}))`); se desarma para no
	// emitir JSON escapado dentro de JSON.
	let name = evento;
	let extra: Record<string, unknown> = {};
	const t = evento.trim();
	if (t.startsWith('{')) {
		try {
			const obj = JSON.parse(t) as Record<string, unknown>;
			if (typeof obj.evento === 'string') {
				name = obj.evento;
				const { evento: _, ...resto } = obj;
				extra = resto;
			}
		} catch {
			// No era JSON: se emite tal cual.
		}
	}
	const ambiente = als.getStore();
	const linea = JSON.stringify({
		nivel,
		evento: name,
		...(ambiente ? { request_id: ambiente.requestId } : {}),
		...(sanear({ ...extra, ...campos }) as Record<string, unknown>)
	});
	try {
		if (nivel === 'error' || nivel === 'warn') process.stderr.write(linea + '\n');
		else process.stdout.write(linea + '\n');
	} catch {
		// Un log jamás rompe la petición.
	}
}

/** Campos extra del log (sin PII: solo ids, nunca secretos). */
export type CamposLog = Record<string, unknown>;

// Propósito: única vía de log; acepta objeto o string ya serializado.
// Qué falla si: nunca tira; si el nivel está bajo el mínimo, no emite.
/** Símbolo exportado `log`. */
export const log = {
	debug(evento: string, campos: CamposLog = {}): void {
		escribir('debug', evento, campos);
	},
	info(evento: string, campos: CamposLog = {}): void {
		escribir('info', evento, campos);
	},
	warn(evento: string, campos: CamposLog = {}): void {
		escribir('warn', evento, campos);
	},
	error(evento: string, campos: CamposLog = {}): void {
		escribir('error', evento, campos);
	},
	// Excepción autorizada (FUND-01): el canal simulado de códigos escribe el
	// código al log en no-prod porque no hay SMTP/SMS real. Única vía sin
	// sanear; solo canal.ts la usa y solo fuera de prod.
	canal(evento: string, campos: CamposLog = {}): void {
		try {
			process.stdout.write(JSON.stringify({ nivel: 'info', evento, ...campos }) + '\n');
		} catch {
			// Un log jamás rompe la petición.
		}
	},
	/**
	 * Log de request con métrica SIEMPRE: cada respuesta logueada alimenta la
	 * ventana de métricas (ruta×status, latencia, 5xx). Una sola llamada en vez
	 * del par log.info+registrar que se olvidaba emparejar.
	 */
	request(route: string, method: string, status: number, ms: number, extra: CamposLog = {}): void {
		escribir('info', 'request', { method, path: route, status, duracion_ms: ms, ...extra });
		recordMetric(route, method, status, ms);
	}
};

// --- Métricas en proceso (antes metricas.ts): ruta×status, latencia, 5xx. ---
// Sin servicio externo. Alertas (documentadas, sin paginador externo): el
// snapshot trae `alertas` con dos señales sobre la ventana en memoria:
// - tasa_5xx_alta: 5xx / total >= 0.05 con al menos 20 peticiones.
// - db_no_disponible: la informa GET /lista (readiness), no este módulo.
// Umbrales: TASA_5XX_UMBRAL = 0.05, TASA_5XX_MIN_MUESTRAS = 20.

/** Umbral de tasa 5xx para alertar (5 %). */
export const HIGH_5XX_RATE = 0.05;
/** Muestra mínima para evaluar la tasa 5xx. */
export const MIN_5XX_SAMPLES = 20;

type Cell = { total: number; msTotal: number; msMax: number; byStatus: Record<string, number> };

const cells = new Map<string, Cell>();
let fivexx = 0;
let total = 0;

const cellKey = (route: string, method: string): string => `${method} ${route}`;

// Propósito: anotar una respuesta; la latencia la mide el middleware de http.ts.
// Qué falla si: nunca tira; una ruta ausente se agrupa como 'desconocida'.
/** Símbolo exportado `recordMetric`. */
export const recordMetric = (route: string, method: string, status: number, ms: number): void => {
	try {
		const k = cellKey(route || 'desconocida', method || '?');
		let c = cells.get(k);
		if (!c) {
			c = { total: 0, msTotal: 0, msMax: 0, byStatus: {} };
			cells.set(k, c);
		}
		c.total += 1;
		c.msTotal += ms;
		if (ms > c.msMax) c.msMax = ms;
		const s = String(status);
		c.byStatus[s] = (c.byStatus[s] ?? 0) + 1;
		total += 1;
		if (status >= 500) fivexx += 1;
	} catch {
		// Medir jamás rompe la petición.
	}
};

/** Foto de métricas para GET /metricas (totales, tasa 5xx y por ruta). */
export type MetricsSnapshot = {
	total: number;
	cincoxx: number;
	tasa5xx: number;
	byRoute: Record<string, { total: number; latenciaMediaMs: number; latenciaMaxMs: number; porStatus: Record<string, number> }>;
	pool: { max: number };
	alertas: { tasa5xxAlta: boolean; umbral5xx: number; muestrasMinimas: number };
};

// Propósito: foto actual para GET /metricas, con la señal de alerta calculada.
// Qué falla si: nunca tira; con cero peticiones la tasa es 0.
// Las claves del JSON se conservan en español (contrato wire de /metricas).
/** Símbolo exportado `metricsSnapshot`. */
export const metricsSnapshot = (poolMax: number): MetricsSnapshot => {
	const byRoute: MetricsSnapshot['byRoute'] = {};
	for (const [k, c] of cells) {
		byRoute[k] = {
			total: c.total,
			latenciaMediaMs: c.total ? Math.round((c.msTotal / c.total) * 10) / 10 : 0,
			latenciaMaxMs: c.msMax,
			porStatus: { ...c.byStatus }
		};
	}
	const tasa = total ? fivexx / total : 0;
	return {
		total,
		cincoxx: fivexx,
		tasa5xx: Math.round(tasa * 10000) / 10000,
		byRoute,
		pool: { max: poolMax },
		alertas: {
			tasa5xxAlta: total >= MIN_5XX_SAMPLES && tasa >= HIGH_5XX_RATE,
			umbral5xx: HIGH_5XX_RATE,
			muestrasMinimas: MIN_5XX_SAMPLES
		}
	};
};

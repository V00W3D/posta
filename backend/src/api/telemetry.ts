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
	 * Log de request: una sola llamada (antes log.info+registrar).
	 */
	request(route: string, method: string, status: number, ms: number, extra: CamposLog = {}): void {
		escribir('info', 'request', { method, path: route, status, duracion_ms: ms, ...extra });
	}
};


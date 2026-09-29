// TYPE: Functional
// ROLE: Logger estructurado único del backend (nivel/evento/request_id/user_id/duracion_ms).
// RESPONSIBILITY: Emitir logs JSON por stdout/stderr saneando secretos, sin console.*.
// MAIN OPERATION: log.info/warn/error/debug — sanea y escribe; falla si (nunca tira).

// Toda salida de log del backend pasa por acá. El resto de src tiene
// prohibido `console.*` (lo verifica tests/infra06-logging.test.ts).
// Los secretos jamás se registran: sanear() los reemplaza por '[oculto]'.

const CLAVES_SECRETAS = [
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

function nivelMinimo(): number {
	const n = (process.env.LOG_LEVEL ?? 'info').trim().toLowerCase();
	return NIVELES[n] ?? 20;
}

function esSecreta(clave: string): boolean {
	const k = clave.toLowerCase();
	return CLAVES_SECRETAS.some((s) => k.includes(s));
}

// Sanea un valor: reemplaza secretos por '[oculto]'. Puro y testeable.
export function sanear(valor: unknown): unknown {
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

function escribir(nivel: 'debug' | 'info' | 'warn' | 'error', evento: string, campos: Record<string, unknown> = {}): void {
	if ((NIVELES[nivel] ?? 20) < nivelMinimo()) return;
	// Compat: llamadas viejas que mandan todo serializado en `evento`
	// (`log.info(JSON.stringify({evento, ...}))`); se desarma para no
	// emitir JSON escapado dentro de JSON.
	let nombre = evento;
	let extra: Record<string, unknown> = {};
	const t = evento.trim();
	if (t.startsWith('{')) {
		try {
			const obj = JSON.parse(t) as Record<string, unknown>;
			if (typeof obj.evento === 'string') {
				nombre = obj.evento;
				const { evento: _, ...resto } = obj;
				extra = resto;
			}
		} catch {
			// No era JSON: se emite tal cual.
		}
	}
	const linea = JSON.stringify({ nivel, evento: nombre, ...(sanear({ ...extra, ...campos }) as Record<string, unknown>) });
	try {
		if (nivel === 'error' || nivel === 'warn') process.stderr.write(linea + '\n');
		else process.stdout.write(linea + '\n');
	} catch {
		// Un log jamás rompe la petición.
	}
}

export type CamposLog = Record<string, unknown>;

// Propósito: única vía de log; acepta objeto o string ya serializado.
// Qué falla si: nunca tira; si el nivel está bajo el mínimo, no emite.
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
	}
};

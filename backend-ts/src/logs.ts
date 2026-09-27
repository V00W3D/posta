// TYPE: Functional
// ROLE: Consola propia del backend-ts con requestId y niveles.
// RESPONSIBILITY: Emitir líneas JSON {requestId, evento, ...} sin dependencias.
// MAIN OPERATION: logInfo/logWarn/logError escriben una línea JSON a consola.

type Nivel = 'info' | 'warn' | 'error';

function emitir(
	nivel: Nivel,
	requestId: string | undefined,
	evento: string,
	campos: Record<string, unknown> = {}
): void {
	const linea = JSON.stringify({ nivel, requestId: requestId ?? 'sin-request', evento, ...campos });
	if (nivel === 'error') console.error(linea);
	else console.log(linea);
}

/** Info: camino nominal (requests, presencia WS). */
export function logInfo(
	requestId: string | undefined,
	evento: string,
	campos: Record<string, unknown> = {}
): void {
	emitir('info', requestId, evento, campos);
}

/** Warn: degradado recuperable (rate-limit, heartbeat perdido). */
export function logWarn(
	requestId: string | undefined,
	evento: string,
	campos: Record<string, unknown> = {}
): void {
	emitir('warn', requestId, evento, campos);
}

/** Error: fallo interno (5xx, broadcast roto). */
export function logError(
	requestId: string | undefined,
	evento: string,
	campos: Record<string, unknown> = {}
): void {
	emitir('error', requestId, evento, campos);
}

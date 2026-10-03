// TYPE: Functional
// ROLE: Idempotencia del alta — clave por intento de formulario.
// RESPONSIBILITY: Generar uuid v4 y armar el header Idempotency-Key.
// MAIN OPERATION: nuevaClave, cabezaIdempotencia.

/** Genera un uuid v4 (crypto.randomUUID con fallback a Math.random). */
export const nuevaKey = (): string => {
	if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
		return crypto.randomUUID();
	}
	const b = (): string =>
		Math.floor(Math.random() * 0xffffffff)
			.toString(16)
			.padStart(8, '0');
	const r = b() + b();
	return `${r.slice(0, 8)}-${r.slice(8, 12)}-4${r.slice(13, 16)}-${((parseInt(r[16], 16) & 0x3) | 0x8).toString(16)}${r.slice(17, 20)}-${r.slice(20, 32)}`;
}

/**
 * Arma el header de idempotencia; clave vacía = sin header.
 * @param key - Clave del intento de alta.
 * @returns Headers con Idempotency-Key o vacío.
 */
/** Símbolo exportado `cabezaIdempotencia`. */
export const cabezaIdempotencia = (key: string | null | undefined): Record<string, string> => {
	const k = (key ?? '').trim();
	return k ? { 'Idempotency-Key': k } : {};
}

// TYPE: Functional
// ROLE: Lógica pura de las 6 celdas de /verify (testeable sin Svelte).
// RESPONSIBILITY: Repartir pegado, validar 6 dígitos y formatear countdown.
// MAIN OPERATION: repartirPegado, codigoCompleto, formatoTiempo — puras.

/** Reparte un pegado en 6 celdas; null si no trae 6 dígitos. */
export const repartirPegado = (texto: string): string[] | null => {
	const t = texto.replace(/\D/g, '').slice(0, 6);
	return t.length === 6 ? t.split('') : null;
}

/** True si los 6 dígitos están completos. */
export const codigoCompleto = (digitos: string[]): boolean => {
	return digitos.length === 6 && digitos.every((d) => /^\d$/.test(d));
}

/** Índice a enfocar tras Backspace en celda vacía; -1 si no retrocede. */
export const focoTrasBackspace = (i: number, digitos: string[]): number => {
	return !digitos[i] && i > 0 ? i - 1 : -1;
}

/** mm:ss para el countdown de vencimiento. */
export const formatoTiempo = (s: number): string => {
	const n = Math.max(0, Math.floor(s));
	return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
}

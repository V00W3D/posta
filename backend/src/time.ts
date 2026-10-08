// TYPE: Functional
// ROLE: Reloj del backend (única fuente de "ahora" en lógica).
// RESPONSIBILITY: Exponer nowMs/nowDate; la DB sigue poniendo sus propios
// defaultNow() (DDL, no lógica). El clock se vuelve inyectable con la
// primera suite (hoy sería código muerto: knip + D1 lo prohíben).
// MAIN OPERATION: nowMs() ms desde época; nowDate() fecha actual.

/**
 * Ahora en ms desde época.
 * @returns Ms actuales. @example nowMs()
 */
export const nowMs = (): number => {
	return Date.now();
};

/**
 * Ahora como Date.
 * @returns Fecha actual. @example nowDate()
 */
export const nowDate = (): Date => {
	return new Date();
};

/**
 * Ms desde época de un Date/ISO/epoch (único parseo fecha→ms).
 * @param value Fecha, ISO o ms. @returns Ms desde época (NaN si inválido). @example msOf(row.expiresAt)
 */
export const msOf = (value: Date | string | number | null | undefined): number => {
	if (value == null) return NaN;
	if (typeof value === 'number') return value;
	return new Date(value).getTime();
};

// TYPE: Functional
// ROLE: Lógica pura del countdown de /verify (testeable sin Svelte).
// RESPONSIBILITY: Formatear el countdown de vencimiento/reenvío.
// MAIN OPERATION: formatoTiempo — pura.

/** mm:ss para el countdown de vencimiento. */
export const formatoTiempo = (s: number): string => {
	const n = Math.max(0, Math.floor(s));
	return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
}

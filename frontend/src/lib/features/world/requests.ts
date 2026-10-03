// TYPE: Functional
// ROLE: Lógica pura de solicitudes de seguimiento (UI-27).
// RESPONSIBILITY: Quitar una solicitud resuelta sin recargar.
// MAIN OPERATION: quitarResuelta — filtra el username y devuelve la lista nueva.

/** Quita el username resuelto (aceptado o rechazado); el total es length sin recargar. */
export const quitarResuelta = (pendientes: string[], username: string): string[] => {
	return pendientes.filter((u) => u !== username);
}

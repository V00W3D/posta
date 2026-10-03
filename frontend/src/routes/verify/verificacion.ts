// TYPE: Functional
// ROLE: Lógica pura de la pantalla /verify (UI-04), testeable sin Svelte.
// RESPONSIBILITY: Enmascarar destino y leer intentos restantes del error.
// MAIN OPERATION: enmascararEmail, enmascararTelefono, intentosDe — puras.

/** Muestra m***@dominio: primera letra + asteriscos, nunca el email completo. */
export const enmascararEmail = (email: string): string => {
	const [local, dominio] = email.split('@');
	if (!dominio || !local) return '***@***';
	const cabeza = local.charAt(0) || '*';
	return `${cabeza}***@${dominio}`;
}

/** Muestra solo los últimos 2 dígitos del teléfono. */
export const enmascararTelefono = (tel: string): string => {
	const digitos = tel.replace(/\D/g, '');
	if (digitos.length < 2) return '***';
	return `***${digitos.slice(-2)}`;
}

/** Lee "quedan N intentos" del mensaje del backend; null si no lo dice. */
export const intentosDe = (mensaje: string): number | null => {
	const m = mensaje.match(/(\d+)\s+intentos?/i);
	return m ? Number(m[1]) : null;
}

// TYPE: Functional
// ROLE: Lógica pura de la pantalla /verify (UI-04), testeable sin Svelte.
// RESPONSIBILITY: Enmascarar destino y leer intentos restantes del error.
// MAIN OPERATION: enmascararEmail, enmascararTelefono, intentosDe — puras.

/** Muestra m***@dominio: primera letra + asteriscos, nunca el email completo. */
export const maskEmail = (email: string): string => {
	const [localPart, domain] = email.split('@');
	if (!domain || !localPart) return '***@***';
	const head = localPart.charAt(0) || '*';
	return `${head}***@${domain}`;
}

/** Muestra solo los últimos 2 dígitos del teléfono. */
export const maskPhone = (phone: string): string => {
	const digits = phone.replace(/\D/g, '');
	if (digits.length < 2) return '***';
	return `***${digits.slice(-2)}`;
}

/** Lee "quedan N intentos" del mensaje del backend; null si no lo dice. */
export const intentosDe = (message: string): number | null => {
	const match = message.match(/(\d+)\s+intentos?/i);
	return match ? Number(match[1]) : null;
}

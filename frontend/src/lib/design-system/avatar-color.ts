/**
 * TYPE: Functional
 * ROLE: Color de avatar derivado del username (8 tintas, contraste AA)
 * RESPONSIBILITY: Mapear un username a una de 8 tintas apagadas
 * MAIN OPERATION: colorDeAvatar(username) → tinta hex
 */

import { AVATAR_TINTAS } from '$lib/design-system/tokens';

/** Paleta reexportada (fuente: tokens.ts, anti-hex DIS-03). */
export { AVATAR_TINTAS };

/**
 * Propósito: color estable por usuario sin guardar nada.
 * Decide: hash simple del username → índice de la paleta.
 * Si falla (vacío): devuelve la primera tinta.
 */
/** Símbolo exportado `colorDeAvatar`. */
export const colorDeAvatar = (username: string): string => {
	if (!username) return AVATAR_TINTAS[0];
	let h = 0;
	for (let i = 0; i < username.length; i++) {
		h = (h * 31 + username.charCodeAt(i)) >>> 0;
	}
	return AVATAR_TINTAS[h % AVATAR_TINTAS.length];
}

/** Iniciales (máx. 2 letras) desde un username o nombre. */
export const inicialesDe = (name: string): string => {
	const limpio = name.replace(/^@/, '').trim();
	if (!limpio) return '?';
	const partes = limpio.split(/[\s._-]+/).filter(Boolean);
	if (partes.length >= 2) return (partes[0][0] + partes[1][0]).toUpperCase();
	return limpio.slice(0, 2).toUpperCase();
}

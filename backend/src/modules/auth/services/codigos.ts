// TYPE: Functional
// ROLE: Códigos de un solo uso de auth (verificación y recovery por canales de mentira).
// RESPONSIBILITY: Generar el código de 6 dígitos y enmascarar destinos sin DB ni HTTP.
// MAIN OPERATION: codigo6 y enmascarar — puras, sin DB ni HTTP.

import { randomInt } from 'node:crypto';

export function codigo6(): string {
	return String(randomInt(100000, 1000000));
}

export function enmascarar(dest: string): string {
	const at = dest.indexOf('@');
	if (at >= 0) return `${dest[0] ?? ''}***@${dest.slice(at + 1)}`;
	return dest.length <= 4 ? '***' : `***${dest.slice(-4)}`;
}

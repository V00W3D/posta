/**
 * @module compartir
 * @description Enlace para compartir una posta fuera de la plataforma.
 *              Apunta al endpoint `/compartir/postas/:id` del backend, que
 *              sirve la tarjeta Open Graph y redirige al cliente.
 *
 * @example
 * ```ts
 * import { urlDeCompartir } from '$lib/features/postas/compartir';
 * const url = urlDeCompartir(posta.id);
 * ```
 */

import { BASE_URL } from '$lib/core/http';

/** Arma el enlace compartible de una posta (el que genera la vista previa al pegarlo). */
export const urlDeCompartir = (id: string, base: string = BASE_URL): string => {
	return `${base.replace(/\/+$/, '')}/compartir/postas/${id}`;
}

/** Copia un texto al portapapeles, con fallback para navegadores sin Clipboard API. */
export const copiarAlPortapapeles = async (texto: string): Promise<boolean> => {
	try {
		await navigator.clipboard.writeText(texto);
		return true;
	} catch {
		const area = document.createElement('textarea');
		area.value = texto;
		area.setAttribute('readonly', '');
		area.style.position = 'fixed';
		area.style.opacity = '0';
		document.body.appendChild(area);
		area.select();
		let ok = false;
		try {
			ok = document.execCommand('copy');
		} catch {
			ok = false;
		}
		area.remove();
		return ok;
	}
}

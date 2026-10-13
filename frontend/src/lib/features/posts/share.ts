// TYPE: Functional
// ROLE: ver marcador original abajo.
// RESPONSIBILITY: extraído de logic.ts (R4: un archivo por responsabilidad).
import {BASE_URL, http} from '$lib/core/http';

/**
 * @module compartir
 * @description Enlace para compartir una posta fuera de la plataforma.
 *              Apunta al endpoint `/compartir/postas/:id` del backend, que
 *              sirve la tarjeta Open Graph y redirige al cliente.
 *
 * @example
 * ```ts
 * import {shareUrl} from './share';
 * const url = shareUrl(posta.id);
 * ```
 */


/** Arma el enlace compartible de una posta (el que genera la vista previa al pegarlo). */
export const shareUrl = (id: string, base: string = BASE_URL): string => {
	return `${base.replace(/\/+$/, '')}/compartir/postas/${id}`;
}

/** Copia un texto al portapapeles, con fallback para navegadores sin Clipboard API. */
export const copiarAlPortapapeles = async (text: string): Promise<boolean> => {
	try {
		await navigator.clipboard.writeText(text);
		return true;
	} catch {
		const area = document.createElement('textarea');
		area.value = text;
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

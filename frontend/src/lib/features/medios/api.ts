// TYPE: Functional
// ROLE: API de medios del frontend: subida multipart a POST /medios.
// RESPONSIBILITY: Subir un archivo y devolver {id, url, url_mini}.
// MAIN OPERATION: subirMedio envía el FormData con credentials.
import { apiError, BASE_URL } from '$lib/nucleo/http';
import { Rutas } from '$lib/nucleo/rutas';
import { caida } from '$lib/voz/messages';

/** Símbolo exportado `MedioSubido`. */
export type MedioSubido = {
	id: string;
	url: string;
	url_mini: string;
	ancho: number;
	alto: number;
	bytes: number;
}

// Propósito: sube el archivo con FormData (el navegador pone el boundary;
// no se fuerza Content-Type). Misma cookie y 401 que el resto.
/** Símbolo exportado `subirMedio`. */
export const subirMedio = async (archivo: File): Promise<MedioSubido> => {
	const form = new FormData();
	form.append('archivo', archivo);
	let res: Response;
	try {
		res = await fetch(`${BASE_URL}${Rutas.UploadMedia.path()}`, { method: 'POST', body: form, credentials: 'include' });
	} catch {
		throw apiError(caida('conectar con el servidor'), 0);
	}
	if (!res.ok) {
		let message = `Error del servidor (${res.status})`;
		try {
			const body = (await res.json()) as { error?: { message?: string } };
			if (body?.error?.message) message = body.error.message;
		} catch {
			// Sin JSON: queda el mensaje genérico.
		}
		throw apiError(message, res.status);
	}
	return (await res.json()) as MedioSubido;
}

// URL absoluta para mostrar una foto propia o externa (la relativa cuelga de la API).
/** Símbolo exportado `displayablePhotoUrl`. */
export const displayablePhotoUrl = (url: string | null | undefined): string | null => {
	if (!url) return null;
	const t = url.trim();
	if (!t) return null;
	if (t.startsWith('/')) return `${BASE_URL}${t}`;
	return t;
}

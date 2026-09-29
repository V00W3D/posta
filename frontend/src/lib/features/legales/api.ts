// TYPE: Functional
// ROLE: API de la feature legales — objetos delgados sobre core/http.
// RESPONSIBILITY: Solo mapear endpoint → función tipada (docs públicos + aceptación).
// MAIN OPERATION: legalesApi (doc, aceptar).

import { http } from '$lib/core/http';

/** Documento legal tal cual lo sirve el backend (fuente única versionada). */
export interface DocLegal {
	version: string;
	vigencia: string;
	aviso: string;
	titulo: string;
	cuerpo: string;
}

/** Docs públicos + aceptación de la versión vigente (LEG-01). */
export const legalesApi = {
	/** Baja un doc legal público (sin sesión): terminos | privacidad | normas. */
	doc: (clave: 'terminos' | 'privacidad' | 'normas'): Promise<DocLegal> =>
		http.get<DocLegal>(`/${clave}`),

	/** Acepta la versión vigente (con sesión): guarda terminos_version+at. */
	aceptar: (): Promise<{ aceptado: boolean; version: string }> =>
		http.post<{ aceptado: boolean; version: string }>('/me/terminos', {
			acepta_terminos: true,
			mayor_13: true
		})
};

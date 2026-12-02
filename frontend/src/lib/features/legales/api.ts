// TYPE: Functional
// ROLE: API de la feature legales — objetos delgados sobre core/http.
// RESPONSIBILITY: Solo mapear endpoint → función tipada (docs públicos + aceptación).
// MAIN OPERATION: legalesApi (doc, aceptar).

import { http } from '$lib/nucleo/http';
import { Rutas } from '$lib/nucleo/rutas';

/** Documento legal tal cual lo sirve el backend (fuente única versionada). */
export type DocLegal = {
	version: string;
	vigencia: string;
	aviso: string;
	titulo: string;
	cuerpo: string;
}

/** Docs públicos + aceptación de la versión vigente (LEG-01). */
export const legalesApi = {
	/** Baja un doc legal público (sin sesión): terminos | privacidad | normas. */
	doc: (key: 'terminos' | 'privacidad' | 'normas'): Promise<DocLegal> =>
		http.get<DocLegal>(key === 'terminos' ? Rutas.GetTerms.path() : key === 'privacidad' ? Rutas.GetPrivacy.path() : Rutas.GetRules.path()),

	/** Acepta la versión vigente (con sesión): guarda terminos_version+at. */
	aceptar: (): Promise<{ aceptado: boolean; version: string }> =>
		http.post<{ aceptado: boolean; version: string }>(Rutas.AcceptTerms.path(), {
			acepta_terminos: true,
			mayor_13: true
		})
};

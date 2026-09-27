// TYPE: Functional
// ROLE: API de la feature agente — objetos delgados sobre core/http.
// RESPONSIBILITY: Solo mapear endpoint → función tipada de borradores y voz.
//                  Base URL, auth y errores viven en lib/core/http.ts.
//                  Los tipos espejan el contrato del backend (borradores/contracts.rs).
// MAIN OPERATION: agenteApi, vozApi.

import { http } from '$lib/core/http';
import { cabezaIdempotencia } from '$lib/features/postas/idempotencia';
import type { Posta } from '$lib/domain/posta';

/** Vista previa del borrador: lo que se publicaría si está completo. */
export interface BorradorVistaPrevia {
	titulo: string;
	cuerpo: string;
	categoria: string;
	items: Record<string, string>;
	faltante: string[];
}

/** Respuesta de crear y de cada turno: id, respuesta del agente y previa. */
export interface BorradorOutput {
	borrador_id: string;
	respuesta: string;
	vista_previa: BorradorVistaPrevia;
	completa: boolean;
}

/** Respuesta del descarte: confirma que el borrador quedó descartado. */
export interface DescarteOutput {
	borrador_id: string;
	estado: string;
}

/** Conversación de borradores sobre core/http (requiere sesión). */
export const agenteApi = {
	/** Abre un borrador con el primer texto (201). */
	abrir: (texto: string): Promise<BorradorOutput> =>
		http.post<BorradorOutput>('/borradores', { texto }),

	/** Suma un turno al borrador (200 con la previa actualizada). */
	turno: (id: string, texto: string): Promise<BorradorOutput> =>
		http.post<BorradorOutput>(`/borradores/${id}/turno`, { texto }),

	/** Publica el borrador como posta (201; 400 si todavía falta algo; clave = Idempotency-Key). */
	publicar: (id: string, clave?: string): Promise<Posta> =>
		http.post<Posta>(`/borradores/${id}/publicar`, undefined, {
			headers: cabezaIdempotencia(clave)
		}),

	/** Descarta el borrador (200). */
	descartar: (id: string): Promise<DescarteOutput> => http.del<DescarteOutput>(`/borradores/${id}`)
};

/** Salida de POST /voz/transcribir: texto en español + duración. */
export interface TranscribirOutput {
	texto: string;
	duracion_secs: number;
}

/**
 * Voz sobre core/http (`postRaw`: el WAV viaja como bytes `audio/wav`,
 * no JSON; base, auth y 401 centralizados en `http`).
 */
export const vozApi = {
	/** Transcribe un audio WAV a texto (200; 413 si pasa los 10 MB). */
	transcribir: (wav: Blob): Promise<TranscribirOutput> =>
		http.postRaw<TranscribirOutput>('/voz/transcribir', wav, 'audio/wav')
};

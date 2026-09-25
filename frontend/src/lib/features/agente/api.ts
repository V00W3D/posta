// TYPE: Functional
// ROLE: API de la feature agente — objetos delgados sobre core/http.
// RESPONSIBILITY: Solo mapear endpoint → función tipada de borradores y voz.
//                  Base URL, auth y errores viven en lib/core/http.ts.
//                  Los tipos espejan el contrato del backend (borradores/contracts.rs).
// MAIN OPERATION: agenteApi, vozApi.

import { http, BASE_URL } from '$lib/core/http';
import { session } from '$lib/stores/session.svelte';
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

	/** Publica el borrador como posta (201; 400 si todavía falta algo). */
	publicar: (id: string): Promise<Posta> =>
		http.post<Posta>(`/borradores/${id}/publicar`),

	/** Descarta el borrador (200). */
	descartar: (id: string): Promise<DescarteOutput> =>
		http.del<DescarteOutput>(`/borradores/${id}`)
};

/** Salida de POST /voz/transcribir: texto en español + duración. */
export interface TranscribirOutput {
	texto: string;
	duracion_secs: number;
}

/**
 * Voz sobre fetch crudo (el WAV viaja como bytes `audio/wav`, no JSON,
 * por eso no pasa por `http.post`; la base y el Bearer salen de los
 * mismos lugares que usa `http`).
 */
export const vozApi = {
	/** Transcribe un audio WAV a texto (200; 413 si pasa los 10 MB). */
	transcribir: async (wav: Blob): Promise<TranscribirOutput> => {
		const auth = session.authHeaders();
		const headers: Record<string, string> = { 'Content-Type': 'audio/wav' };
		if (auth.token) headers['Authorization'] = `Bearer ${auth.token}`;
		else if (auth.devUserId) headers['X-Dev-User'] = auth.devUserId;
		const res = await fetch(`${BASE_URL}/voz/transcribir`, {
			method: 'POST',
			headers,
			body: wav
		});
		if (!res.ok) {
			let message = `Error del servidor (${res.status})`;
			try {
				const body = (await res.json()) as { error?: { message?: string } | string };
				const err = body?.error;
				if (typeof err === 'string') message = err;
				else if (err?.message) message = err.message;
			} catch {
				// Sin JSON: queda el mensaje genérico.
			}
			const { ApiError } = await import('$lib/core/http');
			throw new ApiError(message, res.status);
		}
		return (await res.json()) as TranscribirOutput;
	}
};

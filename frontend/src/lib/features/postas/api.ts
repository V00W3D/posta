// TYPE: Functional
// ROLE: API de la feature postas — objetos delgados sobre core/http.
// RESPONSIBILITY: Solo mapear endpoint → función tipada. Base URL, auth,
//                  errores y unwrap de `{data}` viven en lib/core/http.ts.
//                  Los tipos viven en lib/domain/posta.ts.
// MAIN OPERATION: postasApi, categoriasApi, zonaApi.

import { http } from '$lib/core/http';
import { cabezaIdempotencia } from '$lib/features/postas/idempotencia';
import type {
	Posta,
	PostaInput,
	Categoria,
	Plantilla,
	VerificarZonaResult,
	Zona,
	PostaMensaje,
	CrearMensajeOutput
} from '$lib/domain/posta';

/** CRUD de postas sobre core/http (la entidad es posta; `postasApi`
 *  conserva el nombre histórico del módulo en el frontend). */
export const postasApi = {
	/** Lista las postas activas del feed. */
	listar: (): Promise<Posta[]> => http.get<Posta[]>('/postas'),

	/** Lee el detalle público de una posta (404 si no existe, borrada o expiró). */
	detalle: (id: string): Promise<Posta> => http.get<Posta>(`/postas/${id}`),

	/** Crea una posta (sesión en cookie posta_sid; clave = Idempotency-Key por intento). */
	crear: (input: PostaInput, clave?: string): Promise<Posta> =>
		http.post<Posta>('/postas', input, { headers: cabezaIdempotencia(clave) }),

	/** Resuelve un posta — idempotente en el backend. */
	resolver: (id: string): Promise<Posta> => http.patch<Posta>(`/postas/${id}/resolver`),

	/** Baja blanda — 200 idempotente. */
	borrar: (id: string): Promise<void> => http.del<void>(`/postas/${id}`),

	/** Edita la posta propia (autor o permiso de grupo; ajena 403). */
	editar: (id: string, cambios: Record<string, unknown>): Promise<Posta> =>
		http.patch<Posta>(`/postas/${id}`, cambios),

	/** Guarda una posta (201/200 idempotente; requiere sesión). */
	guardar: (id: string): Promise<void> => http.post<void>(`/postas/${id}/guardar`),

	/** Saca una posta de guardadas (204; requiere sesión). */
	desguardar: (id: string): Promise<void> => http.del<void>(`/postas/${id}/guardar`),

	/** Reporta una posta (201/200; motivo 1–200; requiere sesión). */
	reportar: (id: string, motivo: string): Promise<void> =>
		http.post<void>(`/postas/${id}/reportar`, { motivo })
};

/** Reportes únicos MOD-01: posta|perfil|grupo|mensaje con motivo de lista. */
export const reportesApi = {
	/** Reporta cualquier objeto (201 nuevo, 200 ya reportado; requiere sesión). */
	reportar: (
		objeto_tipo: 'posta' | 'perfil' | 'grupo' | 'mensaje',
		objeto_id: string,
		motivo: string,
		detalle?: string
	): Promise<void> =>
		http.post<void>('/reportes', { objeto_tipo, objeto_id, motivo, detalle })
};

/** Adhesiones por posta: toggles con sesión (sin sesión → /login). */
export const adhesionesApi = {
	/** Adhiere (201/200; `monto` solo para `ofrecer`). */
	adherir: (id: string, tipo: string, monto?: string): Promise<void> =>
		http.post<void>(`/postas/${id}/adherir`, monto ? { tipo, monto } : { tipo }),

	/** Saca la adhesión (204). */
	sacar: (id: string, tipo: string): Promise<void> =>
		http.del<void>(`/postas/${id}/adherir/${encodeURIComponent(tipo)}`)
};

/** Chat por posta: feed cronológico, alta con detecciones y encuentro. */
export const mensajesApi = {
	/** Lista los mensajes en orden cronológico (requiere sesión para escribir; leer tolera 401 sin expulsar). */
	listar: (id: string, limit = 50, offset = 0): Promise<PostaMensaje[]> =>
		http.get<PostaMensaje[]>(`/postas/${id}/mensajes?limit=${limit}&offset=${offset}`, {
			sinExpulsar: true
		}),

	/** Guarda un mensaje; responde el mensaje más las detecciones del lector. */
	crear: (id: string, cuerpo: string): Promise<CrearMensajeOutput> =>
		http.post<CrearMensajeOutput>(`/postas/${id}/mensajes`, { cuerpo }),

	/** Edita el propio mensaje dentro de los 15 minutos. */
	editar: (id: string, mensajeId: string, cuerpo: string): Promise<PostaMensaje> =>
		http.patch<PostaMensaje>(`/postas/${id}/mensajes/${mensajeId}`, { cuerpo }),

	/** Borra el propio mensaje (ajeno → 403). */
	borrar: (id: string, mensajeId: string): Promise<void> =>
		http.del<void>(`/postas/${id}/mensajes/${mensajeId}`),

	/** Fija el encuentro (lugar + cuándo); responde el mensaje de constancia. */
	encuentro: (id: string, lugar: string, cuando: string): Promise<PostaMensaje> =>
		http.post<PostaMensaje>(`/postas/${id}/encuentro`, { lugar, cuando })
};

/** Catálogo de categorías (fuente de verdad del backend). */
export const categoriasApi = {
	listar: (): Promise<Categoria[]> => http.get<Categoria[]>('/categorias')
};

/** Plantilla de una categoría: qué items estructurados pide el alta. */
export const plantillasApi = {
	/** Esquema de la categoría (404 si no tiene plantilla → texto libre). */
	porCategoria: (categoria: string): Promise<Plantilla> =>
		http.get<Plantilla>(`/plantillas/${categoria}`)
};

/** Catálogo de zonas: `code` es la clave corta que viaja en Posta.zone. */
export const zonasApi = {
	listar: (): Promise<Zona[]> => http.get<Zona[]>('/zonas')
};

/**
 * Verifica si un punto (lat, lng) cae dentro de una zona publicada.
 *
 * @param lat - Latitud del punto (-90 a 90).
 * @param lng - Longitud del punto (-180 a 180).
 * @param signal - AbortSignal opcional (cancela verificaciones viejas).
 * @returns Resultado con `{ dentro, zona }`.
 *
 * @example
 * ```ts
 * const r = await zonaApi.verificar(-26.8308, -65.2053);
 * if (r.dentro) console.log(`Dentro de: ${r.zona}`);
 * ```
 */
export const zonaApi = {
	verificar: (lat: number, lng: number, signal?: AbortSignal): Promise<VerificarZonaResult> =>
		http.get<VerificarZonaResult>('/zona/verificar', { query: { lat, lng }, signal })
};

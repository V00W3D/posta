// TYPE: Functional
// ROLE: API de la feature postas — objetos delgados sobre core/http.
// RESPONSIBILITY: Solo mapear endpoint → función tipada. Base URL, auth,
//                  errores y unwrap de `{data}` viven en lib/core/http.ts.
//                  Los tipos viven en lib/domain/post.ts.
// MAIN OPERATION: postasApi, categoriasApi, zonaApi.

import { http } from '$lib/core/http';
import { cabezaIdempotencia } from '$lib/features/posts/idempotencia';
import type {
	Post,
	PostInput,
	Category,
	Template,
	VerifyZoneResult,
	Zone,
	PostMessage,
	CreateMessageOutput
} from '$lib/domain/post';

/** CRUD de postas sobre core/http (la entidad es posta; `postasApi`
 *  conserva el nombre histórico del módulo en el frontend). */
export const postsApi = {
	/** Lista las postas activas del feed. */
	listar: (): Promise<Post[]> => http.get<Post[]>('/postas'),

	/** Lee el detalle público de una posta (404 si no existe, borrada o expiró). */
	detalle: (id: string): Promise<Post> => http.get<Post>(`/postas/${id}`),

	/** Crea una posta (sesión en cookie posta_sid; clave = Idempotency-Key por intento). */
	crear: (input: PostInput, key?: string): Promise<Post> =>
		http.post<Post>('/postas', input, { headers: cabezaIdempotencia(key) }),

	/** Resuelve un posta — idempotente en el backend. */
	resolver: (id: string): Promise<Post> => http.patch<Post>(`/postas/${id}/resolver`),

	/** Baja blanda — 200 idempotente. */
	borrar: (id: string): Promise<void> => http.del<void>(`/postas/${id}`),

	/** Edita la posta propia (autor o permiso de grupo; ajena 403). */
	editar: (id: string, cambios: Record<string, unknown>): Promise<Post> =>
		http.patch<Post>(`/postas/${id}`, cambios),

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
	adherir: (id: string, type: string, monto?: string): Promise<void> =>
		http.post<void>(`/postas/${id}/adherir`, monto ? { tipo: type, monto } : { tipo: type }),

	/** Saca la adhesión (204). */
	sacar: (id: string, type: string): Promise<void> =>
		http.del<void>(`/postas/${id}/adherir/${encodeURIComponent(type)}`)
};

/** Chat por posta: feed cronológico, alta con detecciones y encuentro. */
export const mensajesApi = {
	/** Lista los mensajes en orden cronológico (requiere sesión para escribir; leer tolera 401 sin expulsar). */
	listar: (id: string, limit = 50, offset = 0): Promise<PostMessage[]> =>
		http.get<PostMessage[]>(`/postas/${id}/mensajes?limit=${limit}&offset=${offset}`, {
			sinExpulsar: true
		}),

	/** Guarda un mensaje; responde el mensaje más las detecciones del lector. */
	crear: (id: string, cuerpo: string): Promise<CreateMessageOutput> =>
		http.post<CreateMessageOutput>(`/postas/${id}/mensajes`, { cuerpo }),

	/** Edita el propio mensaje dentro de los 15 minutos. */
	editar: (id: string, messageId: string, cuerpo: string): Promise<PostMessage> =>
		http.patch<PostMessage>(`/postas/${id}/mensajes/${messageId}`, { cuerpo }),

	/** Borra el propio mensaje (ajeno → 403). */
	borrar: (id: string, messageId: string): Promise<void> =>
		http.del<void>(`/postas/${id}/mensajes/${messageId}`),

	/** Fija el encuentro (lugar + cuándo); responde el mensaje de constancia. */
	encuentro: (id: string, lugar: string, cuando: string): Promise<PostMessage> =>
		http.post<PostMessage>(`/postas/${id}/encuentro`, { lugar, cuando })
};

/** Catálogo de categorías (fuente de verdad del backend). */
export const categoriasApi = {
	listar: (): Promise<Category[]> => http.get<Category[]>('/categorias')
};

/** Template de una categoría: qué items estructurados pide el alta. */
export const plantillasApi = {
	/** Esquema de la categoría (404 si no tiene plantilla → texto libre). */
	byCategory: (category: string): Promise<Template> =>
		http.get<Template>(`/plantillas/${category}`)
};

/** Catálogo de zonas: `code` es la clave corta que viaja en Posta.zone. */
export const zonasApi = {
	listar: (): Promise<Zone[]> => http.get<Zone[]>('/zonas')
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
/** Símbolo exportado `zonaApi`. */
export const zonaApi = {
	verificar: (lat: number, lng: number, signal?: AbortSignal): Promise<VerifyZoneResult> =>
		http.get<VerifyZoneResult>('/zona/verificar', { query: { lat, lng }, signal })
};

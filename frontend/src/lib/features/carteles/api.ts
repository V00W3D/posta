// TYPE: Functional
// ROLE: Cliente HTTP del frontend hacia la API de carteles de Posta (http://127.0.0.1:8080).
// RESPONSIBILITY: Listar y crear carteles tipando el JSON de CartelOut y traduciendo errores del backend a Error.
// MAIN OPERATION: listarCarteles() y crearCartel(input) contra /carteles.

export const API_BASE_URL = 'http://127.0.0.1:8080';

// Identidad temporal del dueño mientras no exista auth: se envía como header X-Dev-User.
// Se reemplazará por el token de sesión cuando exista autenticación.
export const DEV_USER_ID = '85db5954-07eb-4049-9910-c1f5fab73771';

// Catálogo de categorías — fuente de verdad en el backend (GET /categorias).
// El frontend NO hardcodea la lista: se carga una vez y se guarda en
// stores/categorias.svelte.ts. `slug` es la clave estable de negocio que viaja
// en Cartel.categoria / CartelInput.categoria.
export interface Categoria {
	id: string;
	slug: string;
	label_es: string;
	label_en: string;
	accent_hex: string;
	icon: string;
	sort_order: number;
}

export const REGLAS_RESOLUCION = ['consenso', 'claim', 'expira'] as const;
export type ReglaResolucion = (typeof REGLAS_RESOLUCION)[number];

export interface Cartel {
	id: string;
	author_id: string;
	author_username: string;
	/** Slug de categoría del catálogo de /categorias (fuente de verdad). */
	categoria: string;
	titulo: string;
	cuerpo: string;
	tag: string | null;
	lat: number | null;
	lng: number | null;
	zone: string | null;
	regla_resolucion: ReglaResolucion;
	resolved: boolean;
	created_at: string;
	expires_at: string;
}

export interface CartelInput {
	/** Slug de categoría del catálogo de /categorias. */
	categoria: string;
	titulo: string;
	cuerpo?: string;
	tag?: string;
	zone?: string;
	lat?: number;
	lng?: number;
	regla_resolucion?: ReglaResolucion;
}

async function pedir(path: string, init?: RequestInit): Promise<Response> {
	try {
		return await fetch(`${API_BASE_URL}${path}`, init);
	} catch {
		throw new Error('No se pudo conectar con el servidor');
	}
}

async function manejarRespuesta<T>(res: Response): Promise<T> {
	if (!res.ok) {
		let message = `Error del servidor (${res.status})`;
		try {
			const body = (await res.json()) as { error?: { message?: string } };
			if (body?.error?.message) message = body.error.message;
		} catch {
			// No llegó JSON: se usa el mensaje genérico.
		}
		throw new Error(message);
	}
	// 204 No Content (p. ej. DELETE) no tiene cuerpo que parsear.
	if (res.status === 204) return undefined as T;
	return (await res.json()) as T;
}

export async function listarCategorias(): Promise<Categoria[]> {
	const res = await pedir('/categorias');
	const body = await manejarRespuesta<{ data: Categoria[] }>(res);
	return body.data;
}

export async function listarCarteles(): Promise<Cartel[]> {
	const res = await pedir('/carteles');
	const body = await manejarRespuesta<{ data: Cartel[] }>(res);
	return body.data;
}

export async function crearCartel(input: CartelInput): Promise<Cartel> {
	const res = await pedir('/carteles', {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			'X-Dev-User': DEV_USER_ID
		},
		body: JSON.stringify(input)
	});
	const body = await manejarRespuesta<{ data: Cartel }>(res);
	return body.data;
}

/** Resuelve un cartel (PATCH /carteles/:id/resolver) — idempotente en el backend. */
export async function resolverCartel(id: string): Promise<Cartel> {
	const res = await pedir(`/carteles/${id}/resolver`, {
		method: 'PATCH',
		headers: { 'X-Dev-User': DEV_USER_ID }
	});
	const body = await manejarRespuesta<{ data: Cartel }>(res);
	return body.data;
}

/** Baja blanda de un cartel (DELETE /carteles/:id) — 204 sin cuerpo. */
export async function borrarCartel(id: string): Promise<void> {
	const res = await pedir(`/carteles/${id}`, {
		method: 'DELETE',
		headers: { 'X-Dev-User': DEV_USER_ID }
	});
	await manejarRespuesta<void>(res);
}

/** Resultado de verificación de zona para un punto geográfico. */
export interface VerificarZonaResult {
	/** `true` si el punto cae dentro de una zona publicada. */
	dentro: boolean;
	/** Nombre de la zona que contiene el punto, o `null` si está fuera. */
	zona: string | null;
}

/**
 * Verifica si un punto (lat, lng) cae dentro de una zona publicada.
 *
 * @param lat - Latitud del punto (-90 a 90).
 * @param lng - Longitud del punto (-180 a 180).
 * @returns Resultado con `{ dentro, zona }`.
 * @throws {Error} Si el servidor responde con error o los parámetros son inválidos.
 *
 * @example
 * ```ts
 * const r = await verificarZona(-26.8308, -65.2053);
 * if (r.dentro) console.log(`Dentro de: ${r.zona}`);
 * ```
 */
export async function verificarZona(lat: number, lng: number): Promise<VerificarZonaResult> {
	const res = await pedir(`/zona/verificar?lat=${lat}&lng=${lng}`);
	const body = await manejarRespuesta<{ data: VerificarZonaResult }>(res);
	return body.data;
}
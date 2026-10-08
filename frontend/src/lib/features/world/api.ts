// TYPE: Functional
// ROLE: API de la feature world — feed global y perfil propio.
// RESPONSIBILITY: Solo mapear endpoint → función tipada. Base URL, auth,
//                  errores y unwrap de `{data}` viven en lib/core/http.ts.
// MAIN OPERATION: worldApi (feed, atributos, grupos, sugerencias).

import { http } from '$lib/core/http';
import type { Post } from '$lib/domain/post';
import type { AttributeEdit } from '$lib/features/world/attributes';

/** Cuenta sugerida para seguir (GET /suggestions/cuentas). */
export type AccountSuggestion = {
	username: string;
	photo_url: string | null;
	bio: string | null;
	reason: string;
}

/** Perfil público de un usuario (GET /usuarios/:username/perfil). */
/** Vínculo completo con un usuario (REL-01). */
/** Símbolo exportado `Tie`. */
export type Tie = {
	estado: string;
	cercano: boolean;
	reves: string;
	admiracion: 'nada' | 'seguidor' | 'admirador' | 'fanatico';
	suAdmiracion: 'nada' | 'seguidor' | 'admirador' | 'fanatico';
	lazo: 'nada' | 'amigos' | 'mejores' | 'pareja';
	amistad: 'nada' | 'pendiente' | 'amigos';
	pidenAmistad: boolean;
	best: 'nada' | 'pendiente' | 'mejores';
	askBest: boolean;
	pareja: 'nada' | 'pendiente' | 'pareja';
	askPartner: boolean;
};

/** Perfil público de un usuario. */
/** Símbolo exportado `PerfilPublico`. */
export type PerfilPublico = {
	user_id: string;
	username: string;
	nombre?: string | null;
	foto_url: string | null;
	bio: string | null;
	atributos: Array<{ clave: string; valor: string }>;
	tipo_cuenta?: 'persona' | 'empresa' | string | null;
	alta?: string | null;
	email_verificado?: boolean;
	telefono_verificado?: boolean;
	privado?: boolean;
	visibilidad?: string | null;
	n_seguidores?: number;
	n_seguidos?: number;
	reputacion?: Array<{ rubro: string; bien: number; mal: number }>;
}

/** Renglón de seguidores/seguidos (perfil público recortado). */
export type RenglonRed = {
	username: string;
	foto_url: string | null;
	bio: string | null;
	tipo_cuenta: string;
}

/** Un atributo del perfil (GET/PUT /cuenta/atributos). */
export type Attribute = {
	clave: string;
	valor: string;
	visible: boolean;
}
/** Cliente de la feature world: feed, guardados y datos propios. */
export const worldApi = {
	/** Feed global paginado vía buscarPostas (filtros + orden nuevas|vencen-pronto).
	 *  Sin total en body: hay más mientras el lote venga lleno. */
	feed: (
		limit = 20,
		offset = 0,
		filters?: {
			/** PROP: propiedad del post (reemplaza a categoria). */
			prop?: string;
			q?: string;
			autor?: string;
			grupo?: string;
			desde?: string;
			hasta?: string;
			atributo_key?: string;
			atributo_valor?: string;
			orden?: 'nuevas' | 'vencen-pronto';
			origen?: 'siguiendo';
		}
	): Promise<Post[]> =>
		http.get<Post[]>('/feed', {
			query: { limit, offset, ...filters }
		}),

	/** Mis guardadas, paginadas igual que el feed (requiere sesión). */
	guardados: (limit = 20, offset = 0): Promise<Post[]> =>
		http.get<Post[]>('/cuenta/guardados', { query: { limit, offset } }),

	/** Mis datos (todos, incluidos privados; requiere sesión). */
	myAttributes: (): Promise<Attribute[]> => http.get<Attribute[]>('/cuenta/atributos'),

	/** Reemplaza mis datos con el set completo (máx 20, 1–30 c/u). */
	saveAttributes: (atributos: AttributeEdit[]): Promise<Attribute[]> =>
		http.put<Attribute[]>('/cuenta/atributos', { atributos }),

	/** Crea o edita un dato propio por clave (ruta canónica PERF-04). */
	guardarAtributo: (key: string, value: string, visible?: boolean): Promise<Attribute> =>
		http.put<Attribute>(`/me/atributos/${encodeURIComponent(key)}`, { valor: value, ...(visible === undefined ? {} : { visible }) }),

	/** Quita un dato propio por clave (idempotente, inexistente → 200). */
	quitarAtributo: (key: string): Promise<{ ok: true }> =>
		http.del<{ ok: true }>(`/me/atributos/${encodeURIComponent(key)}`),

	/** Cambia la visibilidad de un dato propio sin reenviar el valor (ruta canónica PERF-05). */
	cambiarVisibilidadAtributo: (key: string, visible: boolean): Promise<Attribute> =>
		http.patch<Attribute>(`/me/atributos/${encodeURIComponent(key)}/visibilidad`, { visible }),

	/** Mi foto de perfil (URL http/https externa; vacía la borra). */
	myPhoto: (): Promise<{ foto_url: string | null }> =>
		http.get<{ foto_url: string | null }>('/cuenta/foto').catch(() => ({ foto_url: null })),

	/** Cambia mi foto de perfil (requiere sesión). */
	savePhoto: (foto_url: string): Promise<{ foto_url: string | null }> =>
		http.patch<{ foto_url: string | null }>('/cuenta/foto', { foto_url }),

	/** Mi bio (requiere sesión; null = sin bio). */
	miBio: (): Promise<{ bio: string | null }> =>
		http.get<{ bio: string | null }>('/cuenta/bio').catch(() => ({ bio: null })),

	/** Cambia mi bio (máx 280; vacía la borra; requiere sesión). */
	saveBio: (bio: string): Promise<{ bio: string | null }> =>
		http.patch<{ bio: string | null }>('/cuenta/bio', { bio }),

	/** Mis nombres (requiere sesión). */
	misNames: (): Promise<{ first_name: string; middle_names: string[]; last_names: string[] }> =>
		http.get<{ first_name: string; middle_names: string[]; last_names: string[] }>('/cuenta/nombres'),

	/** Cambia mis nombres (requiere sesión). */
	guardarNames: (n: { first_name: string; middle_names: string[]; last_names: string[] }): Promise<unknown> =>
		http.patch('/cuenta/nombres', n),

	/** Perfil público de un usuario (foto y visibles). */
	perfilDe: (username: string): Promise<PerfilPublico> =>
		http.get<PerfilPublico>(`/usuarios/${encodeURIComponent(username)}/perfil`),

	/** Estado de mi vínculo con un usuario (REL-01: sigue + admiración + lazo + pareja). */
	vinculoDe: (username: string): Promise<Tie> =>
		http.get<Tie>(`/usuarios/${encodeURIComponent(username)}/vinculo`),

	/** Seguir a un usuario (idempotente; 201 nuevo, 200 ya seguido). */
	seguirA: (username: string): Promise<Tie> =>
		http.post<Tie>(`/usuarios/${encodeURIComponent(username)}/seguir`, {}),

	/** Dejar de seguir (idempotente, 204). */
	dejarDeSeguir: (username: string): Promise<void> =>
		http.del(`/usuarios/${encodeURIComponent(username)}/seguir`),

	/** Datos visibles de un usuario (para su perfil). */
	atributosDe: (username: string): Promise<Attribute[]> =>
		http.get<Attribute[]>(`/usuarios/${encodeURIComponent(username)}/atributos`),

	/** Cuentas afines para seguir (requiere sesión; sin sesión → []). */
	sugerencias: (): Promise<AccountSuggestion[]> =>
		http.get<{ suggestions: AccountSuggestion[] }>('/suggestions/cuentas', { sinExpulsar: true })
			.then((r) => r.suggestions ?? [])
			.catch(() => []),

	/** Crear un grupo (requiere sesión; 201 con el slug). */
	crearGrupo: (input: {
		slug: string;
		nombre: string;
		bio?: string;
		foto_url?: string;
		tipo?: string;
		visibilidad?: string;
	}): Promise<{ slug: string }> => http.post<{ slug: string }>('/grupos', input),

	/** Grupo público por slug (reusa la vista de perfil). */
	groupOf: (slug: string): Promise<PerfilPublico & { id?: string; slug: string; nombre: string; tipo?: string; visibilidad?: string }> =>
		http.get(`/grupos/${encodeURIComponent(slug)}`),

	/** Mis grupos activos (selector de audiencia grupal). */
	misGrupos: (): Promise<{ slug: string; nombre: string; foto: string | null }[]> =>
		http.get<{ slug: string; nombre: string; foto: string | null }[]>('/grupos/mios'),

	/** Mi vínculo con el grupo (requiere sesión; null = sin vínculo). */
	membresiaDe: (slug: string): Promise<{ membresia: { rol: string; estado: string } | null }> =>
		http.get(`/grupos/${encodeURIComponent(slug)}/membresia`),

	/** Pedir entrar al grupo (requiere sesión). */
	solicitarGrupo: (slug: string): Promise<{ ok: true }> =>
		http.post(`/grupos/${encodeURIComponent(slug)}/solicitar`, {}),

	/** Salir del grupo (requiere sesión). */
	salirGrupo: (slug: string): Promise<{ ok: true }> =>
		http.del(`/grupos/${encodeURIComponent(slug)}/salir`),

	/** Miembros del grupo (solo gestores). */
	miembrosDe: (slug: string): Promise<Array<{ username: string; rol: string; estado: string }>> =>
		http.get(`/grupos/${encodeURIComponent(slug)}/miembros`),

	/** Invitar por username (solo gestores). */
	invitarA: (slug: string, username: string): Promise<{ ok: true }> =>
		http.post(`/grupos/${encodeURIComponent(slug)}/invitar`, { username }),

	/** Aceptar mi propia invitación (sin username). */
	aceptarInvitacion: (slug: string): Promise<{ ok: true }> =>
		http.post(`/grupos/${encodeURIComponent(slug)}/aceptar`, {}),

	/** Aceptar solicitud o invitación por username (solo gestores). */
	aceptarA: (slug: string, username: string): Promise<{ ok: true }> =>
		http.post(`/grupos/${encodeURIComponent(slug)}/aceptar`, { username }),

	/** Rechazar solicitud o invitación por username (solo gestores). */
	rechazarA: (slug: string, username: string): Promise<{ ok: true }> =>
		http.post(`/grupos/${encodeURIComponent(slug)}/rechazar`, { username }),

	/** Quitar miembro activo por username (solo gestores). */
	quitarDe: (slug: string, username: string): Promise<{ ok: true }> =>
		http.del(`/grupos/${encodeURIComponent(slug)}/miembros/${encodeURIComponent(username)}`),

	/** Cambiar rol de un miembro (solo gestores; owner solo lo da un owner). */
	rolDe: (slug: string, username: string, rol: string): Promise<{ ok: true }> =>
		http.patch(`/grupos/${encodeURIComponent(slug)}/miembros/${encodeURIComponent(username)}`, { rol }),

	/** Transferir la propiedad a un miembro (solo el dueño). */
	transferirGrupo: (slug: string, username: string): Promise<{ ok: true }> =>
		http.post(`/grupos/${encodeURIComponent(slug)}/transferir`, { username }),

	/** Cambiar la foto del grupo (solo gestores; acepta URL externa o propia). */
	fotoGrupo: (slug: string, foto_url: string): Promise<{ ok: true }> =>
		http.patch(`/grupos/${encodeURIComponent(slug)}`, { foto_url }),

	/** Editar datos del grupo (solo gestores; nombre, bio, visibilidad). */
	editarGrupo: (
		slug: string,
		input: { nombre?: string; bio?: string; visibilidad?: string; foto_url?: string }
	): Promise<{ ok: true }> => http.patch(`/grupos/${encodeURIComponent(slug)}`, input),

	/** Dar de baja el grupo (solo el fundador). */
	bajaGrupo: (slug: string): Promise<{ ok: true }> =>
		http.del(`/grupos/${encodeURIComponent(slug)}`),

	/** Bloquear a un usuario (borra sigue+cercano ambos sentidos; sin notificar). */
	bloquearA: (username: string): Promise<{ estado: string }> =>
		http.post<{ estado: string }>(`/usuarios/${encodeURIComponent(username)}/bloquear`, {}),

	/** Desbloquear (idempotente, 204). */
	desbloquearA: (username: string): Promise<void> =>
		http.del(`/usuarios/${encodeURIComponent(username)}/bloquear`),

	/** Silenciar (oculta sus postas y avisos solo para mí). */
	silenciarA: (username: string): Promise<{ estado: string }> =>
		http.post<{ estado: string }>(`/usuarios/${encodeURIComponent(username)}/silenciar`, {}),

	/** Dejar de silenciar (idempotente, 204). */
	desilenciarA: (username: string): Promise<void> =>
		http.del(`/usuarios/${encodeURIComponent(username)}/silenciar`),

	/** Mi lista de bloqueados (requiere sesión). */
	misBloqueados: (): Promise<Array<{ username: string }>> =>
		http.get<Array<{ username: string }>>('/cuenta/bloqueados'),

	/** Mi lista de silenciados (requiere sesión). */
	misSilenciados: (): Promise<Array<{ username: string }>> =>
		http.get<Array<{ username: string }>>('/cuenta/silenciados'),

	/** Seguidores paginados (privado: solo seguidores; si no, 404). */
	seguidoresDe: (username: string, limit = 20, offset = 0): Promise<RenglonRed[]> =>
		http.get<RenglonRed[]>(`/usuarios/${encodeURIComponent(username)}/seguidores`, {
			query: { limit, offset }
		}),

	/** Seguidos paginados (privado: solo seguidores; si no, 404). */
	seguidosDe: (username: string, limit = 20, offset = 0): Promise<RenglonRed[]> =>
		http.get<RenglonRed[]>(`/usuarios/${encodeURIComponent(username)}/seguidos`, {
			query: { limit, offset }
		}),

	/** Contadores de la red (privado: solo seguidores; si no, 404). */
	contadoresDe: (username: string): Promise<{ seguidores: number; seguidos: number }> =>
		http.get<{ seguidores: number; seguidos: number }>(
			`/usuarios/${encodeURIComponent(username)}/contadores`
		),

	/** Mis solicitudes de seguimiento pendientes (ruta canónica SOC-03: GET /me/solicitudes). */
	misSolicitudes: (): Promise<{ estado: string; pendientes: Array<{ username: string }> }> =>
		http.get<{ estado: string; pendientes: Array<{ username: string }> }>('/me/solicitudes'),

	/** Aceptar una solicitud de seguimiento (solo yo; actualiza contadores). */
	aceptarSolicitud: (username: string): Promise<{ estado: string }> =>
		http.post<{ estado: string }>(`/me/solicitudes/${encodeURIComponent(username)}/aceptar`, {}),

	/** Rechazar una solicitud de seguimiento (solo yo; idempotente). */
	rechazarSolicitud: (username: string): Promise<void> =>
		http.post(`/me/solicitudes/${encodeURIComponent(username)}/rechazar`, {}),

	/** Marcar a un usuario como cercano (requiere seguirlo). */
	marcarCercano: (username: string): Promise<{ estado: string; cercano: boolean }> =>
		http.post<{ estado: string; cercano: boolean }>(
			`/usuarios/${encodeURIComponent(username)}/cercano`,
			{}
		),

	/** Quitar la marca de cercano (idempotente, 204). */
	quitarCercano: (username: string): Promise<void> =>
		http.del(`/usuarios/${encodeURIComponent(username)}/cercano`),

	/** Pedir pareja (handshake: aceptado cuando los dos piden). */
	requestPartner: (username: string): Promise<Tie> =>
		http.post<Tie>(`/usuarios/${encodeURIComponent(username)}/pareja`, {}),

	/** Romper la pareja (ambos sentidos, idempotente). */
	dropPartner: (username: string): Promise<Tie> =>
		http.del<Tie>(`/usuarios/${encodeURIComponent(username)}/pareja`),

	/** Pedir amistad (handshake: aceptado cuando los dos piden). */
	requestFriend: (username: string): Promise<Tie> =>
		http.post<Tie>(`/usuarios/${encodeURIComponent(username)}/amistad`, {}),

	/** Terminar la amistad (arrastra mejores, idempotente). */
	dropFriend: (username: string): Promise<Tie> =>
		http.del<Tie>(`/usuarios/${encodeURIComponent(username)}/amistad`),

	/** Pedir mejores amigos (requiere amistad, handshake). */
	requestBest: (username: string): Promise<Tie> =>
		http.post<Tie>(`/usuarios/${encodeURIComponent(username)}/mejor`, {}),

	/** Bajar a amigos (idempotente). */
	dropBest: (username: string): Promise<Tie> =>
		http.del<Tie>(`/usuarios/${encodeURIComponent(username)}/mejor`)
};

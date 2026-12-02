// TYPE: Functional
// ROLE: API de la feature world — feed global y perfil propio.
// RESPONSIBILITY: Solo mapear endpoint → función tipada. Base URL, auth,
//                  errores y unwrap de `{data}` viven en lib/core/http.ts.
// MAIN OPERATION: worldApi (feed, atributos, grupos, sugerencias).

import { http } from '$lib/nucleo/http';
import { Rutas } from '$lib/nucleo/rutas';
import type { Post } from '$lib/dominio/post';
import type { AttributeEdit } from '$lib/features/mundo/logic';

/** Cuenta sugerida para seguir (GET /suggestions/cuentas). */
export type AccountSuggestion = {
	username: string;
	foto_url: string | null;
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
	/** Feed global paginado vía buscarPostas (filtros; siempre lo más nuevo primero).
	 *  Sin total en body: hay más mientras el lote venga lleno. */
	feed: (
		limit = 20,
		offset = 0,
		filters?: {
			/** Canal del post (CANAL-01). */
			canal?: string;
			q?: string;
			autor?: string;
			grupo?: string;
			desde?: string;
			hasta?: string;
			atributo_key?: string;
			atributo_valor?: string;
			operacion?: string;
			lugar?: string;
			origen?: 'siguiendo';
			foto?: boolean;
			precio_min?: string;
			precio_max?: string;
		}
	): Promise<Post[]> =>
		http.get<Post[]>(Rutas.ListPosts.path(), {
			query: { limit, offset, ...filters }
		}),

	/** Personas visibles por username (?q=; respeta aparece_en_busqueda). */
	searchPeople: (q: string): Promise<{ username: string; foto_url: string | null; bio: string | null }[]> =>
		http.get(Rutas.SearchUsers.path(), { query: { q } }),

	/** Grupos activos por nombre o slug (?q=). */
	searchGroups: (q: string): Promise<{ slug: string; nombre: string; foto_url: string | null }[]> =>
		http.get(Rutas.ListGroups.path(), { query: { q } }),

	/** Mis guardadas, paginadas igual que el feed (requiere sesión). */
	guardados: (limit = 20, offset = 0): Promise<Post[]> =>
		http.get<Post[]>(Rutas.ListSaved.path(), { query: { limit, offset } }),

	/** Mis datos (todos, incluidos privados; requiere sesión). */
	myAttributes: (): Promise<Attribute[]> => http.get<Attribute[]>(Rutas.ListOwnAttributes.path()),

	/** Reemplaza mis datos con el set completo (máx 20, 1–30 c/u). */
	saveAttributes: (atributos: AttributeEdit[]): Promise<Attribute[]> =>
		http.put<Attribute[]>(Rutas.ReplaceAttributes.path(), { atributos }),

	/** Crea o edita un dato propio por clave (ruta canónica PERF-04). */
	guardarAtributo: (key: string, value: string, visible?: boolean): Promise<Attribute> =>
		http.put<Attribute>(Rutas.UpsertAttribute.path({ key }), { valor: value, ...(visible === undefined ? {} : { visible }) }),

	/** Quita un dato propio por clave (idempotente, inexistente → 200). */
	quitarAtributo: (key: string): Promise<{ ok: true }> =>
		http.del<{ ok: true }>(Rutas.DeleteAttribute.path({ key })),

	/** Cambia la visibilidad de un dato propio sin reenviar el valor (ruta canónica PERF-05). */
	cambiarVisibilidadAtributo: (key: string, visible: boolean): Promise<Attribute> =>
		http.patch<Attribute>(Rutas.SetAttributeVisibility.path({ key }), { visible }),

	/** Mi foto de perfil (URL http/https externa; vacía la borra). */
	myPhoto: (): Promise<{ foto_url: string | null }> =>
		http.get<{ foto_url: string | null }>(Rutas.ReadOwnProfile.path()).catch(() => ({ foto_url: null })),

	/** Cambia mi foto de perfil (requiere sesión). */
	savePhoto: (foto_url: string): Promise<{ foto_url: string | null }> =>
		http.patch<{ foto_url: string | null }>(Rutas.UpdateProfile.path(), { foto_url }),

	/** Mi bio (requiere sesión; null = sin bio). */
	miBio: (): Promise<{ bio: string | null }> =>
		http.get<{ bio: string | null }>(Rutas.ReadOwnProfile.path()).catch(() => ({ bio: null })),

	/** Cambia mi bio (máx 280; vacía la borra; requiere sesión). */
	saveBio: (bio: string): Promise<{ bio: string | null }> =>
		http.patch<{ bio: string | null }>(Rutas.UpdateProfile.path(), { bio }),

	/** Mis nombres (requiere sesión). */
	misNames: (): Promise<{ first_name: string; middle_names: string[]; last_names: string[] }> =>
		http.get<{ first_name: string; middle_names: string[]; last_names: string[] }>(Rutas.ReadOwnProfile.path()),

	/** Cambia mis nombres (requiere sesión). */
	guardarNames: (n: { first_name: string; middle_names: string[]; last_names: string[] }): Promise<unknown> =>
		http.patch(Rutas.UpdateProfile.path(), n),

	/** Perfil público de un usuario (foto y visibles). */
	perfilDe: (username: string): Promise<PerfilPublico> =>
		http.get<PerfilPublico>(Rutas.GetPublicProfile.path({ username })),

	/** Estado de mi vínculo con un usuario (REL-01: sigue + admiración + lazo + pareja). */
	vinculoDe: (username: string): Promise<Tie> =>
		http.get<{ vinculo: Tie }>(Rutas.GetPublicProfile.path({ username })).then((r) => r.vinculo),

	/** Seguir a un usuario (idempotente; 201 nuevo, 200 ya seguido). */
	seguirA: (username: string): Promise<Tie> =>
		http.put<Tie>(Rutas.FollowUser.path({ username }), {}),

	/** Dejar de seguir (idempotente, 204). */
	dejarDeSeguir: (username: string): Promise<void> =>
		http.del(Rutas.UnfollowUser.path({ username })),

	/** Datos visibles de un usuario (para su perfil). */
	atributosDe: (username: string): Promise<Attribute[]> =>
		http.get<Attribute[]>(Rutas.ListPublicAttributes.path({ username })),

	/** Cuentas afines para seguir (requiere sesión; sin sesión → []). */
	sugerencias: (): Promise<AccountSuggestion[]> =>
		http.get<{ suggestions: AccountSuggestion[] }>(Rutas.SuggestAccounts.path(), { sinExpulsar: true })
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
	}): Promise<{ slug: string }> => http.post<{ slug: string }>(Rutas.CreateGroup.path(), input),

	/** Grupo público por slug (reusa la vista de perfil). */
	groupOf: (slug: string): Promise<PerfilPublico & { id?: string; slug: string; nombre: string; tipo?: string; visibilidad?: string }> =>
		http.get(Rutas.GetGroup.path({ slug })),

	/** Mis grupos activos (selector de audiencia grupal). */
	misGrupos: (): Promise<{ slug: string; nombre: string; foto: string | null }[]> =>
		http.get<{ slug: string; nombre: string; foto: string | null }[]>(Rutas.ListMyGroups.path()),

	/** English alias of misGrupos (new code uses English identifiers). */
	myGroups: (): Promise<{ slug: string; nombre: string; foto: string | null }[]> =>
		http.get<{ slug: string; nombre: string; foto: string | null }[]>(Rutas.ListMyGroups.path()),

	/** Mi vínculo con el grupo (requiere sesión; null = sin vínculo). */
	membresiaDe: (slug: string): Promise<{ membresia: { rol: string; estado: string } | null }> =>
		http.get(Rutas.GetMembership.path({ slug })),

	/** Pedir entrar al grupo (requiere sesión). */
	solicitarGrupo: (slug: string): Promise<{ ok: true }> =>
		http.put(Rutas.UpsertMember.path({ slug, username: 'me' }), {}),

	/** Salir del grupo (requiere sesión). */
	salirGrupo: (slug: string): Promise<{ ok: true }> =>
		http.del(Rutas.RemoveMember.path({ slug, username: 'me' })),

	/** Miembros del grupo (solo gestores). */
	miembrosDe: (slug: string): Promise<Array<{ username: string; rol: string; estado: string }>> =>
		http.get(Rutas.ListMembers.path({ slug })),

	/** Invitar por username (solo gestores). */
	invitarA: (slug: string, username: string): Promise<{ ok: true }> =>
		http.put(Rutas.UpsertMember.path({ slug, username }), {}),

	/** Aceptar mi propia invitación (sin username). */
	aceptarInvitacion: (slug: string): Promise<{ ok: true }> =>
		http.patch(Rutas.ChangeMember.path({ slug, username: 'me' }), { estado: 'aceptar' }),

	/** Aceptar solicitud o invitación por username (solo gestores). */
	aceptarA: (slug: string, username: string): Promise<{ ok: true }> =>
		http.patch(Rutas.ChangeMember.path({ slug, username }), { estado: 'aceptar' }),

	/** Rechazar solicitud o invitación por username (solo gestores). */
	rechazarA: (slug: string, username: string): Promise<{ ok: true }> =>
		http.patch(Rutas.ChangeMember.path({ slug, username }), { estado: 'rechazar' }),

	/** Quitar miembro activo por username (solo gestores). */
	quitarDe: (slug: string, username: string): Promise<{ ok: true }> =>
		http.del(Rutas.RemoveMember.path({ slug, username })),

	/** Cambiar rol de un miembro (solo gestores; owner solo lo da un owner). */
	rolDe: (slug: string, username: string, rol: string): Promise<{ ok: true }> =>
		http.patch(Rutas.ChangeMember.path({ slug, username }), { rol }),

	/** Transferir la propiedad a un miembro (solo el dueño). */
	transferirGrupo: (slug: string, username: string): Promise<{ ok: true }> =>
		http.patch(Rutas.UpdateGroup.path({ slug }), { propietario: username }),

	/** Cambiar la foto del grupo (solo gestores; acepta URL externa o propia). */
	fotoGrupo: (slug: string, foto_url: string): Promise<{ ok: true }> =>
		http.patch(Rutas.UpdateGroup.path({ slug }), { foto_url }),

	/** Editar datos del grupo (solo gestores; nombre, bio, visibilidad). */
	editarGrupo: (
		slug: string,
		input: { nombre?: string; bio?: string; visibilidad?: string; foto_url?: string }
	): Promise<{ ok: true }> => http.patch(Rutas.UpdateGroup.path({ slug }), input),

	/** Dar de baja el grupo (solo el fundador). */
	bajaGrupo: (slug: string): Promise<{ ok: true }> =>
		http.del(Rutas.DeleteGroup.path({ slug })),

	/** Bloquear a un usuario (borra sigue+cercano ambos sentidos; sin notificar). */
	bloquearA: (username: string): Promise<{ estado: string }> =>
		http.put<{ estado: string }>(Rutas.BlockUser.path({ username }), {}),

	/** Desbloquear (idempotente, 204). */
	desbloquearA: (username: string): Promise<void> =>
		http.del(Rutas.UnblockUser.path({ username })),

	/** Silenciar (oculta sus postas y avisos solo para mí). */
	silenciarA: (username: string): Promise<{ estado: string }> =>
		http.put<{ estado: string }>(Rutas.MuteUser.path({ username }), {}),

	/** Dejar de silenciar (idempotente, 204). */
	desilenciarA: (username: string): Promise<void> =>
		http.del(Rutas.UnmuteUser.path({ username })),

	/** Mi lista de bloqueados (requiere sesión). */
	misBloqueados: (): Promise<Array<{ username: string }>> =>
		http.get<Array<{ username: string }>>(Rutas.ListBlocked.path()),

	/** Mi lista de silenciados (requiere sesión). */
	misSilenciados: (): Promise<Array<{ username: string }>> =>
		http.get<Array<{ username: string }>>(Rutas.ListMuted.path()),

	/** Seguidores paginados (privado: solo seguidores; si no, 404). */
	seguidoresDe: (username: string): Promise<RenglonRed[]> =>
		http.get<{ listas: { seguidores: RenglonRed[] } }>(Rutas.GetPublicProfile.path({ username }), {
			query: { incluir: 'seguidores' }
		}).then((r) => r.listas.seguidores),

	/** Seguidos paginados (privado: solo seguidores; si no, 404). */
	seguidosDe: (username: string): Promise<RenglonRed[]> =>
		http.get<{ listas: { seguidos: RenglonRed[] } }>(Rutas.GetPublicProfile.path({ username }), {
			query: { incluir: 'seguidos' }
		}).then((r) => r.listas.seguidos),

	/** Contadores de la red (privado: solo seguidores; si no, 404). */
	contadoresDe: (username: string): Promise<{ seguidores: number; seguidos: number }> =>
		http.get<{ n_seguidores: number; n_seguidos: number }>(Rutas.GetPublicProfile.path({ username })).then((r) => ({ seguidores: r.n_seguidores, seguidos: r.n_seguidos })),

	/** Mis solicitudes de seguimiento pendientes (ruta canónica SOC-03: GET /me/solicitudes). */
	misSolicitudes: (): Promise<{ estado: string; pendientes: Array<{ username: string }> }> =>
		http.get<{ estado: string; pendientes: Array<{ username: string }> }>(Rutas.ListRequests.path()),

	/** Aceptar una solicitud de seguimiento (solo yo; actualiza contadores). */
	aceptarSolicitud: (username: string): Promise<{ estado: string }> =>
		http.patch<{ estado: string }>(Rutas.RespondRequest.path({ username }), { estado: 'aceptada' }),

	/** Rechazar una solicitud de seguimiento (solo yo; idempotente). */
	rechazarSolicitud: (username: string): Promise<void> =>
		http.patch(Rutas.RespondRequest.path({ username }), { estado: 'rechazada' }),

	/** Marcar a un usuario como cercano (requiere seguirlo). */
	marcarCercano: (username: string): Promise<{ estado: string; cercano: boolean }> =>
		http.put<{ estado: string; cercano: boolean }>(Rutas.AddClose.path({ username }), {}
		),

	/** Quitar la marca de cercano (idempotente, 204). */
	quitarCercano: (username: string): Promise<void> =>
		http.del(Rutas.RemoveClose.path({ username })),

	/** Pedir pareja (handshake: aceptado cuando los dos piden). */
	requestPartner: (username: string): Promise<Tie> =>
		http.post<Tie>(Rutas.BondAskPartner.path({ username }), {}),

	/** Romper la pareja (ambos sentidos, idempotente). */
	dropPartner: (username: string): Promise<Tie> =>
		http.del<Tie>(Rutas.BondDropPartner.path({ username })),

	/** Pedir amistad (handshake: aceptado cuando los dos piden). */
	requestFriend: (username: string): Promise<Tie> =>
		http.post<Tie>(Rutas.BondAskFriend.path({ username }), {}),

	/** Terminar la amistad (arrastra mejores, idempotente). */
	dropFriend: (username: string): Promise<Tie> =>
		http.del<Tie>(Rutas.BondDropFriend.path({ username })),

	/** Pedir mejores amigos (requiere amistad, handshake). */
	requestBest: (username: string): Promise<Tie> =>
		http.post<Tie>(Rutas.BondAskBest.path({ username }), {}),

	/** Bajar a amigos (idempotente). */
	dropBest: (username: string): Promise<Tie> =>
		http.del<Tie>(Rutas.BondDropBest.path({ username }))
};

// TYPE: Functional
// ROLE: API de la feature postas — objetos delgados sobre core/http.
// RESPONSIBILITY: Solo mapear endpoint → función tipada. Base URL, auth,
//                  errores y unwrap de `{data}` viven en lib/core/http.ts.
//                  Los tipos viven en lib/domain/post.ts.
// MAIN OPERATION: postsApi, canalesApi.

import {http} from '$lib/nucleo/http';
import {Rutas} from '$lib/nucleo/rutas';
import {cabezaIdempotencia} from '$lib/features/postas/idempotencia';
import type {
	Post,
	PostInput,
	CanalInfo,
	PostMessage,
	CreateMessageOutput
} from '$lib/dominio/post';

/** CRUD de publicaciones sobre core/http (la entidad es posta; `postasApi`
 *  conserva el nombre histórico del módulo en el frontend). */
export const postsApi = {
	/** Lista las postas activas del feed. */
	listar: (): Promise<Post[]> => http.get<Post[]>(Rutas.ListPosts.path()),

	/** Lee el detalle público de una posta (404 si no existe, borrada o expiró). */
	detalle: (id: string): Promise<Post> => http.get<Post>(Rutas.GetPost.path({ id })),

	/** Crea una posta (sesión en cookie posta_sid; clave = Idempotency-Key por intento). */
	crear: (input: PostInput, key?: string): Promise<Post> =>
		http.post<Post>(Rutas.CreatePost.path(), input, { headers: cabezaIdempotencia(key) }),

	/** Resuelve un posta — idempotente en el backend. */
	resolver: (id: string): Promise<Post> => http.patch<Post>(Rutas.UpdatePost.path({ id }), { estado: 'resuelta' }),

	/** Baja blanda — 200 idempotente. */
	borrar: (id: string): Promise<void> => http.del<void>(Rutas.DeletePost.path({ id })),

	/** Edita la posta propia (autor o permiso de grupo; ajena 403). */
	editar: (id: string, cambios: Record<string, unknown>): Promise<Post> =>
		http.patch<Post>(Rutas.UpdatePost.path({ id }), cambios),

	/** Guarda una posta (201/200 idempotente; requiere sesión). */
	guardar: (id: string): Promise<void> => http.put<void>(Rutas.SavePost.path({ id }), {}),

	/** Saca una posta de guardadas (204; requiere sesión). */
	desguardar: (id: string): Promise<void> => http.del<void>(Rutas.UnsavePost.path({ id }))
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
		http.post<void>(Rutas.CreateReport.path(), { objeto_tipo, objeto_id, motivo, detalle })
};

/** Adhesiones por posta: toggles con sesión (sin sesión → /ingresar). */
export const responsesApi = {
	/** Adhiere (201/200; `monto` solo para `ofrecer`). */
	adherir: (id: string, type: string, monto?: string): Promise<void> =>
		http.put<void>(Rutas.JoinPost.path({ id, tipo: type }), monto ? { monto } : {}),

	/** Saca la adhesión (204). */
	sacar: (id: string, type: string): Promise<void> =>
		http.del<void>(Rutas.LeaveJoin.path({ id, tipo: type }))
};

/** Asistencia a eventos (AUD-eventos): confirmar/cancelar propios, lista y decisión del autor. */
export const attendanceApi = {
	/** Confirma (201) o deja pendiente (202) según el modo del evento. */
	confirm: (id: string): Promise<{ estado: string }> =>
		http.post<{ estado: string }>(Rutas.ConfirmAttendance.path({ id }), {}),

	/** Cancela la asistencia propia (204). */
	cancel: (id: string): Promise<void> =>
		http.del<void>(Rutas.CancelAttendance.path({ id })),

	/** Lista privada de asistentes (solo autor). */
	list: (id: string): Promise<{ asistentes: Array<{ user_id: string; username: string; estado: string; creado_en: string }> }> =>
		http.get(Rutas.ListAttendees.path({ id })),

	/** Aprueba o rechaza una solicitud (solo autor). */
	decide: (id: string, userId: string, status: 'confirmada' | 'rechazada'): Promise<{ estado: string }> =>
		http.patch(Rutas.DecideAttendance.path({ id, userId }), { estado: status })
};

/** Ofertas de mercado con monto (solo el autor las ve). */
export const offersApi = {
	/** Lista privada de ofertas con monto (solo autor). */
	list: (id: string): Promise<{ ofertas: Array<{ user_id: string; username: string; monto: string | null; creado_en: string }> }> =>
		http.get(Rutas.ListOffers.path({ id }))
};

/** Reacciones con emoji por posta: toggles con sesión (sin sesión → /ingresar). */
export const reactionsApi = {
	/** Reacciona con un emoji de la lista (201/200). */
	reaccionar: (id: string, emoji: string): Promise<void> =>
		http.put<void>(Rutas.ReactPost.path({ id, emoji }), {}),

	/** Saca la reacción (204). */
	sacar: (id: string, emoji: string): Promise<void> =>
		http.del<void>(Rutas.UnreactPost.path({ id, emoji })),

	/** Conteos agregados (públicos) + mías (con sesión). */
	list: (id: string): Promise<{ counts: Record<string, number>; my_reactions: string[] }> =>
		http.get<{ counts: Record<string, number>; my_reactions: string[] }>(Rutas.ListReactions.path({ id })),

	/** Quién reaccionó por emoji (solo el autor; resto 403). */
	reactors: (id: string): Promise<{ counts: Record<string, number>; my_reactions: string[]; reactors: Record<string, { username: string; created_at: string }[]> }> =>
		http.get<{ counts: Record<string, number>; my_reactions: string[]; reactors: Record<string, { username: string; created_at: string }[]> }>(
			Rutas.ListReactions.path({ id }),
			{ query: { detalle: 'reactors' } }
		)
};

/** Juicio de Laya (IA-03/IA-04): veredicto público, voces solo autor. */
export const juicioApi = {
	/** Veredicto + motivos (público; silencio si el juez aún no opinó). */
	get: (id: string): Promise<{ kind: string; winner: string | null; percent: number | null; votes: number; reasons: string[] }> =>
		http.get<{ kind: string; winner: string | null; percent: number | null; votes: number; reasons: string[] }>(Rutas.GetVerdict.path({ id })),

	/** Quién dijo qué (solo el autor; resto 403). */
	voces: (id: string): Promise<{ kind: string; winner: string | null; percent: number | null; votes: number; reasons: string[]; voces: Array<{ userId: string; username: string; text?: string; emoji?: string; source: string }> }> =>
		http.get<{ kind: string; winner: string | null; percent: number | null; votes: number; reasons: string[]; voces: Array<{ userId: string; username: string; text?: string; emoji?: string; source: string }> }>(
			Rutas.GetVerdict.path({ id }),
			{ query: { detalle: 'voces' } }
		)
};

/** Visto realista POST-16: registro tras dwell + lista solo para el autor. */
export const seenApi = {
	/** Registra mi visto (201 nuevo, 200 ya visto o autor propio; requiere sesión). */
	mark: (id: string): Promise<{ seen: boolean }> =>
		http.post<{ seen: boolean }>(Rutas.RecordSeen.path({ id }), {}),

	/** Quiénes vieron (solo el autor; resto 403). */
	viewers: (id: string): Promise<{ viewers: string[] }> =>
		http.get<{ viewers: string[] }>(Rutas.ListSeen.path({ id }))
};
/** Chat por posta: feed cronológico, alta con detecciones y encuentro. */
export const messageApi = {
	/** Lista los mensajes en orden cronológico (lectura pública en postas visibles; escribir exige sesión). */
	list: (id: string, limit = 50, offset = 0): Promise<PostMessage[]> =>
		http.get<PostMessage[]>(Rutas.ListMessages.path({ id }), {
			sinExpulsar: true,
			query: { limit, offset }
		}),

	/** Guarda un mensaje; responde el mensaje más las detecciones del lector. */
	crear: (id: string, cuerpo: string, parent_id?: string | null): Promise<CreateMessageOutput> =>
		http.post<CreateMessageOutput>(
			Rutas.CreateMessage.path({ id }),
			parent_id ? { cuerpo, parent_id } : { cuerpo }
		),

	/** Edita el propio mensaje dentro de los 15 minutos. */
	editar: (id: string, messageId: string, cuerpo: string): Promise<PostMessage> =>
		http.patch<PostMessage>(Rutas.UpdateMessage.path({ id: messageId }), { cuerpo }),

	/** Borra el propio mensaje (ajeno → 403). */
	borrar: (id: string, messageId: string): Promise<void> =>
		http.del<void>(Rutas.DeleteMessage.path({ id: messageId })),

	/** Fija el encuentro (lugar + cuándo); responde el mensaje de constancia. */
	encuentro: (id: string, lugar: string, cuando: string): Promise<PostMessage> =>
		http.put<PostMessage>(Rutas.SetMeetup.path({ id }), { lugar, cuando }),

	/** Reacciona a un comentario (201/200). */
	reaccionar: (messageId: string, emoji: string): Promise<void> =>
		http.put<void>(Rutas.ReactMessage.path({ id: messageId, emoji }), {}),

	/** Saca la reacción a un comentario (204). */
	sacar: (messageId: string, emoji: string): Promise<void> =>
		http.del<void>(Rutas.UnreactMessage.path({ id: messageId, emoji })),

	/** Conteos + mías (público). */
	count: (messageId: string): Promise<{ counts: Record<string, number>; my_reactions: string[] }> =>
		http.get<{ counts: Record<string, number>; my_reactions: string[] }>(
			Rutas.ListMessageReactions.path({ id: messageId })
		),

	/** Conteos + mías + quién (esto último solo autor del post o admin; resto 403). */
	reacciones: (messageId: string): Promise<{ counts: Record<string, number>; my_reactions: string[]; reactors: Record<string, { username: string; created_at: string }[]> }> =>
		http.get<{ counts: Record<string, number>; my_reactions: string[]; reactors: Record<string, { username: string; created_at: string }[]> }>(
			Rutas.ListMessageReactions.path({ id: messageId }),
			{ query: { detalle: 'reactors' } }
		)
};

/** Catálogo de canales (fuente de verdad del backend). */
export const canalesApi = {
	list: (): Promise<CanalInfo[]> => http.get<CanalInfo[]>(Rutas.ListCanales.path())
};

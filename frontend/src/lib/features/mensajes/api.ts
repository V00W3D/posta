/**
 * @module mensajes-api
 * @description API de mensajes directos (SOC-05/UI-13): bandeja, chat paginado,
 *              envío, edición/borrado propios, leído y estado de conversación.
 *              Todo pasa por el cliente único; la sesión viaja en cookie.
 */

import { http } from '$lib/nucleo/http';
import { Rutas } from '$lib/nucleo/rutas';

/** Fila de bandeja tal cual la devuelve GET /mensajes. */
export type Conversacion = {
	conversacion_id: string;
	con: { username: string; foto_url?: string | null } | null;
	ultimo_mensaje: { cuerpo: string; media_url?: string | null; created_at: string; author_id: string } | null;
	no_leidos: number;
	silenciada: boolean;
	solicitud: boolean;
	solicitada_por_mi: boolean;
	ultimo_mensaje_at: string;
}

/** Mensaje de un chat directo tal cual lo devuelve GET /mensajes/directos/:id (media_url: audio del micrófono). */
export type MensajeDirecto = {
	id: string;
	author_id: string;
	cuerpo: string;
	media_url: string | null;
	editado_at: string | null;
	created_at: string;
}

/** Sellos de Laya sobre el hilo (clasifica, no habla). */
export type LayaSignals = {
	alert: string | null;
	deals: string[];
	total: number;
	since: string | null;
}

/** Estado volátil del chat (tipo, cierre bilateral y propósito). */
export type ChatVolatil = {
	kind: string; status: string; result: string | null; round: number;
	my_vote: boolean | null; votes: { a: boolean | null; b: boolean | null };
	can_close: boolean; purpose: { id: string; zone: string } | null;
}

/** Cliente de mensajes directos: bandeja, chat, envío, leído y estado. */
export const mensajesApi = {
	bandeja(limit = 20, antes?: string | null): Promise<{ conversaciones: Conversacion[]; tiene_mas: boolean }> {
		return http.get<{ conversaciones: Conversacion[]; tiene_mas: boolean }>(Rutas.ListInbox.path(), {
			query: { limit, antes: antes ?? undefined }
		});
	},
	chat(id: string, limit = 50, antes?: string | null): Promise<{ mensajes: MensajeDirecto[]; tiene_mas: boolean; solicitud: boolean; solicitada_por_mi: boolean; con: string; laya_on: boolean; laya: LayaSignals } & ChatVolatil> {
		return http.get(Rutas.ReadChat.path({ id }), { query: { limit, antes: antes ?? undefined } });
	},
	enviar(username: string, cuerpo: string, mediaUrl?: string, postId?: string): Promise<{ conversacion_id: string }> {
		return (async () => {
			const abierta = await http.post<{ id: string }>(Rutas.OpenConversation.path(), { con: username, post_id: postId ?? undefined });
		await http.post(Rutas.SendDirect.path({ id: abierta.id }), { cuerpo, media_url: mediaUrl ?? undefined });
			return { conversacion_id: abierta.id };
		})();
	},
	editar(id: string, cuerpo: string): Promise<MensajeDirecto> {
		return http.patch<MensajeDirecto>(Rutas.EditDirect.path({ id }), { cuerpo });
	},
	borrar(id: string): Promise<void> {
		return http.del<void>(Rutas.DeleteDirect.path({ id }));
	},
	marcarLeido(id: string, untilId: string): Promise<{ ok: boolean }> {
		return http.patch<{ ok: boolean }>(Rutas.UpdateConversation.path({ id }), { leido_hasta: untilId });
	},
	estado(id: string, parche: { silenciada?: boolean; oculta?: boolean; laya?: boolean }): Promise<{ ok: boolean }> {
		return http.patch<{ ok: boolean }>(Rutas.UpdateConversation.path({ id }), parche);
	},
	acuerdo(id: string): Promise<Record<string, string>> {
		return http.get<Record<string, string>>(Rutas.GetDeal.path({ id }));
	},
	votar(id: string, vote: boolean): Promise<{ status: string; result: string | null; can_close: boolean }> {
		return http.patch(Rutas.Vote.path({ id }), { vote });
	},
	closeChat(id: string): Promise<{ status: string; result: string | null; can_close: boolean }> {
		return http.post(Rutas.CloseChat.path({ id }), {});
	},
	aceptarSolicitud(convId: string): Promise<{ ok: boolean }> {
		return http.patch<{ ok: boolean }>(Rutas.UpdateConversation.path({ id: convId }), { estado: 'aceptada' });
	},
	rechazarSolicitud(convId: string): Promise<void> {
		return http.patch<void>(Rutas.UpdateConversation.path({ id: convId }), { estado: 'rechazada' });
	},
	bloquear(username: string): Promise<{ estado: string }> {
		return http.put<{ estado: string }>(Rutas.BlockUser.path({ username }), {});
	}
};

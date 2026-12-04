/**
 * @module notificaciones-api
 * @description API de avisos (SOC-06): lista propia, contador y marcar leídas.
 *              Todo pasa por el cliente único; la sesión viaja en cookie.
 */

import { http } from '$lib/nucleo/http';
import { Rutas } from '$lib/nucleo/rutas';

/** Aviso tal cual lo devuelve GET /notificaciones. */
export type Notificacion = {
	id: string;
	tipo: string;
	actor_id: string | null;
	actor: string | null;
	objeto_tipo: string | null;
	objeto_id: string | null;
	leida: string | null;
	created_at: string;
}

/** Cliente de avisos: lista, contador y marcar leídas (SOC-06). */
export const notificacionesApi = {
	listar(limit = 20, offset = 0): Promise<Notificacion[]> {
		return http.get<Notificacion[]>(Rutas.ListNotifications.path(), { query: { limit, offset } });
	},
	contador(): Promise<{ sin_leer: number }> {
		return http.get<{ sin_leer: number }>(Rutas.GetUnreadCount.path());
	},
	marcarLeida(id: string): Promise<{ ok: boolean }> {
		return http.patch<{ ok: boolean }>(Rutas.MarkNotificationRead.path({ id }), {});
	},
	marcarTodas(): Promise<{ ok: boolean }> {
		return http.post<{ ok: boolean }>(Rutas.MarkAllRead.path(), {});
	}
};

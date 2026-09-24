// TYPE: Functional
// ROLE: API de la feature admin — objetos delgados sobre core/http.
// RESPONSIBILITY: Solo mapear endpoint → función tipada. Base URL, auth,
//                  errores y unwrap de `{data}` viven en lib/core/http.ts.
// MAIN OPERATION: adminApi (listar, cambiarRol, darDeBaja).

import { http } from '$lib/core/http';

/** Fila de usuario que devuelve `GET /admin/users` (no borrados, con rol). */
export interface AdminUserRow {
	id: string;
	username: string;
	email: string;
	role: 'admin' | 'user';
	created_at: string;
}

/** Rol válido para `PATCH /admin/users/{id}/rol` (otro valor es 400). */
export type AdminRole = 'admin' | 'user';

/** Admin sobre core/http (la autorización real es del backend: 401 sin token, 403 sin rol). */
export const adminApi = {
	/** Lista usuarios con paginado simple (limit 1–100, default 20; offset default 0). */
	listar: (limit = 20, offset = 0): Promise<AdminUserRow[]> =>
		http.get<AdminUserRow[]>('/admin/users', { query: { limit, offset } }),

	/** Cambia el rol de un usuario y lo devuelve con su rol nuevo. */
	cambiarRol: (id: string, role: AdminRole): Promise<AdminUserRow> =>
		http.patch<AdminUserRow>(`/admin/users/${id}/rol`, { role }),

	/** Da de baja lógica un usuario — 204 sin cuerpo. */
	darDeBaja: (id: string): Promise<void> => http.del<void>(`/admin/users/${id}`)
};

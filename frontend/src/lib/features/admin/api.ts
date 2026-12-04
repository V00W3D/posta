// TYPE: Functional
// ROLE: API de la feature admin — objetos delgados sobre core/http.
// RESPONSIBILITY: Solo mapear endpoint → función tipada. Base URL, auth,
//                  errores y unwrap de `{data}` viven en lib/core/http.ts.
// MAIN OPERATION: adminApi (listar, cambiarRol, darDeBaja, reportes, moderación).

import { http } from '$lib/nucleo/http';
import { Rutas } from '$lib/nucleo/rutas';

/** Fila de usuario que devuelve `GET /admin/users` (con rol, tipo y estado). */
export type AdminUserRow = {
	id: string;
	username: string;
	email: string;
	role: 'admin' | 'user';
	tipo_cuenta?: string;
	deleted?: boolean;
	created_at: string;
}

/** Rol válido para `PATCH /admin/users/{id}/rol` (otro valor es 400). */
export type AdminRole = 'admin' | 'user';

/** Estado válido para `PATCH /admin/reportes/:id`. */
export type ReporteEstado = 'pendiente' | 'revisado' | 'descartado';

/** Un reporte de `GET /admin/reportes` (items con posta, reportero y motivo). */
export type Reporte = {
	id: string;
	posta_id: string;
	posta_titulo: string;
	reporter_username: string;
	motivo: string;
	estado: ReporteEstado;
	created_at: string;
}

/** Página de reportes del admin. */
export type ReportePage = {
	items: Reporte[];
	total?: number;
}

/** Filtros del buscador admin (q en username/email, rol y estado). */
export type AdminFiltros = {
	q?: string;
	rol?: 'admin' | 'user';
	estado?: 'activo' | 'baja';
}

/** Admin sobre core/http (la autorización real es del backend: 401 sin token, 403 sin rol). */
export const adminApi = {
	/** Lista usuarios con buscador, filtros y paginado (limit 1–100, default 20). */
	listar: (limit = 20, offset = 0, filtros: AdminFiltros = {}): Promise<AdminUserRow[]> =>
		http.get<AdminUserRow[]>(Rutas.ListUsers.path(), { query: { limit, offset, ...filtros } }),

	/** Cambia el rol de un usuario y lo devuelve con su rol nuevo. */
	cambiarRol: (id: string, role: AdminRole): Promise<AdminUserRow> =>
		http.patch<AdminUserRow>(Rutas.ChangeUserRole.path({ id }), { role }),

	/** Da de baja lógica un usuario — 204 sin cuerpo. */
	darDeBaja: (id: string): Promise<void> => http.del<void>(Rutas.DeleteUser.path({ id })),

	/** Restaura un usuario dado de baja y lo devuelve. */
	restaurar: (id: string): Promise<AdminUserRow> => http.patch<AdminUserRow>(Rutas.RestoreUser.path({ id }), {}),

	/** Lista reportes pendientes (paginada con `items`). */
	listarReportes: (limit = 20, offset = 0): Promise<ReportePage> =>
		http.get<ReportePage>(Rutas.ListReports.path(), { query: { limit, offset } }),

	/** Marca un reporte como revisado o descartado. */
	resolverReporte: (id: string, estado: ReporteEstado): Promise<Reporte> =>
		http.patch<Reporte>(Rutas.UpdateReport.path({ id }), { estado }),

	/** Cola de moderación: pendientes agrupados por objeto con historial. */
	colaModeracion: (): Promise<GrupoModeracion[]> => http.get<GrupoModeracion[]>(Rutas.ListQueue.path()),

	/** Aplica una acción sobre el objeto y cierra sus reportes. */
	actuarModeracion: (input: {
		objeto_tipo: string;
		objeto_id: string;
		accion: ActionModeracion;
		motivo?: string;
		dias?: number;
	}): Promise<{ objeto_tipo: string; objeto_id: string; accion: string }> =>
		http.post<{ objeto_tipo: string; objeto_id: string; accion: string }>(Rutas.ModerateAct.path(), input),

	/** Levanta una suspensión antes del plazo. */
	levantarSuspension: (user_id: string): Promise<{ user_id: string }> =>
		http.post<{ user_id: string }>(Rutas.LiftSuspension.path(), { user_id }),

	/** Lista la auditoría con filtros de acción, actor y fecha (paginada). */
	listarAuditoria: (limit = 20, offset = 0, filtros: AuditoriaFiltros = {}): Promise<AuditoriaRow[]> =>
		http.get<AuditoriaRow[]>(Rutas.ListAudit.path(), { query: { limit, offset, ...filtros } })
};

/** Acción de `POST /admin/moderacion/actuar` (otra es 400). */
export type ActionModeracion =
	| 'descartar'
	| 'ocultar'
	| 'restaurar'
	| 'advertir'
	| 'suspender'
	| 'baja';

/** Un registro de `GET /admin/auditoria` (quién hizo qué, sobre quién, cuándo y desde qué IP). */
export type AuditoriaRow = {
	id: string;
	actor_id: string | null;
	accion: string;
	objeto_tipo: string | null;
	objeto_id: string | null;
	detalle: Record<string, unknown> | null;
	ip: string | null;
	created_at: string;
}

/** Filtros de la auditoría (acción, actor y rango de fechas). */
export type AuditoriaFiltros = {
	accion?: string;
	actor?: string;
	desde?: string;
	hasta?: string;
}

/** Un grupo de la cola: reportes pendientes de un objeto con su autor. */
export type GrupoModeracion = {
	objeto_tipo: string;
	objeto_id: string;
	n_reportes: number;
	motivos: string[];
	reports: { motivo: string; details: string | null; reporterId?: string; createdAt?: string }[];
	autor_id: string | null;
	historial: { reportes_previos: number; suspendido_hasta: string | null; motivo?: string | null };
}

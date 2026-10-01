// TYPE: Functional
// ROLE: Endpoints admin de reportes (listar y moderar, solo admin).
// RESPONSIBILITY: Listar reportes paginados y cambiar estado con allowlist.
// MAIN OPERATION: reportesListarHandler y reporteEstadoHandler (la ruta la pone admin/routes.ts).

import * as v from 'valibot';
import { usuarioDe, ipDe } from '../../auth/guard.ts';
import { cambiarEstadoReporte, listarReportes } from '../../postas/services/reportes.ts';
import { auditar } from '../services/auditoria.ts';
import { handler, paginacion, paginado, UuidParam } from '../../../utils/handlers.ts';

// GET /admin/reportes: lista paginada con posta+reportero (X-Total-Count/X-Has-More).
// ?estado filtra (pendiente|revisado|descartado); inválido es 400 con campo.
const ReportesQuery = v.object({
	limit: v.optional(v.string()),
	offset: v.optional(v.string()),
	estado: v.optional(v.string())
});
export const reportesListarHandler = handler({
	query: ReportesQuery,
	handler: async (c, { query }) => {
		const { limit, offset } = paginacion(query, 'admin');
		const { filas, total } = await listarReportes(limit, offset, query.estado);
		paginado(c, total, limit, offset);
		return c.json(filas, 200);
	}
});

const EstadoInput = v.object({ estado: v.string() });

// PATCH /admin/reportes/:id: cambia estado (pendiente|revisado|descartado).
export const reporteEstadoHandler = handler({
	params: UuidParam,
	body: EstadoInput,
	handler: async (c, { params, body }) => {
		const admin = usuarioDe(c);
		const id = params.id;
		const fila = await cambiarEstadoReporte(id, body.estado);
		await auditar(admin.userId, 'reporte_resuelto', { tipo: 'reporte', id }, { estado: body.estado }, ipDe(c));
		return c.json(fila, 200);
	}
});

// TYPE: Functional
// ROLE: Endpoints admin de reportes (listar y moderar, solo admin).
// RESPONSIBILITY: Listar reportes paginados y cambiar estado con allowlist.
// MAIN OPERATION: reportesListarHandler y reporteEstadoHandler (la ruta la pone admin/routes.ts).

import * as v from 'valibot';
import { usuarioDe, ipDe } from '../../auth/guard.ts';
import { cambiarEstadoReporte, listarReportes, obtenerReportePorId } from '../../postas/services/reportes.ts';
import { actuar, esAccionMod } from '../services/moderacion.ts';
import { auditar } from '../services/auditoria.ts';
import { handler, paginacion, paginado, UuidParam } from '../../../api/validation.ts';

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

const EstadoInput = v.object({
	estado: v.optional(v.string()),
	accion: v.optional(v.string()),
	motivo: v.optional(v.string()),
	dias: v.optional(v.number())
});

// PATCH /admin/reportes/:id: cambia estado (pendiente|revisado|descartado)
// o aplica una acción de moderación (MOD-03: descartar|ocultar|restaurar|
// advertir|suspender|baja con motivo obligatorio) sobre el objeto del reporte.
export const reporteEstadoHandler = handler({
	params: UuidParam,
	body: EstadoInput,
	handler: async (c, { params, body }) => {
		const admin = usuarioDe(c);
		const id = params.id;
		if (body.accion !== undefined) {
			let accion = String(body.accion ?? '').trim();
			if (accion === 'dar_de_baja' || accion === 'dar-baja' || accion === 'dar de baja') accion = 'baja';
			if (!esAccionMod(accion))
				return c.json({ error: { code: 'VALIDATION', message: 'Datos inválidos: acción desconocida', field: 'accion' } }, 400);
			const rep = await obtenerReportePorId(id);
			const fila = await actuar(admin.userId, ipDe(c), rep.objetoTipo, rep.objetoId, accion, {
				motivo: body.motivo,
				dias: body.dias
			});
			return c.json(fila, 200);
		}
		const fila = await cambiarEstadoReporte(id, body.estado ?? '');
		await auditar(admin.userId, 'reporte_resuelto', { tipo: 'reporte', id }, { estado: body.estado }, ipDe(c));
		return c.json(fila, 200);
	}
});

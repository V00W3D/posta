// TYPE: Functional
// ROLE: Endpoints admin de reportes (listar y moderar, solo admin).
// RESPONSIBILITY: Listar reportes paginados y cambiar estado con allowlist.
// MAIN OPERATION: reportesListarHandler y reporteEstadoHandler (la ruta la pone admin/routes.ts).

import * as v from 'valibot';
import { usuarioDe, ipDe } from '../../auth/guard.ts';
import { cambiarEstadoReporte, listarReportes } from '../../postas/services/reportes.ts';
import { handler } from '../../../utils/handlers.ts';

// GET /admin/reportes: lista paginada con posta+reportero (X-Total-Count).
export const reportesListarHandler = handler({
	handler: async (c) => {
		const { filas, total } = await listarReportes(
			c.req.query('limit'),
			c.req.query('offset')
		);
		c.header('X-Total-Count', String(total));
		return c.json(filas, 200);
	}
});

const EstadoInput = v.object({ estado: v.string() });

// PATCH /admin/reportes/:id: cambia estado (pendiente|revisado|descartado).
export const reporteEstadoHandler = handler({
	body: EstadoInput,
	handler: async (c, { body }) => {
		const admin = usuarioDe(c);
		const id = c.req.param('id') as string;
		const fila = await cambiarEstadoReporte(id, body.estado);
		console.info(JSON.stringify({ evento: 'reporte moderado', ...{ reporteId: id, actor: admin.userId, ip: ipDe(c) } }));
		return c.json(fila, 200);
	}
});

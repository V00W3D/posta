/**
 * @module ui30-auditoria
 * @description Tests de UI-30: la pestaña Auditoría lista actor, acción,
 *              objeto, IP y fecha con filtros y paginación, sin edición.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const panel = readFileSync('src/routes/admin/panel.svelte', 'utf8');
const api = readFileSync('src/lib/features/admin/api.ts', 'utf8');

// Recorta la rama de auditoría: tabla (del {:else} de pestañas) + detalle.
const marcaAudit = panel.indexOf('aria-label="Auditoría"');
const inicioRama = panel.lastIndexOf('{:else}', marcaAudit);
const tablaAuditoria = panel.slice(inicioRama, marcaAudit + 3000);
const detalleAuditoria = panel.slice(
	panel.indexOf('{:else if detalleAuditoria}'),
	panel.indexOf('{:else if detalleAuditoria}') + 1500
);
const ramaAuditoria = tablaAuditoria + detalleAuditoria;

describe('UI-30 auditoría', () => {
	it('CA-UI-30-01: la vista no ofrece acciones de edición ni borrado', () => {
		for (const verbo of ['Editar', 'Borrar', 'Eliminar', 'Guardar cambios'])
			expect(ramaAuditoria).not.toContain(verbo);
		expect(ramaAuditoria).not.toMatch(/accionUsuario|accionReporte/);
		expect(ramaAuditoria).not.toMatch(/adminApi\.(cambiarRol|darDeBaja|restaurar|actuarModeracion|resolverReporte)/);
	});
	it('CA-UI-30-01: tabla con actor, acción, objeto, IP y fecha', () => {
		for (const col of ['Actor', 'Acción', 'Objeto', 'IP', 'Fecha'])
			expect(ramaAuditoria).toContain(col);
		expect(panel).toContain('aria-label="Auditoría"');
	});
	it('CA-UI-30-01: filtra y pagina contra GET /admin/auditoria', () => {
		expect(api).toContain("'/admin/auditoria'");
		for (const f of ['filtroAccion', 'filtroActor', 'filtroDesde', 'filtroHasta'])
			expect(panel).toContain(f);
		expect(panel).toContain('listarAuditoria(porPagina, offset');
	});
});

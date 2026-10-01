// TYPE: Functional
// ROLE: Tests de la lógica pura del panel admin.
// RESPONSIBILITY: Rango, filtros locales, teclado y ?tab= del panel.
// MAIN OPERATION: Suite vitest de logica.ts (sin DOM ni red).

import { describe, expect, it } from 'vitest';
import { filtrarUsuariosLocal, debeCargarPanel, moverIndice, pestanaDesdeParam, rangoMostrado, ACCIONES_REPORTE, accionRequiereMotivo, etiquetaAccionReporte, textoAuditoria } from './logica';

describe('rangoMostrado', () => {
	it('primera página llena dice 1–25', () => {
		expect(rangoMostrado(0, 25)).toBe('Mostrando 1–25');
	});
	it('segunda página suma el offset', () => {
		expect(rangoMostrado(25, 10)).toBe('Mostrando 26–35');
	});
	it('sin filas dice 0', () => {
		expect(rangoMostrado(0, 0)).toBe('Mostrando 0');
	});
});

describe('filtrarUsuariosLocal', () => {
	const filas = [
		{ tipo_cuenta: 'persona', created_at: '2026-09-01T10:00:00Z' },
		{ tipo_cuenta: 'empresa', created_at: '2026-09-20T10:00:00Z' },
		{ tipo_cuenta: 'persona', created_at: '2026-09-28T10:00:00Z' }
	];
	it('filtra por tipo de cuenta', () => {
		expect(filtrarUsuariosLocal(filas, { tipo: 'empresa', altaDesde: '', altaHasta: '' })).toHaveLength(1);
	});
	it('filtra por rango de alta', () => {
		const r = filtrarUsuariosLocal(filas, { tipo: '', altaDesde: '2026-09-10', altaHasta: '2026-09-25' });
		expect(r).toHaveLength(1);
	});
	it('sin filtros devuelve todo', () => {
		expect(filtrarUsuariosLocal(filas, { tipo: '', altaDesde: '', altaHasta: '' })).toHaveLength(3);
	});
	it('rango invertido no deja pasar nada', () => {
		const r = filtrarUsuariosLocal(filas, { tipo: '', altaDesde: '2026-09-25', altaHasta: '2026-09-10' });
		expect(r).toHaveLength(0);
	});
});

describe('moverIndice', () => {
	it('baja y sube acotado a la tabla', () => {
		expect(moverIndice(0, 1, 5)).toBe(1);
		expect(moverIndice(0, -1, 5)).toBe(0);
		expect(moverIndice(4, 1, 5)).toBe(4);
	});
	it('sin filas devuelve -1', () => {
		expect(moverIndice(0, 1, 0)).toBe(-1);
	});
});

describe('pestanaDesdeParam', () => {
	it('acepta reportes y auditoria, el resto cae a usuarios', () => {
		expect(pestanaDesdeParam('reportes')).toBe('reportes');
		expect(pestanaDesdeParam('auditoria')).toBe('auditoria');
		expect(pestanaDesdeParam(null)).toBe('usuarios');
		expect(pestanaDesdeParam('root')).toBe('usuarios');
	});
});

describe('debeCargarPanel', () => {
	it('solo el admin autenticado recibe el bundle', () => {
		expect(debeCargarPanel(true, 'admin')).toBe(true);
		expect(debeCargarPanel(true, 'user')).toBe(false);
		expect(debeCargarPanel(false, 'admin')).toBe(false);
		expect(debeCargarPanel(false, null)).toBe(false);
	});
});

describe('CA-UI-29-01 · acciones de reportes', () => {
	it('cubre las cinco acciones de la card con su etiqueta', () => {
		expect(ACCIONES_REPORTE).toEqual(['descartar', 'ocultar', 'restaurar', 'advertir', 'suspender', 'baja']);
		expect(etiquetaAccionReporte('descartar')).toBe('Descartar');
		expect(etiquetaAccionReporte('ocultar')).toBe('Ocultar contenido');
		expect(etiquetaAccionReporte('advertir')).toBe('Advertir');
		expect(etiquetaAccionReporte('suspender')).toBe('Suspender');
		expect(etiquetaAccionReporte('baja')).toBe('Dar de baja');
	});
	it('toda acción destructiva pide motivo (sin motivo no se envía)', () => {
		expect(accionRequiereMotivo('descartar')).toBe(false);
		expect(accionRequiereMotivo('restaurar')).toBe(false);
		for (const a of ['ocultar', 'advertir', 'suspender', 'baja'] as const) {
			expect(accionRequiereMotivo(a)).toBe(true);
		}
	});
	it('toda acción muestra quién quedará en la auditoría', () => {
		expect(textoAuditoria('@admin')).toBe('Se registra en la auditoría como @admin.');
	});
});

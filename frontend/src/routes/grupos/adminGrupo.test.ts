// TYPE: Functional
// ROLE: Tests de la matriz de permisos de administración (UI-25).
// RESPONSIBILITY: Solo adminGrupo.ts: matriz por rol y mensajes.
// MAIN OPERATION: Vitest en entorno node, sin DOM ni red.

import { describe, expect, it } from 'vitest';
import { mensajeFundadorUnico, puedeHacer, type AccionAdmin } from './adminGrupo';

const ACCIONES: AccionAdmin[] = [
	'editar',
	'cambiarRol',
	'expulsar',
	'aceptarSolicitud',
	'invitar',
	'transferir',
	'darDeBaja'
];

describe('CA-UI-25-01 · las acciones reflejan la matriz de permisos por rol', () => {
	it('el fundador puede todo', () => {
		for (const a of ACCIONES) expect(puedeHacer('owner', a)).toBe(true);
	});
	it('el admin gestiona miembros e invita, pero no transfiere ni da de baja', () => {
		expect(puedeHacer('admin', 'editar')).toBe(true);
		expect(puedeHacer('admin', 'cambiarRol')).toBe(true);
		expect(puedeHacer('admin', 'expulsar')).toBe(true);
		expect(puedeHacer('admin', 'aceptarSolicitud')).toBe(true);
		expect(puedeHacer('admin', 'invitar')).toBe(true);
		expect(puedeHacer('admin', 'transferir')).toBe(false);
		expect(puedeHacer('admin', 'darDeBaja')).toBe(false);
	});
	it('el miembro y los roles desconocidos no gestionan nada', () => {
		for (const a of ACCIONES) {
			expect(puedeHacer('miembro', a)).toBe(false);
			expect(puedeHacer('raro', a)).toBe(false);
		}
	});
	it('el único fundador recibe un error explicativo', () => {
		expect(mensajeFundadorUnico()).toMatch(/transfer/i);
	});
});

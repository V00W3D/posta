// TYPE: Functional
// ROLE: Tests de la lógica pura de grupo (UI-15).
// RESPONSIBILITY: Solo grupoUi.ts: slug, roles, permisos y etiqueta del botón.
// MAIN OPERATION: Vitest en entorno node, sin DOM ni red.

import { describe, expect, it } from 'vitest';
import {
	etiquetaAccionPrincipal,
	etiquetaRol,
	normalizarSlug,
	puedeGestionar,
	puedePublicar,
	validarSlugGrupo
} from './grupoUi';

describe('validarSlugGrupo', () => {
	it('acepta un slug válido', () => {
		expect(validarSlugGrupo('vecinos-norte')).toEqual({ ok: true, mensaje: null });
	});
	it('rechaza vacío, corto y con bordes; normaliza mayúsculas', () => {
		expect(validarSlugGrupo('').ok).toBe(false);
		expect(validarSlugGrupo('ab').ok).toBe(false);
		expect(validarSlugGrupo('Vecinos').ok).toBe(true);
		expect(validarSlugGrupo('-vecinos').ok).toBe(false);
		expect(validarSlugGrupo('vecinos_').ok).toBe(false);
		expect(validarSlugGrupo('a'.repeat(31)).ok).toBe(false);
	});
});

describe('normalizarSlug', () => {
	it('recorta y minúsculiza', () => {
		expect(normalizarSlug('  Vecinos-Norte ')).toBe('vecinos-norte');
	});
});

describe('etiquetaRol', () => {
	it('traduce owner/admin y deja Miembro por defecto', () => {
		expect(etiquetaRol('owner')).toBe('Fundador');
		expect(etiquetaRol('admin')).toBe('Admin');
		expect(etiquetaRol('miembro')).toBe('Miembro');
		expect(etiquetaRol('raro')).toBe('Miembro');
	});
});

describe('permisos', () => {
	it('gestionan owner, admin y admin del sitio; nadie más', () => {
		expect(puedeGestionar({ rol: 'owner', estado: 'activo' }, false)).toBe(true);
		expect(puedeGestionar({ rol: 'admin', estado: 'activo' }, false)).toBe(true);
		expect(puedeGestionar({ rol: 'miembro', estado: 'activo' }, false)).toBe(false);
		expect(puedeGestionar({ rol: 'owner', estado: 'solicitud' }, false)).toBe(false);
		expect(puedeGestionar(null, false)).toBe(false);
		expect(puedeGestionar(null, true)).toBe(true);
	});
	it('publica cualquier miembro activo', () => {
		expect(puedePublicar({ rol: 'miembro', estado: 'activo' })).toBe(true);
		expect(puedePublicar({ rol: 'miembro', estado: 'solicitud' })).toBe(false);
		expect(puedePublicar(null)).toBe(false);
	});
});

describe('etiquetaAccionPrincipal', () => {
	it('cubre sin vínculo, solicitud, invitación y miembro', () => {
		expect(etiquetaAccionPrincipal(null)).toBe('Unirme');
		expect(etiquetaAccionPrincipal({ rol: 'miembro', estado: 'solicitud' })).toBe('Solicitud enviada');
		expect(etiquetaAccionPrincipal({ rol: 'miembro', estado: 'invitado' })).toBe('Aceptar invitación');
		expect(etiquetaAccionPrincipal({ rol: 'miembro', estado: 'activo' })).toBe('Miembro');
	});
});

describe('CA-UI-23-01 · sin permiso no hay gestión en el DOM', () => {
	it('el predicado que monta la gestión es falso para todo vínculo sin permiso', () => {
		// La página monta "Administrar"/gestión solo bajo {#if gestiono}
		// donde gestiono = puedeGestionar(membresia, esAdminSitio).
		expect(puedeGestionar(null, false)).toBe(false);
		expect(puedeGestionar({ rol: 'miembro', estado: 'activo' }, false)).toBe(false);
		expect(puedeGestionar({ rol: 'moderador', estado: 'activo' }, false)).toBe(false);
		expect(puedeGestionar({ rol: 'owner', estado: 'solicitud' }, false)).toBe(false);
		expect(puedeGestionar({ rol: 'owner', estado: 'invitado' }, false)).toBe(false);
		expect(puedeGestionar({ rol: 'owner', estado: 'activo' }, false)).toBe(true);
		expect(puedeGestionar({ rol: 'admin', estado: 'activo' }, false)).toBe(true);
	});
});

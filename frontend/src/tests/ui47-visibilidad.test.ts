import { describe, expect, it } from 'vitest';
import {
	VISIBILIDADES,
	defaultVisibilidad,
	opcionesVisibilidad,
	conCandado,
	validarVisibilidad,
	esVisibilidad
} from '$lib/features/postas/visibilidad';
import { ESTILO_DEFAULT, REGLA_DEFAULT, toPostaInput, type PostaFormState } from '$lib/domain/posta';

const base: PostaFormState = {
	categoria: 'ventas',
	titulo: 'Título',
	cuerpo: '',
	etiqueta: '',
	zona: '',
	lat: null,
	lng: null,
	regla: REGLA_DEFAULT,
	extras: {},
	estilo: { ...ESTILO_DEFAULT }
};

describe('UI-47 selector de visibilidad (CU-UI-47-01)', () => {
	it('CA-UI-47-01: el default sale de los ajustes de privacidad', () => {
		expect(VISIBILIDADES.map((o) => o.value)).toEqual([
			'publica',
			'seguidores',
			'cercanos',
			'grupo',
			'solo_yo'
		]);
		expect(defaultVisibilidad({ visibilidad_default: 'seguidores' })).toBe('seguidores');
		expect(defaultVisibilidad({ visibilidad_default: 'cercanos' })).toBe('cercanos');
		expect(defaultVisibilidad({ visibilidad_default: 'solo_yo' })).toBe('solo_yo');
		expect(defaultVisibilidad(null)).toBe('publica');
		expect(defaultVisibilidad({})).toBe('publica');
		expect(defaultVisibilidad({ visibilidad_default: 'grupo' })).toBe('publica');
		expect(defaultVisibilidad({ visibilidad_default: 'rara' })).toBe('publica');
	});

	it('Grupo sin grupo no se ofrece; con grupo sí', () => {
		expect(opcionesVisibilidad(false).some((o) => o.value === 'grupo')).toBe(false);
		expect(opcionesVisibilidad(true).some((o) => o.value === 'grupo')).toBe(true);
		expect(opcionesVisibilidad(false)).toHaveLength(4);
	});

	it('grupo sin slug no valida (el backend da 400 con field=visibilidad)', () => {
		expect(validarVisibilidad('grupo', '')).toContain('grupo');
		expect(validarVisibilidad('grupo', '  ')).toContain('grupo');
		expect(validarVisibilidad('grupo', 'vecinos')).toBeNull();
		expect(validarVisibilidad('seguidores', '')).toBeNull();
		expect(validarVisibilidad('nope' as never, '')).not.toBeNull();
		expect(esVisibilidad('publica')).toBe(true);
		expect(esVisibilidad('nope')).toBe(false);
	});

	it('la vista previa lleva candado si no es pública', () => {
		expect(conCandado('publica')).toBe(false);
		for (const v of ['seguidores', 'cercanos', 'grupo', 'solo_yo'] as const)
			expect(conCandado(v)).toBe(true);
	});

	it('el payload manda visibilidad salvo la pública (default del backend)', () => {
		expect(toPostaInput({ ...base }).visibilidad).toBeUndefined();
		expect(toPostaInput({ ...base, visibilidad: 'publica' }).visibilidad).toBeUndefined();
		expect(toPostaInput({ ...base, visibilidad: 'seguidores' }).visibilidad).toBe('seguidores');
		expect(toPostaInput({ ...base, visibilidad: 'solo_yo' }).visibilidad).toBe('solo_yo');
	});
});

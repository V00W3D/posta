import { describe, expect, it } from 'vitest';
import {
	alfaEstado,
	datoVisible,
	etiquetaCaja,
	geometriaParcela,
	lodDe,
	minisPostas,
	pasoParcela,
	puedeFoto,
	recortarAtributo,
	recortarNombre,
	textoLegible,
	zonasVisibles,
	PARCELA
} from '$lib/features/world/caja';

describe('caja DIS-05', () => {
	it('parcela 160 y avenidas cada 8', () => {
		expect(PARCELA).toBe(160);
		expect(pasoParcela(8) - pasoParcela(7)).toBeGreaterThan(pasoParcela(1) - pasoParcela(0));
		expect(geometriaParcela(2, 3).lado).toBe(160);
	});
	it('LOD por zoom', () => {
		expect(lodDe(0.3)).toBe('techo');
		expect(lodDe(0.5)).toBe('foto');
		expect(lodDe(1)).toBe('texto');
		expect(lodDe(1.5)).toBe('completa');
	});
	it('zonas por LOD y privada sin foto/nombre', () => {
		expect(zonasVisibles('techo', false)).toEqual(['AC']);
		expect(zonasVisibles('completa', false)).toContain('CD');
		expect(zonasVisibles('completa', true)).not.toContain('CI');
		expect(zonasVisibles('completa', true)).not.toContain('CC');
		expect(zonasVisibles('completa', true)).toContain('AD');
	});
	it('texto mínimo 9px efectivos y recortes', () => {
		expect(textoLegible(12, 0.5)).toBe(false);
		expect(textoLegible(12, 1)).toBe(true);
		expect(recortarNombre('a'.repeat(20))).toBe('a'.repeat(14) + '…');
		expect(recortarAtributo('b'.repeat(30))).toBe('b'.repeat(20) + '…');
	});
	it('minis hasta 3 +N y atenuación 35%', () => {
		expect(minisPostas(2)).toEqual({ minis: 2, resto: 0 });
		expect(minisPostas(5)).toEqual({ minis: 3, resto: 2 });
		expect(alfaEstado('no-coincide')).toBe(0.35);
		expect(alfaEstado('normal')).toBe(1);
	});
	it('privada/baja/libre no exponen datos ni foto', () => {
		expect(datoVisible({ username: 'a', n_postas: 1, privada: true }, { foto_url: 'x' })).toEqual({});
		expect(puedeFoto({ username: 'a', n_postas: 1, privada: true }, 'completa', 'http://x/f.png')).toBe(false);
		expect(puedeFoto({ username: 'a', n_postas: 1 }, 'techo', 'http://x/f.png')).toBe(false);
		expect(puedeFoto({ username: 'a', n_postas: 1 }, 'completa', 'http://x/f.png')).toBe(true);
		expect(etiquetaCaja({ username: 'ana', n_postas: 2 })).toBe('Caja de @ana, persona, con 2 postas');
		expect(etiquetaCaja({ username: 'a', n_postas: 0, privada: true })).toBe('Caja privada');
	});
});

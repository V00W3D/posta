import { describe, expect, it } from 'vitest';
import { agruparAvisos, contarSinLeer, destinoAviso, filtrarAvisos, grupoDe, iconoDe } from '$lib/features/social/avisos';
import type { Notificacion } from '$lib/features/social/api';

function aviso(parcial: Partial<Notificacion> = {}): Notificacion {
	return {
		id: 'a',
		tipo: 'adhesion',
		actor_id: null,
		objeto_tipo: 'posta',
		objeto_id: 'p1',
		leida: null,
		created_at: new Date().toISOString(),
		...parcial
	};
}

describe('avisos UI-19', () => {
	it('filtra sin leer (CA-UI-19-01: coincide con el contador)', () => {
		const items = [
			aviso({ id: '1', leida: 'x' }),
			aviso({ id: '2', leida: null, tipo: 'mensaje_directo' }),
			aviso({ id: '3', leida: null, tipo: 'adhesion' })
		];
		expect(filtrarAvisos(items, 'sin-leer').map((n) => n.id)).toEqual(['2', '3']);
		expect(contarSinLeer(items)).toBe(2);
		expect(contarSinLeer(items)).toBe(filtrarAvisos(items, 'sin-leer').length);
		expect(filtrarAvisos(items, 'todos')).toHaveLength(3);
	});

	it('agrupa Hoy/Ayer/Semana/Antes en orden', () => {
		const ahora = new Date('2026-09-30T12:00:00Z').getTime();
		const items = [
			aviso({ id: 'viejo', created_at: '2026-01-01T00:00:00Z' }),
			aviso({ id: 'hoy', created_at: '2026-09-30T10:00:00Z' }),
			aviso({ id: 'ayer', created_at: '2026-09-29T10:00:00Z' })
		];
		expect(grupoDe('2026-09-30T10:00:00Z', ahora)).toBe('Hoy');
		expect(grupoDe('2026-09-29T10:00:00Z', ahora)).toBe('Ayer');
		expect(grupoDe('2026-01-01T00:00:00Z', ahora)).toBe('Antes');
		expect(agruparAvisos(items, ahora).map((g) => g.grupo)).toEqual(['Hoy', 'Ayer', 'Antes']);
	});

	it('destino e icono', () => {
		expect(destinoAviso(aviso({ objeto_tipo: 'posta', objeto_id: '1' }))).toBe('/postas/1');
		expect(destinoAviso(aviso({ objeto_tipo: null, objeto_id: null }))).toBe('/feed');
		expect(iconoDe('seguidor_nuevo')).toBe('user-plus');
		expect(iconoDe('raro')).toBe('bell');
	});
});

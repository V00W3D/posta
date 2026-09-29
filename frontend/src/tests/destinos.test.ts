import { describe, expect, it } from 'vitest';
import { destinosVisibles } from '$lib/features/nav/destinos';

describe('destinosVisibles (UX-01)', () => {
	it('visitante ve solo mapa y feed', () => {
		const ids = destinosVisibles({ autenticado: false, rol: '' }).map((d) => d.id);
		expect(ids).toEqual(['mapa', 'feed']);
	});

	it('usuario ve todo menos admin', () => {
		const ids = destinosVisibles({ autenticado: true, rol: 'user' }).map((d) => d.id);
		expect(ids).toEqual(['mapa', 'feed', 'notificaciones', 'mensajes', 'guardados', 'perfil']);
	});

	it('admin ve también admin', () => {
		const ids = destinosVisibles({ autenticado: true, rol: 'admin' }).map((d) => d.id);
		expect(ids).toContain('admin');
	});
});

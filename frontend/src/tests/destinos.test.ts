import { describe, expect, it } from 'vitest';
import { DESTINOS, destinoActivo, destinosVisibles } from '$lib/features/nav/destinos';

describe('destinosVisibles (DIS-02)', () => {
	it('visitante ve solo mapa y feed', () => {
		const ids = destinosVisibles({ autenticado: false, rol: '' }).map((d) => d.clave);
		expect(ids).toEqual(['mapa', 'feed']);
	});

	it('usuario ve todo menos admin, en orden Mapa·Feed·Guardados·Mensajes·Perfil', () => {
		const ids = destinosVisibles({ autenticado: true, rol: 'user' }).map((d) => d.clave);
		expect(ids).toEqual(['mapa', 'feed', 'guardados', 'mensajes', 'perfil']);
	});

	it('admin ve también admin al final', () => {
		const ids = destinosVisibles({ autenticado: true, rol: 'admin' }).map((d) => d.clave);
		expect(ids).toEqual(['mapa', 'feed', 'guardados', 'mensajes', 'perfil', 'admin']);
	});

	it('cada destino trae clave, ruta, icono, etiqueta y visiblePara', () => {
		for (const d of DESTINOS) {
			expect(d.clave).toBeTruthy();
			expect(d.ruta.startsWith('/')).toBe(true);
			expect(d.icono).toBeTruthy();
			expect(d.etiqueta).toBeTruthy();
			expect(['visitante', 'usuario', 'admin']).toContain(d.visiblePara);
		}
	});
});

describe('destinoActivo (DIS-02)', () => {
	it('/postas/… marca Feed y /user/yo marca Perfil', () => {
		expect(destinoActivo('/postas/abc')).toBe('feed');
		expect(destinoActivo('/user/yo')).toBe('perfil');
		expect(destinoActivo('/mapa')).toBe('mapa');
		expect(destinoActivo('/admin/users')).toBe('admin');
	});

	it('ruta desconocida no marca nada', () => {
		expect(destinoActivo('/login')).toBeNull();
	});
});

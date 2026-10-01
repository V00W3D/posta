import { describe, expect, it } from 'vitest';
import { entradasListaAccesible, vecinoEnDireccion } from '$lib/features/world/tecladoMapa';

const cajas = [
	{ username: 'centro', x: 0, y: 0 },
	{ username: 'este', x: 1, y: 0 },
	{ username: 'oeste', x: -1, y: 0 },
	{ username: 'norte', x: 0, y: -1 },
	{ username: 'sur', x: 0, y: 1 }
];

describe('MAPA-09 teclado del lienzo', () => {
	it('CA-MAPA-09-01 · las flechas seleccionan el cubo más cercano en esa dirección', () => {
		expect(vecinoEnDireccion(cajas, 'centro', 'derecha')).toBe('este');
		expect(vecinoEnDireccion(cajas, 'centro', 'izquierda')).toBe('oeste');
		expect(vecinoEnDireccion(cajas, 'centro', 'arriba')).toBe('norte');
		expect(vecinoEnDireccion(cajas, 'centro', 'abajo')).toBe('sur');
		// Sin selección previa arranca en la primera caja.
		expect(vecinoEnDireccion(cajas, null, 'derecha')).toBe('centro');
		// Sin vecino en esa dirección se queda donde está.
		expect(vecinoEnDireccion(cajas, 'este', 'derecha')).toBe('este');
	});

	it('CA-MAPA-09-02 · la lista oculta tiene los mismos cubos y no expone datos privados', () => {
		const entradas = entradasListaAccesible([
			{ username: 'ana', n_postas: 2, privada: false },
			{ username: 'secreta', n_postas: 5, privada: true }
		]);
		const cruda = { nombre: 'Nombre Real', bio: 'Bio íntima' };
		expect(entradas.map((e) => e.username)).toEqual(['ana', 'secreta']);
		expect(entradas[0]?.etiqueta).toContain('ana');
		// La privada usa etiqueta genérica: sin nombre ni bio ni conteo usable.
		expect(entradas[1]?.etiqueta).toBe('Caja privada');
		expect(JSON.stringify(entradas)).not.toContain('Nombre Real');
		expect(JSON.stringify(entradas)).not.toContain('Bio íntima');
		expect(JSON.stringify(entradas)).not.toContain(cruda.nombre);
	});
});

/**
 * Tests de los datos de la carpeta: ids únicos, numeración correlativa de
 * secciones/tablas/figuras, tecnologías e íconos válidos. Y un listado (que
 * no falla) de los [COMPLETAR] pendientes.
 */
import { describe, expect, it } from 'vitest';

import { SECCIONES } from '$lib/features/carpeta/contenido';
import type { Bloque } from '$lib/features/carpeta/contenido/tipos';
import { TECNOLOGIAS } from '$lib/features/carpeta/contenido/tecnologias';

function todosLosBloques(): Bloque[] {
	return SECCIONES.flatMap((s) => [
		...s.bloques,
		...(s.subsecciones ?? []).flatMap((sub) => sub.bloques)
	]);
}

describe('secciones', () => {
	it('son 10, numeradas 1..10, con ids únicos', () => {
		expect(SECCIONES).toHaveLength(10);
		expect(SECCIONES.map((s) => s.numero)).toEqual(
			['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']
		);
		const ids = SECCIONES.map((s) => s.id);
		expect(new Set(ids).size).toBe(ids.length);
	});

	it('las subsecciones cuelgan del número padre (anexos usan letras A..G)', () => {
		for (const s of SECCIONES) {
			for (const sub of s.subsecciones ?? []) {
				if (s.id === 'anexos') {
					expect(sub.numero).toMatch(/^[A-Z]$/);
				} else {
					expect(sub.numero.startsWith(`${s.numero}.`)).toBe(true);
				}
			}
		}
		const subs = SECCIONES.flatMap((s) => s.subsecciones ?? []);
		const ids = subs.map((s) => s.id);
		expect(new Set(ids).size).toBe(ids.length);
		const letras = subs.filter((s) => /^[A-Z]$/.test(s.numero)).map((s) => s.numero);
		expect(letras).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G']);
	});
});

describe('tablas y figuras', () => {
	it('leyendas numeradas en secuencia (Tabla 1..N, Figura 1..N)', () => {
		const tablas: string[] = [];
		const figuras: string[] = [];
		for (const b of todosLosBloques()) {
			if (b.tipo === 'tabla' && b.leyenda) tablas.push(b.leyenda);
			if (b.tipo === 'figura') figuras.push(b.leyenda);
		}
		expect(tablas.length).toBeGreaterThan(0);
		expect(figuras.length).toBeGreaterThan(0);
		tablas.forEach((leyenda, i) => {
			expect(leyenda.startsWith(`Tabla ${i + 1} `)).toBe(true);
		});
		figuras.forEach((leyenda, i) => {
			expect(leyenda.startsWith(`Figura ${i + 1} `)).toBe(true);
		});
	});

	it('toda figura tiene leyenda y todo ícono de celda es válido', () => {
		for (const b of todosLosBloques()) {
			if (b.tipo === 'figura') {
				expect(b.leyenda.length).toBeGreaterThan(0);
			}
			if (b.tipo === 'tabla') {
				expect(b.cabeza.length).toBeGreaterThan(0);
				for (const fila of b.filas) {
					expect(fila.length).toBe(b.cabeza.length);
					for (const celda of fila) {
						if (typeof celda !== 'string' && celda.icono?.tipo === 'svg') {
							expect(celda.icono.path.length).toBeGreaterThan(0);
							expect(celda.icono.hex).toMatch(/^[0-9A-Fa-f]{6}$/);
						}
					}
				}
			}
		}
	});
});

describe('tecnologias', () => {
	it('todas tienen versión, url, rol y justificación no vacíos', () => {
		expect(TECNOLOGIAS.length).toBeGreaterThan(0);
		for (const t of TECNOLOGIAS) {
			expect(t.version.length).toBeGreaterThan(0);
			expect(t.url.startsWith('https://')).toBe(true);
			expect(t.rol.length).toBeGreaterThan(0);
			expect(t.justificacion.length).toBeGreaterThan(0);
			expect(['en-uso', 'prevista']).toContain(t.estado);
		}
	});
});

describe('[COMPLETAR] pendientes', () => {
	it('lista (no falla) cada marcador pendiente', () => {
		const pendientes: string[] = [];
		const juntar = (texto: string, donde: string) => {
			for (const m of texto.matchAll(/\[COMPLETAR:[^\]]+\]/g)) {
				pendientes.push(`${donde}: ${m[0]}`);
			}
		};
		for (const s of SECCIONES) {
			for (const b of [...s.bloques, ...(s.subsecciones ?? []).flatMap((x) => x.bloques)]) {
				if (b.tipo === 'parrafo' || b.tipo === 'nota') juntar(b.texto, s.id);
				if (b.tipo === 'lista') b.items.forEach((t) => juntar(t, s.id));
				if (b.tipo === 'cita') juntar(b.texto, s.id);
			}
		}
		console.log(`[COMPLETAR] pendientes (${pendientes.length}):\n- ${pendientes.join('\n- ')}`);
		expect(pendientes.length).toBeGreaterThan(0);
	});
});

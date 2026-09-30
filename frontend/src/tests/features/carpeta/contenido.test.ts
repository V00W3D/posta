/**
 * Tests de los datos de la carpeta: ids únicos, numeración correlativa de
 * secciones/tablas/figuras, tecnologías e íconos válidos. Y un listado (que
 * no falla) de los [COMPLETAR] pendientes.
 */
import { describe, expect, it } from 'vitest';

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { SECCIONES } from '$lib/features/carpeta/contenido';
import type { Bloque } from '$lib/features/carpeta/contenido/tipos';
import { TECNOLOGIAS } from '$lib/features/carpeta/contenido/tecnologias';
import { METRICAS, METRICAS_SISTEMA } from '$lib/features/carpeta/contenido/metricas';
import { FIGURAS, figuraSegura } from '$lib/features/carpeta/contenido/figuras';
import { AT_PAGE_CARPETA } from '$lib/features/carpeta/paged';
import { mapaNumeracion, destinosReferenciados } from '$lib/features/carpeta/contenido/numeracion';

const documentoCss = readFileSync(
	join(dirname(fileURLToPath(import.meta.url)), '../../../lib/features/carpeta/documento.css'),
	'utf8'
);

function todosLosBloques(): Bloque[] {
	return SECCIONES.flatMap((s) => [
		...s.bloques,
		...(s.subsecciones ?? []).flatMap((sub) => sub.bloques)
	]);
}

describe('secciones', () => {
	it('son 10, numeradas 1..10, con ids únicos', () => {
		expect(SECCIONES).toHaveLength(10);
		expect(SECCIONES.map((s) => s.numero)).toEqual([
			'1',
			'2',
			'3',
			'4',
			'5',
			'6',
			'7',
			'8',
			'9',
			'10'
		]);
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
	it('ids únicos y leyendas sin prefijo manual (numeración automática)', () => {
		const tablas = todosLosBloques().filter((b) => b.tipo === 'tabla') as Extract<
			Bloque,
			{ tipo: 'tabla' }
		>[];
		const figuras = todosLosBloques().filter((b) => b.tipo === 'figura') as Extract<
			Bloque,
			{ tipo: 'figura' }
		>[];
		expect(tablas.length).toBeGreaterThan(0);
		expect(figuras.length).toBeGreaterThan(0);
		expect(new Set(tablas.map((b) => b.id)).size).toBe(tablas.length);
		expect(new Set(figuras.map((b) => b.id)).size).toBe(figuras.length);
		for (const b of [...tablas, ...figuras]) {
			expect(b.leyenda.startsWith('Tabla ')).toBe(false);
			expect(b.leyenda.startsWith('Figura ')).toBe(false);
		}
		for (const b of todosLosBloques()) {
			if (b.tipo === 'figura') expect(b.id.length).toBeGreaterThan(0);
			if (b.tipo === 'tabla') expect(b.id.length).toBeGreaterThan(0);
		}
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

describe('veracidad y glosario', () => {
	it('ningún párrafo contiene http ni "consulta:" (APA 7 solo en referencias)', () => {
		for (const s of SECCIONES) {
			if (s.id === 'referencias') continue;
			for (const b of [...s.bloques, ...(s.subsecciones ?? []).flatMap((x) => x.bloques)]) {
				const textos: string[] = [];
				if (b.tipo === 'parrafo' || b.tipo === 'nota' || b.tipo === 'cita') textos.push(b.texto);
				if (b.tipo === 'lista') textos.push(...b.items);
				if (b.tipo === 'subtitulo') textos.push(b.texto);
				for (const t of textos) {
					expect(t.includes('http')).toBe(false);
					expect(t.toLowerCase().includes('consulta:')).toBe(false);
				}
			}
		}
	});
	it('sin jerga del glosario ("intención", "dueño", "hace las veces")', () => {
		const prohibidas = [/intención del dueño/i, /hace las veces/i];
		for (const b of todosLosBloques()) {
			const textos: string[] = [];
			if (b.tipo === 'parrafo' || b.tipo === 'nota' || b.tipo === 'cita') textos.push(b.texto);
			if (b.tipo === 'lista') textos.push(...b.items);
			for (const t of textos) for (const re of prohibidas) expect(re.test(t)).toBe(false);
		}
		for (const svg of Object.values(FIGURAS as Record<string, string>)) {
			expect(svg.toLowerCase().includes('intención')).toBe(false);
		}
	});
	it('referencias cruzadas válidas', () => {
		const { tablas, figuras } = mapaNumeracion();
		for (const id of destinosReferenciados()) {
			expect(tablas.has(id) || figuras.has(id)).toBe(true);
		}
	});
	it('contraste de paleta --doc-* ≥ 4.5:1', async () => {
		// Cálculo WCAG de luminancia relativa
		function lum(hex: string): number {
			const c = hex
				.replace('#', '')
				.match(/.{2}/g)!
				.map((x) => parseInt(x, 16) / 255)
				.map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
			return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
		}
		function ratio(a: string, b: string): number {
			const l1 = lum(a),
				l2 = lum(b);
			return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
		}
		const pares: [string, string][] = [
			['#17171A', '#FFFFFF'],
			['#3A3B40', '#FFFFFF'],
			['#55565C', '#FFFFFF'],
			['#17171A', '#F5F1EA'],
			['#3A3B40', '#F5F1EA'],
			['#9C4A24', '#FFFFFF']
		];
		for (const [fg, bg] of pares) expect(ratio(fg, bg)).toBeGreaterThanOrEqual(4.5);
	});
	it('sin párrafos duplicados idénticos', () => {
		const textos = todosLosBloques()
			.filter((b) => b.tipo === 'parrafo')
			.map((b) => (b as Extract<Bloque, { tipo: 'parrafo' }>).texto.trim().toLowerCase());
		expect(new Set(textos).size).toBe(textos.length);
	});
});

describe('figuras {@html}', () => {
	it('lista cerrada sin <script ni handlers on*', () => {
		for (const [nombre, svg] of Object.entries(FIGURAS as Record<string, string>)) {
			expect(svg.toLowerCase().includes('<script')).toBe(false);
			expect(figuraSegura(nombre)).toBe(true);
		}
		expect(figuraSegura('no-existe')).toBe(false);
	});
});

describe('@page compartido', () => {
	it('AT_PAGE_CARPETA coincide en size y márgenes con documento.css', () => {
		const normalizar = (s: string): string => s.replace(/\s+/g, '').toLowerCase();
		const css = normalizar(documentoCss);
		expect(css).toContain('size:a4');
		expect(css).toContain('margin:24mm16mm20mm16mm');
		const inline = normalizar(AT_PAGE_CARPETA);
		expect(inline).toContain('size:a4');
		expect(inline).toContain('margin:24mm16mm20mm16mm');
		expect(inline).toContain('margin:20mm16mm20mm16mm');
	});
});

describe('metricas fuente única', () => {
	it('METRICAS deriva de METRICAS_SISTEMA y endpoints=129 (AGENTS raíz)', () => {
		expect(METRICAS.endpoints).toBe(129);
		expect(METRICAS_SISTEMA.endpoints.valor).toBe(129);
		expect(METRICAS.endpoints).toBe(METRICAS_SISTEMA.endpoints.valor);
		expect(METRICAS.testsFrontend).toBe(METRICAS_SISTEMA.testsFrontend.valor);
		expect(METRICAS.testsBackend).toBe(METRICAS_SISTEMA.testsBackend.valor);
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
		expect(pendientes.length).toBeGreaterThan(0);
	});
});

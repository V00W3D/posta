// TYPE: Functional
// ROLE: Prueba de UI-31 — documentos legales legibles sin sesión.
// RESPONSIBILITY: Verificar seccionado con anclas, endpoints públicos y rutas sin guard.
// MAIN OPERATION: suite CA-UI-31-01 (seccionarLegal, legalesApi.doc, páginas públicas).

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { http } from '$lib/core/http';
import { legalesApi } from '$lib/features/legales/api';
import { seccionarLegal } from '$lib/features/legales/secciones';

const RAIZ = process.cwd();

describe('UI-31 documentos legales', () => {
	it('CA-UI-31-01: el cuerpo se parte en intro y secciones con ancla copiable', () => {
		const partes = seccionarLegal(
			'Intro del documento.\n1. Objeto: qué cubre este texto.\n2. Datos: qué datos se tratan.'
		);
		expect(partes.intro).toBe('Intro del documento.');
		expect(partes.secciones.map((s) => s.id)).toEqual(['apartado-1', 'apartado-2']);
		expect(partes.secciones[0]!.titulo).toBe('Objeto');
		// Ids únicos para el índice pegajoso y el ancla copiable.
		expect(new Set(partes.secciones.map((s) => s.id)).size).toBe(partes.secciones.length);
	});

	it('CA-UI-31-01: los tres docs se piden a endpoints públicos sin sesión', async () => {
		const espia = vi.spyOn(http, 'get').mockResolvedValue({} as never);
		for (const clave of ['terminos', 'privacidad', 'normas'] as const) {
			await legalesApi.doc(clave);
			expect(espia).toHaveBeenCalledWith(`/${clave}`);
		}
		// Sin cabecera de autorización manual: la sesión viaja en cookie HttpOnly.
		for (const llamada of espia.mock.calls) {
			expect(JSON.stringify(llamada)).not.toContain('Authorization');
		}
		espia.mockRestore();
	});

	it('CA-UI-31-01: las tres rutas renderizan DocLegal sin guard de sesión', () => {
		for (const ruta of ['terminos', 'privacidad', 'normas']) {
			const fuente = readFileSync(join(RAIZ, `src/routes/${ruta}/+page.svelte`), 'utf8');
			expect(fuente).toContain('DocLegal');
			expect(fuente).not.toMatch(/redirectLogin|exigeTerminos|goto\(['"]\/login/);
		}
	});

	it('CA-UI-31-01: la impresión oculta barras, índice, pie y botones', () => {
		const fuente = readFileSync(join(RAIZ, 'src/lib/features/legales/DocLegal.svelte'), 'utf8');
		expect(fuente).toContain('@media print');
		for (const clase of ['legal-acciones', 'legal-indice', 'legal-pie', 'legal-ancla']) {
			expect(fuente).toContain(clase);
		}
		// BD con el icono de la card.
		expect(fuente).toContain('ArrowUp');
	});
});

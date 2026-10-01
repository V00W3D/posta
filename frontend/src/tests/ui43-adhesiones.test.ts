import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { armarAdhesionPayload, filasAdhesion } from '$lib/features/postas/detalle';
import { esVerboDeCategoria, verbosDe } from '$lib/domain/posta';

const fuente = readFileSync(join(process.cwd(), 'src/routes/postas/[id]/+page.svelte'), 'utf8');

describe('UI-43 adhesiones', () => {
	it('CA-UI-43-01: solo se ofrecen los verbos de la categoría', () => {
		const verbos = verbosDe('propuesta');
		expect(verbos.length).toBeGreaterThan(0);
		const filas = filasAdhesion('propuesta', { me_sumo: 3, inventado: 9 }, verbosDe);
		expect(filas.map((f) => f.tipo)).toEqual([...verbos]);
		expect(filas.find((f) => f.tipo === 'me_sumo')?.conteo).toBe(3);
		// La sección itera filasAdhesion, no Object.entries(conteos)
		expect(fuente).toContain('filasAdhesion(posta.categoria, conteos, verbosDe)');
		expect(fuente).not.toContain('Object.entries(conteos)');
	});

	it('monto solo con ofrecer; verbo inválido da error local (400 del backend)', () => {
		expect(armarAdhesionPayload('me_sumo', 'propuesta', undefined, esVerboDeCategoria)).toEqual({
			tipo: 'me_sumo'
		});
		const invalido = armarAdhesionPayload('voy', 'propuesta', undefined, esVerboDeCategoria);
		expect(invalido).toHaveProperty('error');
		const montoMal = armarAdhesionPayload('me_sumo', 'propuesta', '100', esVerboDeCategoria);
		expect(montoMal).toHaveProperty('error');
		// ofrecer acepta monto opcional
		const ofrecer = verbosDe('venta_oferta').includes('ofrecer')
			? armarAdhesionPayload('ofrecer', 'venta_oferta', '100', esVerboDeCategoria)
			: armarAdhesionPayload(verbosDe('venta_oferta')[0], 'venta_oferta', undefined, esVerboDeCategoria);
		expect(ofrecer).toHaveProperty('tipo');
		expect(fuente).toContain('esVerboDeCategoria');
	});

	it('bloqueado (404) recarga al estado no disponible', () => {
		expect(fuente).toContain('estado === 404');
		expect(fuente).toContain('await detalle.reload()');
	});
});

import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { redireccionLogin } from '$lib/features/postas/detalle';

const fuente = readFileSync(join(process.cwd(), 'src/routes/postas/[id]/+page.svelte'), 'utf8');

describe('detalle UI-42', () => {
	it('CA-UI-42-01 · el visitante es llevado a /login?redirect= al intentar guardar', () => {
		// guardar() exige sesión y redirige al detalle actual.
		expect(redireccionLogin('abc')).toBe('/login?redirect=%2Fpostas%2Fabc');
		expect(fuente).toMatch(/async function guardar\(\)[\s\S]*?exigirSesion/);
		expect(fuente).toMatch(/async function exigirSesion[\s\S]*?redireccionLogin/);
	});

	it('AD: Guardar (Bookmark) y Compartir a la izquierda de Ellipsis; Silenciar y Reportar para no autores', () => {
		expect(fuente).toContain('nombre="Bookmark"');
		expect(fuente).toContain('Guardar');
		expect(fuente).toContain('>Compartir<');
		expect(fuente).toContain('nombre="Ellipsis"');
		expect(fuente).toMatch(/\{#if !esMia\}[\s\S]*?Silenciar/);
		expect(fuente).toContain('>Reportar<');
		expect(fuente).toContain('silenciarA');
	});

	it('capas: ventanas de reporte (UI-36) y de compartir (UI-38)', () => {
		expect(fuente).toContain('ReportarModal');
		expect(fuente).toContain('CompartirModal');
	});
});

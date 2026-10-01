import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { load } from '../routes/+page';

const aqui = dirname(fileURLToPath(import.meta.url));
const routes = join(aqui, '..', 'routes');
const leer = (ruta: string): string => readFileSync(join(routes, ruta), 'utf8');

async function redireccionDeLoad(): Promise<{ status: number; location: string }> {
	try {
		await (load as (a: object) => unknown)({});
		throw new Error('el load de / no redirigió');
	} catch (e) {
		if (e instanceof Error && e.message === 'el load de / no redirigió') throw e;
		return e as { status: number; location: string };
	}
}

describe('raíz UI-01', () => {
	it('CA-UI-01-01: el load de / redirige 307 a /feed sin mirar sesión ni query', async () => {
		// Con y sin sesión da igual: el load no lee cookies ni query.
		const r = await redireccionDeLoad();
		expect(r?.status).toBe(307);
		expect(r?.location).toBe('/feed');
	});

	it('CA-UI-01-02: la redirección sale del load, que reemplaza el historial', async () => {
		// Los redirect lanzados desde load los aplica el router con
		// replaceState: nunca crean entrada, así que Atrás no vuelve a /.
		// Evidencia: el redirect vive en +page.ts (load), no en un goto
		// tras montar en +page.svelte.
		const ts = leer('+page.ts');
		const svelte = leer('+page.svelte');
		expect(ts).toContain('redirect(307');
		expect(ts).toContain("'/feed'");
		expect(svelte).not.toContain('goto');
		await expect(redireccionDeLoad()).resolves.toMatchObject({ status: 307 });
	});

	it('CA-UI-01-03: /postas/:id y /mapa son rutas propias sin pasar por /', () => {
		expect(existsSync(join(routes, 'postas', '[id]', '+page.svelte'))).toBe(true);
		expect(existsSync(join(routes, 'mapa', '+page.svelte'))).toBe(true);
		// Ningún guard global manda a esas rutas por la raíz.
		expect(leer('+layout.svelte')).not.toContain("goto('/'");
		expect(leer('+layout.svelte')).not.toContain('redirect');
	});

	it('la raíz no muestra portada ni bienvenida', () => {
		const svelte = leer('+page.svelte');
		expect(svelte).not.toMatch(/portada|bienvenida|tutorial/i);
	});
});

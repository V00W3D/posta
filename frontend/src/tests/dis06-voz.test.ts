// TYPE: Functional
// ROLE: Anti texto de error escrito a mano en componentes
// RESPONSIBILITY: Verificar que la voz de errores sale del archivo de mensajes
// MAIN OPERATION: Aserta microcopys fijos y ausencia de literales prohibidos
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import { VACIO_FEED, ERROR_RED, ERROR_CARGA, VACIO_404, VACIOS } from '$lib/voz/mensajes';

function listar(raiz: string, acc: string[] = []): string[] {
	for (const e of readdirSync(raiz)) {
		const p = join(raiz, e);
		const st = statSync(p);
		if (st.isDirectory()) {
			if (e === 'carpeta' || e === 'assets') continue;
			listar(p, acc);
		} else if (p.endsWith('.svelte') || p.endsWith('.ts')) acc.push(p);
	}
	return acc;
}

describe('DIS-06: voz única en archivo de mensajes', () => {
	it('expone los 4 microcopys fijos', () => {
		expect(VACIO_FEED.titulo).toBe('Todavía no hay papelitos por acá');
		expect(VACIO_FEED.texto).toBe('¿Publicás el primero?');
		expect(ERROR_RED).toBe('Se cortó la conexión. Revisá tu internet y reintentá.');
		expect(VACIO_404).toBe('Este papelito ya no está clavado.');
		expect(ERROR_CARGA).toBe('No pudimos cargar esto');
		expect(Object.keys(VACIOS)).toEqual(['feed', 'mapa', 'mensajes', 'avisos', 'guardados', 'privado']);
	});
	it('ningún componente escribe "Error 500" ni "No se pudo" a mano', () => {
		const raiz = join(process.cwd(), 'src');
		const archivos = listar(raiz).filter((p) => !p.includes('tests/') && !p.includes('voz/mensajes'));
		const malos: string[] = [];
		for (const p of archivos) {
			const t = readFileSync(p, 'utf8');
			if (/Error 500/.test(t)) malos.push(p);
			if (/No pudimos cargar esto/.test(t) && !p.endsWith('EstadoVista.svelte') && !p.includes('voz/mensajes'))
				malos.push(p + ' (literal de error a mano)');
			const sinCaida = t.replace(/caida\('[^']*'\)/g, '');
			const m = sinCaida.match(/['"`]No se pudo [^'"`]+['"`]|No pudimos [a-záéíóúñ]+/);
			if (m) malos.push(`${p} (literal a mano: ${m[0].slice(0, 60)})`);
			if (/Bienvenidx|Aceptadx|Rechazadx/.test(t)) malos.push(`${p} (lenguaje con x, no rioplatense)`);
		}
		expect(malos).toEqual([]);
	});
	it('caida() frasea con la voz de la app', async () => {
		const { caida } = await import('$lib/voz/mensajes');
		expect(caida('cargar la lista')).toBe('No se pudo cargar la lista');
		expect(caida('  ')).toBe('No pudimos cargar esto');
	});
	it('marca presente y sin COMPLETAR', () => {
		for (const f of ['static/favicon.svg', 'static/apple-touch-icon.svg', 'static/manifest.webmanifest', 'static/social.svg', 'static/icon-192.svg', 'static/icon-512.svg']) {
			const p = join(process.cwd(), f);
			expect(existsSync(p), f).toBe(true);
			expect(readFileSync(p, 'utf8')).not.toMatch(/COMPLETAR/);
		}
	});
});

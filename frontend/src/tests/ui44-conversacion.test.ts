import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
	TEXTO_RESUELTA,
	accionAceptar,
	descartarSugerencia,
	encuentroFijadoDe,
	mensajeOptimista,
	mostrarContador
} from '$lib/features/postas/conversacion';

const charla = readFileSync(join(process.cwd(), 'src/lib/features/postas/PostaCharla.svelte'), 'utf8');
const encuentroSrc = readFileSync(
	join(process.cwd(), 'src/lib/features/postas/PostaCharlaEncuentro.svelte'),
	'utf8'
);
const detalleSrc = readFileSync(join(process.cwd(), 'src/routes/postas/[id]/+page.svelte'), 'utf8');

describe('UI-44 conversación', () => {
	it('CA-UI-44-01: el mensaje optimista aparece antes de la respuesta (pendiente)', () => {
		const m = mensajeOptimista('p1', 'yo', 'Hola');
		expect(m.pendiente).toBe(true);
		expect(m.cuerpo).toBe('Hola');
		expect(charla).toContain('mensajes = [...mensajes, optimista]');
		const burbuja0 = readFileSync(
			join(process.cwd(), 'src/lib/features/postas/PostaCharlaMensaje.svelte'),
			'utf8'
		);
		expect(burbuja0).toContain('Reintentar');
		expect(charla).toContain('onreintentar');
	});

	it('posta resuelta: campo deshabilitado con el texto exacto de la card', () => {
		expect(TEXTO_RESUELTA).toBe('Esta posta ya está resuelta');
		expect(charla).toContain('Esta posta ya está resuelta');
		expect(charla).toContain('posta.resolved');
	});

	it('contador desde 800/1000', () => {
		expect(mostrarContador(799)).toBe(false);
		expect(mostrarContador(800)).toBe(true);
		expect(charla).toContain('texto.length >= 800');
	});

	it('CA-UI-44-02: la conversación es aria-live polite', () => {
		expect(charla).toContain('aria-live="polite"');
	});

	it('CA-UI-44-03: Aceptar fija el encuentro y Descartar no cambia nada', () => {
		expect(accionAceptar({ accion: 'fijar_encuentro' })).toBe('abrir-encuentro');
		const ds = [
			{ accion: 'fijar_encuentro', tipo: 'x', resumen: 'r' },
			{ accion: 'otro', tipo: 'y', resumen: 's' }
		];
		expect(descartarSugerencia(ds, ds[0])).toEqual([ds[1]]);
		expect(encuentroSrc).toContain('Aceptar');
		expect(encuentroSrc).toContain('Descartar');
		expect(encuentroSrc).toContain('mensajesApi.encuentro');
	});

	it('CD: Encuentro fijado si existe', () => {
		const items = [
			{ kind: 'attribute', label: 'x', data: { key: 'lugar_encuentro', value: 'Plaza' }, position: 0 },
			{ kind: 'date', label: 'encuentro', data: { key: 'cuando', start: 'Mañana' }, position: 1 }
		] as never as Parameters<typeof encuentroFijadoDe>[0];
		expect(encuentroFijadoDe(items, [])).toBe('Plaza — Mañana');
		expect(encuentroFijadoDe([], [{ cuerpo: 'Encuentro fijado: Plaza — Mañana' }])).toBe(
			'Plaza — Mañana'
		);
		expect(encuentroFijadoDe([], [])).toBeNull();
		expect(detalleSrc).toContain('Encuentro fijado');
	});

	it('burbujas: propias a la derecha, ajenas a la izquierda, con editado', () => {
		const burbuja = readFileSync(
			join(process.cwd(), 'src/lib/features/postas/PostaCharlaMensaje.svelte'),
			'utf8'
		);
		expect(burbuja).toContain('bg-brand-soft');
		expect(burbuja).toContain('bg-paper-raised');
		expect(burbuja).toContain('editado');
	});
});

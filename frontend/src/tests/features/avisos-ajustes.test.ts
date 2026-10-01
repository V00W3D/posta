import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { TIPOS_AVISO, alternarAviso, patchAvisos } from '$lib/features/ajustes/avisos-ajustes';

describe('avisos UI-16', () => {
	it('cubre los 10 tipos de aviso del backend', () => {
		expect(TIPOS_AVISO.map((t) => t.clave)).toEqual([
			'seguidor_nuevo',
			'solicitud_seguimiento',
			'solicitud_aceptada',
			'adhesion',
			'mensaje_posta',
			'mensaje_directo',
			'resuelta',
			'invitacion_grupo',
			'solicitud_grupo',
			'moderacion'
		]);
	});

	it('CA-UI-16-01 · una preferencia apagada corta el aviso (body con false)', () => {
		const avisos = { seguidor_nuevo: true, adhesion: true };
		const body = patchAvisos(avisos, 'seguidor_nuevo', false);
		expect(body).toEqual({ avisos: { seguidor_nuevo: false, adhesion: true } });
		// El backend corta el aviso cuando el valor es false (SOC-13, CA-SOC-13-03).
		expect(body.avisos['seguidor_nuevo']).toBe(false);
	});

	it('alternar no muta el mapa original', () => {
		const avisos = { adhesion: true };
		const nuevo = alternarAviso(avisos, 'adhesion', false);
		expect(avisos).toEqual({ adhesion: true });
		expect(nuevo).toEqual({ adhesion: false });
	});

	it('la sección /ajustes/avisos monta la tabla con los dos canales', () => {
		const shell = readFileSync('src/lib/features/ajustes/AjustesShell.svelte', 'utf8');
		expect(shell).toContain('AvisosAjustes');
		const vista = readFileSync('src/lib/features/ajustes/AvisosAjustes.svelte', 'utf8');
		expect(vista).toContain('En la app');
		expect(vista).toContain('Email');
		expect(vista).toContain('/me/ajustes');
	});
});

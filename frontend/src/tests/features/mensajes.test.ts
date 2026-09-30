import { describe, expect, it } from 'vitest';
import { agruparPorDia, etiquetaDia, filtrarBandeja, horaCorta, MENSAJE_AVISO, MENSAJE_MAX, vistoUltimoPropio } from '$lib/features/mensajes/chat';
import type { Conversacion, MensajeDirecto } from '$lib/features/mensajes/api';

function conv(parcial: Partial<Conversacion> = {}): Conversacion {
	return {
		conversacion_id: 'c1',
		con: { username: 'maria' },
		ultimo_mensaje: { cuerpo: 'hola', created_at: '2026-09-30T10:00:00Z', author_id: 'u2' },
		no_leidos: 0,
		silenciada: false,
		solicitud: false,
		ultimo_mensaje_at: '2026-09-30T10:00:00Z',
		...parcial
	};
}

function msg(parcial: Partial<MensajeDirecto> = {}): MensajeDirecto {
	return { id: 'm', author_id: 'yo', cuerpo: 'hola', editado_at: null, created_at: '2026-09-30T10:00:00Z', ...parcial };
}

describe('mensajes UI-13', () => {
	it('separa chats de solicitudes y filtra por texto', () => {
		const items = [
			conv({ conversacion_id: '1', solicitud: false }),
			conv({ conversacion_id: '2', solicitud: true, con: { username: 'pedro' } }),
			conv({ conversacion_id: '3', solicitud: false, con: { username: 'ana' }, ultimo_mensaje: { cuerpo: 'precio final', created_at: 'x', author_id: 'u' } })
		];
		expect(filtrarBandeja(items, '', 'chats').map((c) => c.conversacion_id)).toEqual(['1', '3']);
		expect(filtrarBandeja(items, '', 'solicitudes').map((c) => c.conversacion_id)).toEqual(['2']);
		expect(filtrarBandeja(items, 'precio', 'chats').map((c) => c.conversacion_id)).toEqual(['3']);
		expect(filtrarBandeja(items, 'MARIA', 'chats').map((c) => c.conversacion_id)).toEqual(['1']);
	});

	it('etiqueta Hoy/Ayer/fecha', () => {
		const ahora = new Date('2026-09-30T12:00:00-03:00').getTime();
		expect(etiquetaDia('2026-09-30T10:00:00-03:00', ahora)).toBe('Hoy');
		expect(etiquetaDia('2026-09-29T10:00:00-03:00', ahora)).toBe('Ayer');
		expect(etiquetaDia('2026-01-01T10:00:00-03:00', ahora)).not.toBe('Hoy');
	});

	it('agrupa por día en orden', () => {
		const grupos = agruparPorDia([
			msg({ id: '1', created_at: '2026-09-29T10:00:00Z' }),
			msg({ id: '2', created_at: '2026-09-29T11:00:00Z' }),
			msg({ id: '3', created_at: '2026-09-30T10:00:00Z' })
		]);
		expect(grupos).toHaveLength(2);
		expect(grupos[0]?.items.map((m) => m.id)).toEqual(['1', '2']);
		expect(grupos[1]?.items.map((m) => m.id)).toEqual(['3']);
		expect(agruparPorDia([])).toEqual([]);
	});

	it('visto solo si el otro escribió después de mi último mensaje', () => {
		expect(vistoUltimoPropio([], 'yo')).toBe(false);
		expect(vistoUltimoPropio([msg({ author_id: 'yo' })], 'yo')).toBe(false);
		expect(
			vistoUltimoPropio([msg({ id: '1', author_id: 'yo' }), msg({ id: '2', author_id: 'otro' })], 'yo')
		).toBe(true);
		expect(vistoUltimoPropio([msg({ author_id: 'otro' })], 'yo')).toBe(false);
	});

	it('límites y hora corta', () => {
		expect(MENSAJE_MAX).toBe(1000);
		expect(MENSAJE_AVISO).toBe(800);
		expect(horaCorta('2026-09-30T13:05:00Z')).toMatch(/\d{1,2}:\d{2}/);
	});
});

/**
 * @module ui21-conversacion-test
 * @description Tests UI-21 (conversación directa): scroll sin recargar
 *              (debeBajarAlRecibir) y anuncio con autor y hora (etiquetaMensaje),
 *              más agrupación por día y recibo Visto del hilo.
 */
import { describe, expect, it } from 'vitest';
import {
	agruparPorDia,
	debeBajarAlRecibir,
	etiquetaMensaje,
	vistoUltimoPropio
} from '$lib/features/mensajes/chat';
import type { MensajeDirecto } from '$lib/features/mensajes/api';

function msg(parcial: Partial<MensajeDirecto> = {}): MensajeDirecto {
	return {
		id: parcial.id ?? 'm1',
		author_id: parcial.author_id ?? 'yo',
		cuerpo: parcial.cuerpo ?? 'hola',
		editado_at: parcial.editado_at ?? null,
		created_at: parcial.created_at ?? new Date().toISOString()
	};
}

describe('UI-21 conversacion', () => {
	it('CA-UI-21-01: baja solo si estaba cerca del fondo (leer viejos no mueve)', () => {
		expect(debeBajarAlRecibir(true)).toBe(true);
		expect(debeBajarAlRecibir(false)).toBe(false);
	});

	it('CA-UI-21-02: cada mensaje se anuncia con autor y hora', () => {
		expect(etiquetaMensaje(true, 'pedro', '10:30', 'hola')).toBe('Vos, 10:30: hola');
		expect(etiquetaMensaje(false, 'pedro', '10:31', 'qué tal')).toBe('pedro, 10:31: qué tal');
	});

	it('agrupa por día y marca Visto bajo el último propio', () => {
		const hoy = new Date().toISOString();
		const ayer = new Date(Date.now() - 86_400_000).toISOString();
		const grupos = agruparPorDia([msg({ id: 'a', created_at: ayer }), msg({ id: 'b', created_at: hoy })]);
		expect(grupos).toHaveLength(2);
		expect(vistoUltimoPropio([msg({ author_id: 'yo' }), msg({ author_id: 'otro' })], 'yo')).toBe(true);
		expect(vistoUltimoPropio([msg({ author_id: 'yo' })], 'yo')).toBe(false);
	});
});

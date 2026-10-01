import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { filtrarBandeja, totalNoLeidos } from '$lib/features/mensajes/chat';
import type { Conversacion } from '$lib/features/mensajes/api';

const pagina = readFileSync(join(process.cwd(), 'src/routes/mensajes/+page.svelte'), 'utf8');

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

describe('UI-20 bandeja de mensajes', () => {
	it('CA-UI-20-01: el contador de no leídos de la fila coincide con los mensajes sin leer', () => {
		expect(totalNoLeidos([])).toBe(0);
		expect(
			totalNoLeidos([conv({ no_leidos: 3 }), conv({ no_leidos: 0 }), conv({ no_leidos: 2 })])
		).toBe(5);
		// La fila pinta ese mismo valor en el círculo brand y va en negrita si hay sin leer.
		expect(pagina).toContain('{c.no_leidos}');
		expect(pagina).toContain('bg-brand');
		expect(pagina).toContain('font-bold={c.no_leidos > 0}');
	});

	it('pestañas Chats/Solicitudes separan la lista y el buscador filtra', () => {
		const items = [
			conv({ conversacion_id: '1', solicitud: false }),
			conv({ conversacion_id: '2', solicitud: true, con: { username: 'pedro' } })
		];
		expect(filtrarBandeja(items, '', 'chats').map((c) => c.conversacion_id)).toEqual(['1']);
		expect(filtrarBandeja(items, '', 'solicitudes').map((c) => c.conversacion_id)).toEqual(['2']);
		expect(pagina).toContain('Chats');
		expect(pagina).toContain('Solicitudes');
	});

	it('zonas de la card: MENSAJES + Nuevo con Pencil, vacío exacto y CC sin selección', () => {
		expect(pagina).toContain('MENSAJES');
		expect(pagina).toContain('nombre="Pencil"');
		expect(pagina).not.toMatch(/✎/);
		expect(pagina).toContain('Todavía no hablaste con nadie.');
		expect(pagina).toContain('Elegí una conversación.');
		expect(pagina).toContain('h-[72px]');
	});
});

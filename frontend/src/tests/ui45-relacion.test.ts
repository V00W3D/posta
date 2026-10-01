// TYPE: Functional
// ROLE: Tests UI-45 — etiqueta del botón de vínculo.
// RESPONSIBILITY: Verificar que el botón refleja el estado real.
// MAIN OPERATION: etiquetaVinculo — estados → etiqueta.

import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { etiquetaVinculo } from '$lib/features/world/vinculo';

describe('CA-UI-45-01: el botón refleja el estado real del vínculo', () => {
	it('ninguno → Seguir, sigue → Siguiendo, pendiente → Solicitado', () => {
		expect(etiquetaVinculo('ninguno')).toBe('Seguir');
		expect(etiquetaVinculo('sigue')).toBe('Siguiendo');
		expect(etiquetaVinculo('pendiente')).toBe('Solicitado');
	});

	it('el perfil tiene Seguir + Mensaje y el menú Silenciar/Bloquear/Reportar/Compartir', () => {
		const perfil = readFileSync(join(process.cwd(), 'src/routes/user/[username]/+page.svelte'), 'utf8');
		expect(perfil).toContain('BotonSeguir');
		expect(perfil).toContain('irAMensaje');
		expect(perfil).toContain('>Mensaje<');
		for (const item of ['Silenciar', 'Bloquear', 'Reportar', 'Compartir perfil']) {
			expect(perfil).toContain(item);
		}
	});

	it('la tarjeta del mapa tiene Seguir junto a Ver perfil', () => {
		const tarjeta = readFileSync(join(process.cwd(), 'src/lib/features/world/TarjetaCuenta.svelte'), 'utf8');
		expect(tarjeta).toContain('BotonSeguir');
		expect(tarjeta).toContain('Ver perfil');
	});
});

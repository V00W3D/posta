import { describe, expect, it } from 'vitest';
import { exigeTerminos, urlAceptacionTerminos } from '$lib/features/legales/terminos';

describe('UI-40 aceptación de términos', () => {
	it('CA-UI-40-01: sin aceptar se bloquea toda ruta protegida', () => {
		for (const r of ['/mapa', '/feed', '/postas/123', '/admin', '/cuenta']) {
			expect(exigeTerminos(r, false)).toBe(true);
		}
	});
	it('CA-UI-40-01: aceptado o ruta pública no se bloquea', () => {
		expect(exigeTerminos('/mapa', true)).toBe(false);
		for (const r of ['/login', '/terminos', '/terminos?pendiente=1', '/privacidad', '/normas', '/']) {
			expect(exigeTerminos(r, false)).toBe(false);
		}
	});
	it('la URL de aceptación conserva el destino interno', () => {
		expect(urlAceptacionTerminos('/mapa')).toBe('/terminos?pendiente=1&redirect=%2Fmapa');
		expect(urlAceptacionTerminos('https://evil.test/x')).toBe('/terminos?pendiente=1&redirect=%2Fmapa');
		expect(urlAceptacionTerminos(null)).toBe('/terminos?pendiente=1&redirect=%2Fmapa');
	});
});

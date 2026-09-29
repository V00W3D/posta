import { describe, expect, it } from 'vitest';
import { destinoSeguro, mensajeErrorLogin } from '$lib/features/auth/login';

describe('login', () => {
	it('redirige a la vista pedida y a /mapa por defecto', () => {
		expect(destinoSeguro('/postas/1')).toBe('/postas/1');
		expect(destinoSeguro(null)).toBe('/mapa');
		expect(destinoSeguro('')).toBe('/mapa');
	});
	it('ignora redirect externo', () => {
		expect(destinoSeguro('https://evil.com')).toBe('/mapa');
		expect(destinoSeguro('//evil.com')).toBe('/mapa');
	});
	it('401 muestra el mensaje genérico y 429 pide esperar', () => {
		expect(mensajeErrorLogin(401)).toBe('Usuario o contraseña incorrectos.');
		expect(mensajeErrorLogin(429)).toMatch(/esperá/);
	});
});

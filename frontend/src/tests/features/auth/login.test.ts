import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { destinoSeguro, mensajeErrorLogin } from '$lib/features/auth/login';

const pagina = readFileSync(new URL('../../../routes/login/+page.svelte', import.meta.url), 'utf8');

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
	it('CA-UI-03-01: los cuatro estados (401/429/sin verificar/suspendida) existen en la página', () => {
		expect(pagina).toContain('Usuario o contraseña incorrectos.');
		expect(pagina).toContain('Demasiados intentos. Esperá');
		expect(pagina).toContain('Falta verificar tu email.');
		expect(pagina).toContain('Verificar ahora');
		expect(pagina).toContain('Tu cuenta está suspendida');
		expect(pagina).toContain('Cómo apelar');
	});
	it('CA-UI-03-02: el 401 no distingue causa y solo vacía la contraseña con foco', () => {
		expect(mensajeErrorLogin(401)).toBe(mensajeErrorLogin(404));
		expect(pagina).not.toMatch(/usuario inexistente|clave incorrecta/i);
		expect(pagina).toContain("password = ''");
		expect(pagina).toContain('input[name="password"]');
	});
	it('CA-UI-03-03: redirect interno se respeta y externo se ignora', () => {
		expect(destinoSeguro('/guardados')).toBe('/guardados');
		expect(destinoSeguro('https://evil.com/x')).toBe('/mapa');
		expect(destinoSeguro('//evil.com/x')).toBe('/mapa');
	});
	it('CA-UI-03-04: autocomplete para el gestor de contraseñas', () => {
		expect(pagina).toContain('autocomplete="username"');
		expect(pagina).toContain('autocomplete="current-password"');
	});
	it('CA-UI-03-05: foco inicial en el primer campo y Enter envía (form submit)', () => {
		expect(pagina).toContain('autofocus');
		expect(pagina).toContain('<form onsubmit={entrar}');
		expect(pagina).toContain('type="submit"');
	});
	it('UI-03: recordarme presente y AuthLayout con nota de computadora compartida', () => {
		expect(pagina).toContain('Recordarme en este dispositivo');
		expect(pagina).toContain('type="checkbox"');
		expect(pagina).toContain('<AuthLayout');
		expect(pagina).toContain('computadora compartida');
	});
});

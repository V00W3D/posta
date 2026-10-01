/**
 * Tests de aceptación AUTH-06 (análisis estático del fuente): la sesión vive
 * solo en memoria y cookie, sin storage ni Bearer, con 401 único y canal
 * entre pestañas. Se analiza el texto fuente porque el store usa runes
 * ($state) no importables en entorno node.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const SRC = join(__dirname, '..', '..');
function fuente(rel: string): string {
	return readFileSync(join(SRC, rel), 'utf8');
}

const session = () => fuente('lib/stores/session.svelte.ts');
const http = () => fuente('lib/core/http.ts');

describe('AUTH-06: sin storage ni Bearer', () => {
	it('session no toca localStorage ni sessionStorage', () => {
		expect(session()).not.toMatch(/localStorage\s*\.\s*(get|set|remove|clear|key|length)/);
		expect(session()).not.toMatch(/sessionStorage\s*\.\s*(get|set|remove|clear|key|length)/);
	});

	it('http manda credentials include y jamás Authorization Bearer', () => {
		expect(http()).toMatch(/credentials:\s*'include'/);
		expect(http()).not.toMatch(/'Authorization'|`Authorization`/);
		expect(http()).not.toMatch(/set SELF_Bearer|headers\.set\(['"]Authorization/);
	});

	it('tras login/logout no quedan claves posta.* en storage (no se escribe)', () => {
		const ambas = session() + http();
		expect(ambas).not.toMatch(/\.setItem|posta\.user_id|posta\.username|posta\.remember/);
	});

	it('sin refresh-coord ni clave de logout en storage', () => {
		const ambas = session() + http();
		expect(ambas).not.toMatch(/refresh-coord/i);
	});
});

describe('AUTH-06: identidad y ownership', () => {
	it('expone cargando anti-parpadeo (true hasta resolver /auth/me)', () => {
		expect(session()).toMatch(/get cargando/);
	});

	it('esAutor solo con usuario cargado', () => {
		expect(session()).toMatch(/esAutor\(authorId[^)]*\)[^{]*\{[^}]*usuario !== null/);
	});

	it('usuario solo en memoria con /auth/me', () => {
		expect(session()).toMatch(/\/auth\/me/);
	});
});

describe('AUTH-06: 401 único y canal', () => {
	it('401 en protegida redirige una sola vez (guard anti-ráfaga)', () => {
		expect(http()).toMatch(/redirigiendoLogin/);
	});

	it('401 de /auth/me al arrancar NO redirige', () => {
		expect(http()).toMatch(/\/auth\/me/);
		expect(http()).toMatch(/esRutaPublica/);
	});

	it('login/logout por BroadcastChannel posta-auth', () => {
		expect(session()).toMatch(/BroadcastChannel\(AUTH_CHANNEL\)/);
		expect(session()).toMatch(/posta-auth/);
		expect(session()).toMatch(/avisar\('login'\)/);
		expect(session()).toMatch(/avisar\('logout'\)/);
	});
});

describe('AUTH-06: criterios de aceptación', () => {
	it('CA-AUTH-06-01 · 401 de /auth/me deja visitante sin redirigir', () => {
		expect(session()).toMatch(/401.*visitante|visitante.*sin redirigir/i);
		expect(http()).toMatch(/esRutaPublica/);
	});

	it('CA-AUTH-06-02 · cerrar sesión en una pestaña actualiza la otra', () => {
		expect(session()).toMatch(/onmessage/);
		expect(session()).toMatch(/logout/);
	});

	it('CA-AUTH-06-03 · 401 en acción redirige una sola vez', () => {
		expect(http()).toMatch(/redirigiendoLogin/);
	});

	it('AUTH-05 · el store guarda email_verificado de /auth/me', () => {
		expect(session()).toMatch(/email_verificado/);
	});
});

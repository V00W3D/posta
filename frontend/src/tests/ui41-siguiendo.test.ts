// TYPE: Functional
// ROLE: Tests UI-41 — pestaña Siguiendo e invitación a visitante del feed.
// RESPONSIBILITY: Verificar origen=siguiendo, sugerencias e invitación a login.
// MAIN OPERATION: Lee filtros.ts + markup de +page.svelte y afirma el contrato UI-41.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildFeedQuery, parseFeedQuery } from '../routes/feed/filtros';

const PAGE = readFileSync(new URL('../routes/feed/+page.svelte', import.meta.url), 'utf8');

describe('CA-UI-41-01: pestaña Siguiendo muestra solo postas de cuentas seguidas', () => {
	it('parsea y construye ?origen=siguiendo', () => {
		expect(parseFeedQuery(new URLSearchParams('origen=siguiendo')).origen).toBe('siguiendo');
		expect(parseFeedQuery(new URLSearchParams('')).origen).toBe('todo');
		expect(buildFeedQuery(new URLSearchParams(''), { origen: 'siguiendo' })).toBe(
			'/feed?origen=siguiendo'
		);
	});

	it('el feed pide origen=siguiendo al backend y la CD trae Cuentas para seguir', () => {
		expect(PAGE).toMatch(/origen.*siguiendo/);
		expect(PAGE).toMatch(/worldApi\.feed\(LIMITE, offset, \{[\s\S]*?origen/);
		expect(PAGE).toContain('Cuentas para seguir');
		expect(PAGE).toContain('Todavía no seguís a nadie.');
		expect(PAGE).toContain('Ir al mapa');
	});
});

describe('CA-UI-41-02: el visitante ve la invitación a ingresar', () => {
	it('muestra candado, mensaje e Ingresar hacia /login', () => {
		expect(PAGE).toContain('nombre="Lock"');
		expect(PAGE).toContain('Ingresá para ver lo de tu gente.');
		expect(PAGE).toContain('>Ingresar<');
		expect(PAGE).toContain('/login?redirect=/feed?origen=siguiendo');
	});
});

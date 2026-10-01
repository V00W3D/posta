// TYPE: Functional
// ROLE: Tests CA de INFRA-06 (contadores compartidos entre instancias PG).
// RESPONSIBILITY: Verificar que dos instancias PG comparten rate-limit e idempotencia.
// MAIN OPERATION: CA-INFRA-06-01 comparte conteo; CA-INFRA-06-02 reconoce idem-key cross-instancia.
import { describe, test, expect, afterEach } from 'bun:test';
import { ContadoresPg } from '../src/utils/contadores.ts';
import { POLITICAS } from '../src/modules/auth/services/limites.ts';
import { HAS_DB } from './helpers.ts';

afterEach(async () => {
	const c = new ContadoresPg();
	if (HAS_DB) await c.reset().catch(() => {});
});

describe('INFRA-06 contadores compartidos', () => {
	test('CA-INFRA-06-01 dos instancias comparten el conteo de una política', async () => {
		if (!HAS_DB) return;
		const a = new ContadoresPg();
		const b = new ContadoresPg();
		await a.reset();
		const pol = 'mapa_buscar';
		const { ventanaSecs, max } = POLITICAS[pol];
		const mitad = Math.floor(max / 2);
		for (let i = 0; i < mitad; i++) expect(await a.anotar(pol, 'ip:infra06-1', ventanaSecs, max)).toBeNull();
		let cortado: number | null = null;
		for (let i = 0; i < max; i++) {
			cortado = await b.anotar(pol, 'ip:infra06-1', ventanaSecs, max);
			if (cortado != null) break;
		}
		expect(cortado).not.toBeNull();
		await a.reset();
	});

	test('CA-INFRA-06-02 una clave de idempotencia guardada por una instancia se reconoce en la otra', async () => {
		if (!HAS_DB) return;
		const a = new ContadoresPg();
		const b = new ContadoresPg();
		await a.reset();
		await a.idemGuardar('u-infra06', 'k-infra06', { cuerpo: '{"id":"p1"}', location: '/p1', status: 201 });
		expect(await b.idemBuscar('u-infra06', 'k-infra06')).toEqual({ cuerpo: '{"id":"p1"}', location: '/p1', status: 201 });
		await a.reset();
	});
});

// INFRA-03: almacén compartido de contadores (dos instancias comparten;
// idempotencia cross-instancia; caída → auth 429 cerrado, resto sigue).
// TYPE: Functional — tests del almacén Contadores (memoria + PG) y del fail-closed/open.
import { describe, test, expect, afterEach } from 'bun:test';
import { HTTPException } from 'hono/http-exception';
import {
	ContadoresMemoria,
	ContadoresPg,
	usarContadores,
	resetContadores,
	type Contadores
} from '../src/utils/contadores.ts';
import { anotarAsync, limpiarAsync, POLITICAS } from '../src/modules/auth/services/limites.ts';
import { idemBuscarAsync, idemGuardarAsync } from '../src/utils/idempotencia.ts';
import { HAS_DB } from './helpers.ts';

afterEach(async () => {
	await resetContadores();
});

describe('INFRA-03 memoria', () => {
	test('cuenta hasta agotar y perdona con limpiar', async () => {
		usarContadores(new ContadoresMemoria());
		const { ventanaSecs, max } = POLITICAS.recovery;
		for (let i = 0; i < max; i++) {
			expect(await anotarAsync('recovery', 'mail:x')).toBeNull();
		}
		expect(await anotarAsync('recovery', 'mail:x')).not.toBeNull();
		await limpiarAsync('recovery', 'mail:x');
		expect(await anotarAsync('recovery', 'mail:x')).toBeNull();
	});
});

describe('INFRA-03 PG compartida', () => {
	test('dos instancias comparten el conteo de una política', async () => {
		if (!HAS_DB) return;
		const a = new ContadoresPg();
		const b = new ContadoresPg();
		await a.reset();
		const pol = 'mapa_buscar';
		const { ventanaSecs, max } = POLITICAS[pol];
		const mitad = Math.floor(max / 2);
		for (let i = 0; i < mitad; i++) expect(await a.anotar(pol, 'ip:1', ventanaSecs, max)).toBeNull();
		// La instancia B ve lo contado por A: entre las dos agotan el cupo.
		let cortado: number | null = null;
		for (let i = 0; i < max; i++) {
			cortado = await b.anotar(pol, 'ip:1', ventanaSecs, max);
			if (cortado != null) break;
		}
		expect(cortado).not.toBeNull();
		await a.reset();
	});

	test('una idempotency-key guardada por una instancia se reconoce en la otra', async () => {
		if (!HAS_DB) return;
		const a = new ContadoresPg();
		const b = new ContadoresPg();
		await a.reset();
		await a.idemGuardar('u1', 'k1', { cuerpo: '{"id":"p1"}', location: '/p1', status: 201 });
		expect(await b.idemBuscar('u1', 'k1')).toEqual({ cuerpo: '{"id":"p1"}', location: '/p1', status: 201 });
		await a.reset();
	});

	test('caída del almacén: auth falla cerrada (429), el resto sigue', async () => {
		const rota: Contadores = {
			anotar: async () => {
				throw new Error('db caída');
			},
			limpiar: async () => {
				throw new Error('db caída');
			},
			reset: async () => {},
			idemBuscar: async () => {
				throw new Error('db caída');
			},
			idemGuardar: async () => {
				throw new Error('db caída');
			}
		};
		usarContadores(rota);
		let auth429 = false;
		try {
			await anotarAsync('login', 'ip:caida');
		} catch (e) {
			auth429 = e instanceof HTTPException && e.status === 429;
		}
		expect(auth429).toBe(true);
		// Resto (mapa_buscar) sigue: devuelve null en vez de tirar.
		expect(await anotarAsync('mapa_buscar', 'ip:caida')).toBeNull();
		// Idempotencia fail-open: lee null y guarda sin tirar.
		expect(await idemBuscarAsync('u', 'k')).toBeNull();
		await idemGuardarAsync('u', 'k', '{}', null, 200);
	});
});

// TYPE: Functional
// ROLE: Suite CA de FUND-16 (servicio único de interacciones).
// RESPONSIBILITY: Verificar idempotencia de una fila y conteos por lote en una consulta.
// MAIN OPERATION: CA-FUND-16-01 doble interactuar una fila; CA-FUND-16-02 conteos de 20 postas en un llamado.
import { describe, test, expect, beforeAll } from 'bun:test';
import { sql } from 'drizzle-orm';
import { orm } from '../src/config/pgsql.ts';
import { postaInteracciones } from '../src/schema.ts';
import { req, HAS_DB, sufijo, registrar, loguear, postaDe } from './helpers.ts';
import { interactuar, conteosDe, tipoGuardado } from '../src/modules/postas/services/interacciones.ts';

const gate = HAS_DB ? test : test.skip;
const suf = sufijo();

async function filasDe(postaId: string, userId: string): Promise<number> {
	const filas = await orm()
		.select({ total: sql<string>`COUNT(*)`.as('total') })
		.from(postaInteracciones)
		.where(sql`${postaInteracciones.postaId} = ${postaId} AND ${postaInteracciones.userId} = ${userId}`);
	return Number(filas[0]?.total ?? 0);
}

describe('FUND-16 servicio de interacciones', () => {
	let userId = '';
	let postaId = '';
	const U = `fund16_${suf}`;
	gate('prepara usuario y posta', async () => {
		await registrar(U);
		const c = await loguear(U);
		userId = c.user_id;
		postaId = await postaDe(c, { titulo: `FUND16 ${suf}` });
	});

	// CA-FUND-16-01: interactuar dos veces crea una sola fila (CU-FUND-16-01).
	gate('CA-FUND-16-01 · doble interactuar una sola fila', async () => {
		const tipo = tipoGuardado();
		const primera = await interactuar(postaId, userId, tipo);
		expect(primera).toBe(true);
		const segunda = await interactuar(postaId, userId, tipo);
		expect(segunda).toBe(false);
		expect(await filasDe(postaId, userId)).toBe(1);
	});

	// CA-FUND-16-02: conteos de 20 postas con un solo llamado agrupado (El sistema 1).
	gate('CA-FUND-16-02 · conteos de 20 postas en una consulta', async () => {
		const c = await loguear(U);
		const ids: string[] = [postaId];
		for (let i = 1; i < 20; i++) ids.push(await postaDe(c, { titulo: `FUND16 ${suf} ${i}` }));
		for (const id of ids) await interactuar(id, userId, tipoGuardado());
		// Un solo llamado: el servicio agrupa con un único GROUP BY (ver interacciones.ts conteosDe).
		const conteos = await conteosDe(ids);
		expect(Object.keys(conteos)).toHaveLength(20);
		for (const id of ids) expect(conteos[id]![tipoGuardado()]).toBe(1);
		// Estático: conteosDe emite un solo select (sin N+1).
		const fuente = await Bun.file(new URL('../src/modules/postas/services/interacciones.ts', import.meta.url)).text();
		const cuerpo = fuente.slice(fuente.indexOf('export async function conteosDe'));
		const cuerpoCorto = cuerpo.slice(0, cuerpo.indexOf('export async function miasDe'));
		expect(cuerpoCorto.match(/\.select\(/g)?.length ?? 0).toBe(1);
		void req;
	});
});

beforeAll(() => {
	if (!HAS_DB) console.log('skip db: falta TEST_PG_DB');
});

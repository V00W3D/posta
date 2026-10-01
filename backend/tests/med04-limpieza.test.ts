// TYPE: Functional
// ROLE: Tests de MED-04: limpieza diaria de imágenes huérfanas.
// RESPONSIBILITY: Verificar que limpiarMedios borra huérfanas >24h y conserva usadas y recientes.
// MAIN OPERATION: bun test contra TEST_PG_DB=posta_test; sin DB se saltean.

import { describe, test, expect } from 'bun:test';
import { mkdir, writeFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { sql } from 'drizzle-orm';
import { HAS_DB, registrar, sufijo } from './helpers.ts';
import { orm } from '../src/config/pgsql.ts';
import { medios } from '../src/schema.ts';
import { limpiarMedios, TAREAS_INFRA05 } from '../src/modules/jobs/tareas.ts';
import { DIR_MEDIOS } from '../src/modules/medios/service.ts';

const saltar = !HAS_DB;
if (saltar) console.warn('sin TEST_PG_DB: se saltean tests de MED-04');

describe('MED-04 limpieza de huérfanas', () => {
	test('CA-MED-04-01 borra huérfanas >24h (fila+archivos) y conserva usadas y recientes', async () => {
		if (saltar) return;
		const u = await registrar(`med04${sufijo()}`);
		const h = (await orm().insert(medios).values({ ownerId: u.user_id, hash: `h${sufijo()}`, bytes: 10, ancho: 1, alto: 1, usadoPor: '' }).returning())[0]!;
		await orm().execute(sql`UPDATE medios SET created_at = now() - interval '25 hours' WHERE id = ${h.id}::uuid`);
		await mkdir(DIR_MEDIOS, { recursive: true });
		await writeFile(path.join(DIR_MEDIOS, `${h.id}.webp`), 'x');
		await writeFile(path.join(DIR_MEDIOS, `${h.id}.mini.webp`), 'x');
		const usada = (await orm().insert(medios).values({ ownerId: u.user_id, hash: `h${sufijo()}`, bytes: 10, ancho: 1, alto: 1, usadoPor: 'perfil' }).returning())[0]!;
		await orm().execute(sql`UPDATE medios SET created_at = now() - interval '25 hours' WHERE id = ${usada.id}::uuid`);
		const reciente = (await orm().insert(medios).values({ ownerId: u.user_id, hash: `h${sufijo()}`, bytes: 10, ancho: 1, alto: 1, usadoPor: '' }).returning())[0]!;
		const n = await limpiarMedios();
		expect(n).toBeGreaterThanOrEqual(1);
		const filas = await orm().select().from(medios);
		expect(filas.some((f) => f.id === h.id)).toBe(false);
		expect(filas.some((f) => f.id === usada.id)).toBe(true);
		expect(filas.some((f) => f.id === reciente.id)).toBe(true);
		await expect(stat(path.join(DIR_MEDIOS, `${h.id}.webp`))).rejects.toThrow();
		await expect(stat(path.join(DIR_MEDIOS, `${h.id}.mini.webp`))).rejects.toThrow();
	});

	test('CA-MED-04-01 la tarea es diaria (24h) en el registro', () => {
		const t = TAREAS_INFRA05.find((x) => x.nombre === 'limpiarMedios');
		expect(t).toBeDefined();
		expect(t!.cadaMs).toBe(24 * 60 * 60 * 1000);
	});
});

// TYPE: Functional
// ROLE: Chequeo de drift entre schema.ts y las migraciones versionadas.
// RESPONSIBILITY: Fallar con código 1 si drizzle-kit generaría una migración nueva.
// MAIN OPERATION: checkDrift() genera con nombre fijo y falla si aparece un SQL nuevo (limpia tras él).

import { log } from '../config/logger.ts';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const RAIZ = join(import.meta.dir, '..', '..');
const DRIZZLE = join(RAIZ, 'drizzle');
const META = join(DRIZZLE, 'meta');
const JOURNAL = join(META, '_journal.json');
const NOMBRE = '__drift__';

// Genera una migración tentativa y devuelve true si el schema difiere de las migraciones.
export function checkDrift(): boolean {
	const journalAntes = readFileSync(JOURNAL, 'utf8');
	const metaAntes = new Set(readdirSync(META));
	try {
		execFileSync('bunx', ['drizzle-kit', 'generate', `--name=${NOMBRE}`], {
			cwd: RAIZ,
			stdio: 'pipe'
		});
	} catch (err) {
		const salida = (err as { stdout?: Buffer; stderr?: Buffer }).stdout?.toString() ?? '';
		if (!salida.includes('nothing to migrate')) throw err;
	}
	const nuevos = readdirSync(DRIZZLE).filter((f) => f.includes(NOMBRE));
	const snapshotsNuevos = readdirSync(META).filter((f) => !metaAntes.has(f));
	const hayDrift = nuevos.length > 0 || snapshotsNuevos.length > 0;
	// Limpieza: la generación tentativa no deja rastro versionado.
	for (const f of nuevos) rmSync(join(DRIZZLE, f));
	for (const f of snapshotsNuevos) rmSync(join(META, f));
	writeFileSync(JOURNAL, journalAntes);
	return hayDrift;
}

if (import.meta.main) {
	try {
		if (checkDrift()) {
			log.error('drift: schema.ts difiere de drizzle/ — corré `bun run db:generate` y versioná la migración');
			process.exitCode = 1;
		} else {
			log.info('sin drift: schema.ts coincide con drizzle/');
		}
	} catch (err) {
		log.error('falló db:drift', { causa: err instanceof Error ? err.message : String(err) });
		process.exitCode = 1;
	}
}

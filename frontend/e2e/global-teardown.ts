// TYPE: Functional
// ROLE: Teardown global de Playwright (apaga servidores y elimina la base aislada).
// RESPONSIBILITY: Leer el estado del setup, frenar los hijos y dropear la base.
// MAIN OPERATION: teardown(): mata backend/frontend y elimina la base temporal.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const stateFile = join(here, '.e2e-state.json');

/** Estado guardado por el setup global. */
type E2eState = {
	dbName: string;
	baseUrl: string;
	apiUrl: string;
};

/**
 * Mata los servidores hijos (por puerto) y elimina la base temporal creada
 * por el setup. No falla si ya está todo apagado.
 */
const teardown = async (): Promise<void> => {
	if (!existsSync(stateFile)) return;
	const state = JSON.parse(readFileSync(stateFile, 'utf8')) as E2eState;
	const pgHost = process.env['PG_HOST'] ?? '127.0.0.1';
	const pgPort = process.env['PG_PORT'] ?? '5432';
	const pgUser = process.env['PG_USER'] ?? process.env['TEST_PG_USER'] ?? 'posta';
	const pgPass = process.env['PG_PASS'] ?? process.env['TEST_PG_PASS'] ?? 'posta_dev_2026';
	for (const url of [state.apiUrl, state.baseUrl]) {
		const port = new URL(url).port;
		try {
			execFileSync('fuser', ['-k', `${port}/tcp`], { stdio: 'pipe' });
		} catch {
			// Nada escuchando: se sigue.
		}
	}
	try {
		execFileSync(
			'psql',
			['-h', pgHost, '-p', pgPort, '-U', pgUser, '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-c', `DROP DATABASE IF EXISTS "${state.dbName}"`],
			{ env: { ...process.env, PGPASSWORD: pgPass }, stdio: 'pipe' }
		);
	} catch {
		// La base ya no existe: nada que limpiar.
	}
	rmSync(stateFile, { force: true });
};

export default teardown;

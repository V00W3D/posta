// TYPE: Functional
// ROLE: Setup global de Playwright (base PG aislada + backend y frontend de prueba).
// RESPONSIBILITY: Crear la base temporal, migrarla, sembrar y levantar los servidores.
// MAIN OPERATION: setup(): deja E2E_BASE_URL/E2E_API_URL y el estado en e2e/.e2e-state.json.

import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createWriteStream, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '..', '..');
const backend = join(repo, 'backend');
const frontend = join(repo, 'frontend');
const stateFile = join(here, '.e2e-state.json');

/** Lee una variable con valor por defecto. */
const envOr = (name: string, fallback: string): string => process.env[name] ?? fallback;

const pgHost = envOr('PG_HOST', '127.0.0.1');
const pgPort = envOr('PG_PORT', '5432');
const pgUser = envOr('PG_USER', envOr('TEST_PG_USER', 'posta'));
const pgPass = envOr('PG_PASS', envOr('TEST_PG_PASS', 'posta_dev_2026'));
const apiPort = envOr('E2E_API_PORT', '18081');
const webPort = envOr('E2E_WEB_PORT', '11420');
const dbName = `posta_e2e_${process.pid}`;

/** Corre psql contra una base dada con la contraseña por entorno. */
const psqlDb = (db: string, sql: string): void => {
	execFileSync('psql', ['-h', pgHost, '-p', pgPort, '-U', pgUser, '-d', db, '-v', 'ON_ERROR_STOP=1', '-c', sql], {
		env: { ...process.env, PGPASSWORD: pgPass },
		stdio: 'pipe'
	});
};

/** Espera hasta que una URL responda (menos que 500) o se agote el tiempo. */
const waitFor = async (url: string, tries = 90): Promise<void> => {
	for (let i = 0; i < tries; i++) {
		try {
			const res = await fetch(url);
			await res.arrayBuffer().catch(() => undefined);
			if (res.status < 500) return;
		} catch {
			// Todavía no escucha.
		}
		await new Promise((r) => setTimeout(r, 250));
	}
	throw new Error(`timeout esperando ${url}`);
};

/** Levanta un proceso hijo con salida a archivo para diagnóstico. */
const start = (cmd: string, args: string[], cwd: string, env: NodeJS.ProcessEnv, log: string): ChildProcess => {
	const stream = createWriteStream(log, { flags: 'w' });
	const child = spawn(cmd, args, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
	child.stdout?.pipe(stream);
	child.stderr?.pipe(stream);
	return child;
};

/**
 * Crea la base aislada, la migra, registra el usuario mínimo y levanta
 * backend + frontend (vite dev) en puertos fijos de e2e. Guarda la base
 * y las URLs en e2e/.e2e-state.json para el teardown.
 */
/** Huella de migraciones+seed: la plantilla solo se reconstruye si cambian. */
const huellaPlantilla = (): string => {
	const h = createHash('sha256');
	const caminar = (dir: string): void => {
		for (const e of readdirSync(dir).sort()) {
			const ruta = join(dir, e);
			if (statSync(ruta).isDirectory()) caminar(ruta);
			else {
				h.update(e);
				h.update(readFileSync(ruta));
			}
		}
	};
	caminar(join(backend, 'drizzle'));
	h.update(readFileSync(join(backend, 'src', 'scripts', 'seed.ts')));
	return h.digest('hex').slice(0, 12);
};

/** true si la base existe. */
const hayDb = (db: string): boolean => {
	const salida = execFileSync('psql', ['-h', pgHost, '-p', pgPort, '-U', pgUser, '-d', 'postgres', '-tA', '-c', `SELECT 1 FROM pg_database WHERE datname='${db}'`], {
		env: { ...process.env, PGPASSWORD: pgPass },
		stdio: ['ignore', 'pipe', 'pipe']
	}).toString();
	return salida.includes('1');
};

/** Base del run clonada de plantilla (migra+siembra una vez por huella). */
const baseDelRun = (pgEnvBase: Record<string, string | undefined>): void => {
	const tpl = `posta_e2e_tpl_${huellaPlantilla()}`;
	if (!hayDb(tpl)) {
		psqlDb(`postgres`, `CREATE DATABASE "${tpl}"`);
		execFileSync('bun', ['run', 'src/db.ts'], { cwd: backend, env: { ...pgEnvBase, PG_DB: tpl }, stdio: 'pipe' });
		execFileSync('bun', ['run', 'src/scripts/seed.ts'], { cwd: backend, env: { ...pgEnvBase, PG_DB: tpl }, stdio: 'pipe' });
	}
	try {
		const salida = execFileSync('psql', ['-h', pgHost, '-p', pgPort, '-U', pgUser, '-d', 'postgres', '-tA', '-c', `SELECT datname FROM pg_database WHERE datname LIKE 'posta_e2e_tpl_%' AND datname <> '${tpl}'`], {
			env: { ...process.env, PGPASSWORD: pgPass },
			stdio: ['ignore', 'pipe', 'pipe']
		}).toString();
		for (const vieja of salida.split('\n').map((s) => s.trim()).filter(Boolean)) {
			try {
				psqlDb(`postgres`, `DROP DATABASE IF EXISTS "${vieja}"`);
			} catch {
				// En uso por otro run: se limpia la próxima.
			}
		}
	} catch {
		// Limpieza best-effort: nunca rompe el setup.
	}
	psqlDb(`postgres`, `CREATE DATABASE "${dbName}" TEMPLATE "${tpl}"`);
};

const setup = async (): Promise<void> => {
	mkdirSync(join(here, 'logs'), { recursive: true });
	try {
		psqlDb(`postgres`, `DROP DATABASE IF EXISTS "${dbName}"`);
	} catch {
		// Puede no existir todavía: se sigue a crearla.
	}
	const pgEnv = {
		...process.env,
		PG_HOST: pgHost,
		PG_PORT: pgPort,
		PG_USER: pgUser,
		PG_PASS: pgPass,
		PG_DB: dbName,
		BUN_MODE: 'dev',
		PORT: apiPort,
		FRONTEND_URL: `http://127.0.0.1:${webPort}`,
		TOKEN_SECRET: 'e2e-token-secret-de-32-caracteres-ok'
	};
	baseDelRun(pgEnv);
	const baseUrl = `http://127.0.0.1:${webPort}`;
	const apiUrl = `http://127.0.0.1:${apiPort}`;
	start('bun', ['run', 'src/index.ts'], backend, pgEnv, join(here, 'logs', 'backend.log'));
	start(
		'bunx',
		['vite', 'dev', '--host', '--port', webPort, '--strictPort'],
		frontend,
		{ ...process.env, VITE_API_URL: apiUrl },
		join(here, 'logs', 'frontend.log')
	);
	writeFileSync(stateFile, JSON.stringify({ dbName, baseUrl, apiUrl }));
	process.env['E2E_BASE_URL'] = baseUrl;
	process.env['E2E_API_URL'] = apiUrl;
	process.env['E2E_PG_DB'] = dbName;
	await waitFor(`${apiUrl}/lista`);
	// Usuario mínimo para signInAs (registro real: hash y términos correctos).
	await fetch(`${apiUrl}/register`, {
		method: 'POST',
		headers: { 'content-type': 'application/json', origin: `http://127.0.0.1:${webPort}` },
		body: JSON.stringify({
			username: 'e2e_vecino',
			email: 'e2e@posta.local',
			password: 'E2e1234!',
			first_name: 'Vecino',
			last_names: ['E2E'],
			acepta_terminos: true,
			mayor_13: true
		})
	}).catch(() => undefined);
	// Admin para los specs de rol: se registra igual y se promueve por SQL.
	await fetch(`${apiUrl}/register`, {
		method: 'POST',
		headers: { 'content-type': 'application/json', origin: `http://127.0.0.1:${webPort}` },
		body: JSON.stringify({
			username: 'e2e_admin',
			email: 'e2e-admin@posta.local',
			password: 'E2e1234!',
			first_name: 'Admin',
			last_names: ['E2E'],
			acepta_terminos: true,
			mayor_13: true
		})
	}).catch(() => undefined);
	try {
		psqlDb(dbName, `UPDATE users SET role_id = (SELECT id FROM roles WHERE name = 'admin') WHERE username = 'e2e_admin'`);
	} catch {
		// Sin admin: los specs de rol se saltean.
	}
	await waitFor(baseUrl);
};

export default setup;

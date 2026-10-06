// TYPE: Declarative/Data
// ROLE: Configuración de Playwright de la suite e2e (INFRA-19).
// RESPONSIBILITY: Declarar Chromium en PR y firefox/webkit solo en main.
// DEFINES: testDir, timeouts, artefactos (captura+video+traza), proyectos por navegador.

import { defineConfig, devices } from '@playwright/test';

/** En main se prueban los 3 navegadores; en PR solo Chromium. */
const allBrowsers = process.env['E2E_BROWSERS'] === 'all';

/**
 * Suite e2e de Posta (INFRA-19): el setup global levanta backend + frontend
 * con base PG aislada; cada fallo deja captura, video y traza (CA-19-03).
 */
export default defineConfig({
	testDir: './e2e',
	globalSetup: './e2e/global-setup.ts',
	globalTeardown: './e2e/global-teardown.ts',
	timeout: 45_000,
	expect: { timeout: 7_000 },
	fullyParallel: false,
	workers: Number(process.env['E2E_WORKERS'] ?? 10),
	retries: 0,
	reporter: [['list'], ['html', { open: 'never', outputFolder: 'e2e/report' }]],
	use: {
		baseURL: process.env['E2E_BASE_URL'] ?? 'http://127.0.0.1:11420',
		screenshot: 'only-on-failure',
		video: 'retain-on-failure',
		trace: 'retain-on-failure'
	},
	projects: [
		{ name: 'chromium', use: { ...devices['Desktop Chrome'] } },
		...(allBrowsers
			? [
					{ name: 'firefox', use: { ...devices['Desktop Firefox'] } },
					{ name: 'webkit', use: { ...devices['Desktop Safari'] } }
				]
			: [])
	]
});

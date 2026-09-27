// TYPE: Functional
// ROLE: Preload de tests: entorno PG por partes antes de importar src.
// RESPONSIBILITY: Mapear TEST_PG_* a PG_* y dar dummies locales para que env.ts parsee.
// MAIN OPERATION: Fija process.env antes de que cualquier import evalue config/env.ts.

// El harness de contrato usa TEST_PG_* para la DB real; el preload las
// promueve a PG_* ANTES de que config/env.ts se evalúe (los imports estáticos
// siempre corren antes que el cuerpo del test, así que mapear ahí llega tarde).
for (const k of ['HOST', 'PORT', 'USER', 'PASS', 'DB'] as const) {
	const t = process.env[`TEST_PG_${k}`];
	if (t !== undefined) process.env[`PG_${k}`] = t;
}
// Dummies locales: solo arman PG_URL; el pool es perezoso y los tests de
// contrato hacen skip sin TEST_PG_DB, así que nunca conectan de más.
process.env.PG_HOST ??= '127.0.0.1';
process.env.PG_PORT ??= '5432';
process.env.PG_USER ??= 'posta';
process.env.PG_PASS ??= 'posta_dev_2026';
process.env.PG_DB ??= 'posta';

// Guarda F-CONTRACT: outcomes declara desvíos, nunca la voz canónica.
// Falla si un contrato redeclara un literal de DEFAULT_OUTCOMES, usa
// `idempotent: true` (el default-on ya rige) o `code:` en examples (write-only).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('../backend/src/api/modules/', import.meta.url).pathname;
const DEF = [
	'Datos inválidos',
	'Sin sesión',
	'Sin permiso',
	'No encontrado',
	'Duplicada',
	'Idempotency-Key reusada con otro contenido',
	'Cupo agotado'
];

const files: string[] = [];
const walk = (d: string): void => {
	for (const e of readdirSync(d, { withFileTypes: true })) {
		const p = join(d, e.name);
		if (e.isDirectory()) walk(p);
		else if (e.name.endsWith('.ts')) files.push(p);
	}
};
walk(ROOT);

let fallos = 0;
for (const f of files) {
	const t = readFileSync(f, 'utf8');
	// Solo bloques outcomes: los throw explícitos en servicios son voz propia, legítima.
	const bloques = [...t.matchAll(/outcomes:\s*\{([^}]*)\}/gs)].map((m) => m[1] as string);
	for (const b of bloques) {
		for (const m of DEF) {
			const re = new RegExp(`:\\s*'${m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}'`);
			if (re.test(b)) {
				console.log(`DEFAULT-REDECLARADO ${f}: '${m}'`);
				fallos++;
			}
		}
	}
	if (/idempotent:\s*true/.test(t)) {
		console.log(`IDEMPOTENT-RESIDUO ${f}`);
		fallos++;
	}
	if (/code: \d+/.test(t)) {
		console.log(`EXAMPLES-CODE ${f}`);
		fallos++;
	}
}
if (fallos > 0) {
	console.log(`\nF-CONTRACT ROJO: ${fallos} violaciones`);
	process.exit(1);
}
console.log('F-CONTRACT OK');

// TYPE: Build
// ROLE: Generar archivos públicos (robots, sitemap, llms, humans, security)
// a partir de variables de entorno en el prebuild (INFRA-15).
// RESPONSIBILITY: Falla con mensaje claro si falta una variable y no deja
// ningún marcador COMPLETAR en lo generado.
// MAIN OPERATION: require() de las 3 vars + render() de templates a static/.
//
// Uso: corre solo vía "prebuild" (nunca en dev). Las plantillas viven en
// scripts/public-templates/ y lo generado en static/ no se versiona.
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

const TEMPLATES_DIR = new URL('./public-templates/', import.meta.url).pathname;
const STATIC_DIR = new URL('../static/', import.meta.url).pathname;

const fail = (message: string): never => {
	console.error(`gen-public: ${message}`);
	process.exit(1);
};

const required = (name: string, example: string): string => {
	const value = (process.env[name] ?? '').trim();
	if (!value) fail(`falta ${name} (ej: ${name}=${example} bun run build)`);
	return value;
};

const origin = required('PUBLIC_ORIGIN', 'https://posta.ejemplo.com');
if (!/^https:\/\/[^/]+$/.test(origin)) {
	fail('PUBLIC_ORIGIN debe ser https://dominio-sin-barra-final (ej: https://posta.ejemplo.com)');
}
const host = origin.replace('https://', '');
// Acepta «correo@dominio» o «mailto:correo@dominio»: el prefijo se agrega una
// sola vez, que es lo que producía `mailto:mailto:` en security.txt.
const contactCrudo = required('SECURITY_CONTACT', 'mailto:seguridad@ejemplo.com');
const contact = /^mailto:/i.test(contactCrudo) ? contactCrudo : `mailto:${contactCrudo}`;
const tutor = required('PUBLIC_TUTOR', 'Nombre Apellido');

const replacements: Array<[RegExp, string]> = [
	// Residuo de haber puesto el prefijo dos veces: se normaliza siempre.
	[/mailto:mailto:/gi, 'mailto:'],
	[/\[COMPLETAR-DOMINIO\]/g, host],
	[/\[COMPLETAR: correo del autor para reportes de seguridad\]/g, contact],
	[/\[COMPLETAR: tutor\/a académico\/a\]/g, tutor],
	[
		/\[COMPLETAR: agradecimientos personales \(tutor\/a, docentes\) a criterio del autor\]/g,
		tutor,
	],
];

const collect = (dir: string): string[] => {
	const found: string[] = [];
	for (const entry of readdirSync(dir)) {
		const full = join(dir, entry);
		if (statSync(full).isDirectory()) {
			found.push(...collect(full));
		} else {
			found.push(full);
		}
	}
	return found;
};

for (const template of collect(TEMPLATES_DIR)) {
	const name = relative(TEMPLATES_DIR, template);
	let content = readFileSync(template, 'utf8');
	for (const [pattern, value] of replacements) content = content.replace(pattern, value);
	if (content.includes('COMPLETAR')) fail(`quedó un marcador COMPLETAR en la plantilla ${name}`);
	const target = join(STATIC_DIR, name);
	mkdirSync(dirname(target), { recursive: true });
	writeFileSync(target, content);
}

console.log(`gen-public: OK (${host})`);

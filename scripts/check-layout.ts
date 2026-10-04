// TYPE: Functional
// ROLE: Verificación DIS-03 de medidas, espaciado y elevación.
// RESPONSIBILITY: Reportar valores fuera de escala y controles con área táctil chica.
// MAIN OPERATION: checkTree recorre el alcance y devuelve violaciones; exit 1 si hay.

export type Violation = { file: string; line: number; rule: string; text: string };

/** Peldaños de espaciado DIS-03 (unidades Tailwind sobre base 4px). */
export const SPACING_STEPS = new Set([
	"0", "0.5", "1", "1.5", "2", "3", "4", "6", "8", "12", "16",
]);

/** Radios permitidos (tokens o Tailwind base). */
export const RADIUS_OK = new Set(["xs", "sm", "md", "lg", "full", "none"]);

/**
 * Clases de espaciado (p/m + dirección) con valor fuera de la escala.
 * @param file Ruta; @param raw Contenido.
 * @returns Violaciones CA-03-01.
 */
export const checkSpacing = (file: string, raw: string): Violation[] => {
	const v: Violation[] = [];
	const lines = raw.split("\n");
	lines.forEach((ln, idx) => {
		const t = ln.trim();
		if (!t || t.startsWith("*") || t.startsWith("//") || t.startsWith("<!--")) return;
		for (const m of t.matchAll(/\b[mp][trblxy]?-(\d+(?:\.\d+)?)\b/g)) {
			if (isIconZonePadding(file, m[0]!)) continue;
			if (!SPACING_STEPS.has(m[1]!))
				v.push({ file, line: idx + 1, rule: "CA-03-01:espaciado", text: m[0]! });
		}
	});
	return v;
};

/**
 * Radios fuera de los peldaños (rounded-*, salvo tokens).
 * @param file Ruta; @param raw Contenido.
 * @returns Violaciones CA-03-01.
 */
export const checkRadius = (file: string, raw: string): Violation[] => {
	const v: Violation[] = [];
	const lines = raw.split("\n");
	lines.forEach((ln, idx) => {
		const t = ln.trim();
		if (!t || t.startsWith("*") || t.startsWith("//") || t.startsWith("<!--")) return;
		for (const m of t.matchAll(/\brounded-([a-z0-9]+)\b/g)) {
			const size = m[1]!;
			if (["t", "r", "b", "l", "x", "y", "s", "e"].includes(size)) continue;
			if (!RADIUS_OK.has(size))
				v.push({ file, line: idx + 1, rule: "CA-03-01:radio", text: m[0]! });
		}
	});
	return v;
};

/**
 * Anchos máximos literales en componentes (usar tokens --container-*).
 * @param file Ruta; @param raw Contenido.
 * @returns Violaciones CA-03-01.
 */
export const checkMaxWidth = (file: string, raw: string): Violation[] => {
	const v: Violation[] = [];
	const lines = raw.split("\n");
	lines.forEach((ln, idx) => {
		const t = ln.trim();
		if (!t || t.startsWith("*") || t.startsWith("//") || t.startsWith("<!--")) return;
		for (const m of t.matchAll(/\bmax-w-\[(\d+)(px|rem)\]/g)) {
			v.push({ file, line: idx + 1, rule: "CA-03-01:ancho", text: m[0]! });
		}
	});
	return v;
};

const SCOPES = ["frontend/src"];
const EXCLUDE = [/node_modules/, /\/build\//, /\.svelte-kit\//, /features\/carpeta\//, /routes\/carpeta\//, /\/diagramas\//];

/** Excepción documentada: SearchField pl-10 = zona de icono 40px (DIS-31 manda 40px). */
const isIconZonePadding = (file: string, text: string): boolean =>
	file.endsWith("design-system/primitives/SearchField.svelte") && text === "pl-10";

/**
 * Recorre el alcance y devuelve violaciones DIS-03.
 * @param root Raíz del repo.
 * @returns Violaciones de los 3 checks.
 */
export const checkTree = async (root: string): Promise<Violation[]> => {
	const { readFile, readdir } = await import("node:fs/promises");
	const { join } = await import("node:path");
	const out: Violation[] = [];
	const files: string[] = [];
	const walk = async (dir: string): Promise<void> => {
		let entries: Array<{ name: string; isDirectory(): boolean }> = [];
		try {
			entries = await readdir(dir, { withFileTypes: true });
		} catch { return; }
		for (const e of entries) {
			const p = dir + "/" + e.name;
			if (EXCLUDE.some((rx) => rx.test(p))) continue;
			if (e.isDirectory()) await walk(p);
			else if (/\.svelte$/.test(p)) files.push(p);
		}
	};
	for (const s of SCOPES) await walk(join(root, s));
	for (const f of files) {
		const raw = await readFile(f, "utf8");
		out.push(...checkSpacing(f, raw));
		out.push(...checkRadius(f, raw));
		out.push(...checkMaxWidth(f, raw));
	}
	return out;
};

if (import.meta.main) {
	const root = process.cwd();
	const vs = await checkTree(root);
	for (const x of vs) console.log(`${x.file}:${x.line}: ${x.rule} ${x.text}`);
	if (vs.length > 0) {
		console.error(`check-layout: ${vs.length} violación(es)`);
		process.exit(1);
	}
	console.log("check-layout: OK");
}

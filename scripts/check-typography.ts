// TYPE: Functional
// ROLE: Verificación DIS-02 de tipografía (CA-01/02/04; CLS se mide en navegador).
// RESPONSIBILITY: Reportar fuentes ausentes/pesadas, familias literales y tamaños fuera de escala.
// MAIN OPERATION: checkTree recorre el alcance y devuelve violaciones; exit 1 si hay.

export type Violation = { file: string; line: number; rule: string; text: string };

const MAX_WOFF2 = 60 * 1024;

/** WOFF2 exigidos por DIS-02 (latin + latin-ext). */
export const REQUIRED_FONTS = [
	"barlow-400-latin.woff2",
	"barlow-400-latin-ext.woff2",
	"barlow-500-latin.woff2",
	"barlow-500-latin-ext.woff2",
	"barlow-600-latin.woff2",
	"barlow-600-latin-ext.woff2",
	"barlowcondensed-600-latin.woff2",
	"barlowcondensed-600-latin-ext.woff2",
	"barlowcondensed-700-latin.woff2",
	"barlowcondensed-700-latin-ext.woff2",
];

/** Peldaños de la escala DIS-02 (px). */
export const SCALE_PX = [48, 34, 26, 21, 18, 16, 14, 13, 12];

/**
 * Verifica archivos de fuente: existencia y peso <60KB.
 * @param dir Directorio static/fonts con tamaños por nombre.
 * @returns Violaciones CA-02-01.
 */
export const checkFontFiles = (sizes: Map<string, number>): Violation[] => {
	const v: Violation[] = [];
	for (const name of REQUIRED_FONTS) {
		const size = sizes.get(name);
		if (size === undefined)
			v.push({ file: "frontend/static/fonts", line: 1, rule: "CA-02-01:falta:" + name, text: name });
		else if (size > MAX_WOFF2)
			v.push({ file: "frontend/static/fonts/" + name, line: 1, rule: "CA-02-01:peso", text: `${name} ${size}B` });
	}
	return v;
};

/**
 * Verifica preload de los críticos y font-display swap en el CSS.
 * @param html Contenido de app.html.
 * @param css Contenido de app.css.
 * @returns Violaciones CA-02-01.
 */
export const checkFontLoading = (html: string, css: string): Violation[] => {
	const v: Violation[] = [];
	for (const crit of ["barlow-400-latin.woff2", "barlowcondensed-700-latin.woff2"]) {
		if (!html.includes(crit))
			v.push({ file: "frontend/src/app.html", line: 1, rule: "CA-02-01:preload", text: crit });
	}
	if (!css.includes("font-display: swap") && !css.includes("font-display:swap"))
		v.push({ file: "frontend/src/app.css", line: 1, rule: "CA-02-01:swap", text: "sin font-display: swap" });
	return v;
};

/**
 * Familias literales fuera de @font-face y del documento de la carpeta.
 * @param file Ruta; @param raw Contenido sin comentarios de código.
 * @returns Violaciones CA-02-02.
 */
export const checkFontFamily = (file: string, raw: string): Violation[] => {
	const v: Violation[] = [];
	if (file.includes("features/carpeta/") || file.includes("/diagramas/") || file.endsWith("app.css")) return v;
	const lines = raw.split("\n");
	lines.forEach((ln, idx) => {
		const t = ln.trim();
		if (!t || t.startsWith("*") || t.startsWith("//") || t.startsWith("<!--")) return;
		const m = t.match(/font-family\s*:\s*([^;}]+)/);
		if (m && !m[1]!.includes("var(--font-"))
			v.push({ file, line: idx + 1, rule: "CA-02-02:literal", text: t.slice(0, 80) });
	});
	return v;
};

/**
 * Tamaños de fuente fuera de la escala o bajo 12px (px/rem en clases y estilos).
 * @param file Ruta; @param raw Contenido.
 * @returns Violaciones CA-02-04.
 */
export const checkFontSizes = (file: string, raw: string): Violation[] => {
	const v: Violation[] = [];
	if (file.includes("features/carpeta/") || file.includes("/diagramas/")) return v;
	const lines = raw.split("\n");
	lines.forEach((ln, idx) => {
		const t = ln.trim();
		if (!t || t.startsWith("*") || t.startsWith("//") || t.startsWith("<!--")) return;
		for (const m of t.matchAll(/text-\[(\d+(?:\.\d+)?)px\]/g)) {
			const px = Number(m[1]);
			if (!SCALE_PX.includes(px))
				v.push({ file, line: idx + 1, rule: "CA-02-04:escala", text: `text-[${m[1]}px]` });
		}
		for (const m of t.matchAll(/font-size\s*:\s*(\d+(?:\.\d+)?)(px|rem)/g)) {
			const px = m[2] === "rem" ? Number(m[1]) * 16 : Number(m[1]);
			if (px < 12 || !SCALE_PX.includes(Math.round(px)))
				v.push({ file, line: idx + 1, rule: "CA-02-04:escala", text: `font-size: ${m[1]}${m[2]}` });
		}
	});
	return v;
};

const SCOPES = ["frontend/src"];
const EXCLUDE = [/node_modules/, /\/build\//, /\.svelte-kit\//];

/**
 * Recorre el alcance y devuelve violaciones DIS-02.
 * @param root Raíz del repo.
 * @returns Violaciones de los 3 checks.
 */
export const checkTree = async (root: string): Promise<Violation[]> => {
	const { readFile, readdir, stat } = await import("node:fs/promises");
	const { join } = await import("node:path");
	const out: Violation[] = [];
	try {
		const names = await readdir(join(root, "frontend/static/fonts"));
		const sizes = new Map<string, number>();
		for (const n of names) {
			try {
				sizes.set(n, (await stat(join(root, "frontend/static/fonts", n))).size);
			} catch { /* roto: se reporta como falta */ }
		}
		out.push(...checkFontFiles(sizes));
	} catch {
		out.push({ file: "frontend/static/fonts", line: 1, rule: "CA-02-01:dir", text: "sin static/fonts" });
	}
	try {
		const html = await readFile(join(root, "frontend/src/app.html"), "utf8");
		const css = await readFile(join(root, "frontend/src/app.css"), "utf8");
		out.push(...checkFontLoading(html, css));
	} catch { /* sin app.html/css: ya fallan otros checks */ }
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
			else if (/\.svelte$/.test(p) || /(?<!\.test)\.ts$/.test(p)) files.push(p);
		}
	};
	for (const s of SCOPES) await walk(join(root, s));
	for (const f of files) {
		const raw = await readFile(f, "utf8");
		out.push(...checkFontFamily(f, raw));
		out.push(...checkFontSizes(f, raw));
	}
	return out;
};

if (import.meta.main) {
	const root = process.cwd();
	const vs = await checkTree(root);
	for (const x of vs) console.log(`${x.file}:${x.line}: ${x.rule} ${x.text}`);
	if (vs.length > 0) {
		console.error(`check-typography: ${vs.length} violación(es)`);
		process.exit(1);
	}
	console.log("check-typography: OK");
}

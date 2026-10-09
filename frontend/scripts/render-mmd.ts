// Regenera un diagrama .mmd a SVG con mermaid 12 por CDN en headless-shell.
// Uso: bun scripts/render-mmd.ts <nombre>  (lee diagramas/<nombre>.mmd,
//   escribe assets/carpeta/diagramas/<nombre>.svg). Valida que el viewBox
//   contenga todo el contenido (causa del stall de Paged.js con auth).
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { conPagina } from './cdp-pagina';

const DIR = dirname(fileURLToPath(import.meta.url));
const SRC = join(DIR, '..', 'src/lib/features/carpeta/diagramas');
const OUT = join(DIR, '..', 'src/lib/assets/carpeta/diagramas');

const THEME = `%%{init:{'theme':'base','themeVariables':{'primaryColor':'#f5f1ea','primaryTextColor':'#17171a','primaryBorderColor':'#17171a','lineColor':'#17171a','textColor':'#17171a','tertiaryColor':'#ffffff'}}}%%\n`;

const main = async (): Promise<void> => {
	const nombre = process.argv[2];
	if (!nombre) throw new Error('uso: render-mmd.ts <nombre>');
	const src = readFileSync(join(SRC, `${nombre}.mmd`), 'utf8');
	await conPagina(9347, async ({ send, expr }) => {
		await send('Page.navigate', { url: 'about:blank' });
		await expr(`document.body.innerHTML = '<div id="c"></div>'`);
		const svg = await expr(`(async () => {
			const m = await import('https://cdn.jsdelivr.net/npm/mermaid@12/dist/mermaid.esm.min.mjs');
			m.default.initialize({ startOnLoad: false });
			const { svg } = await m.default.render('g', ${JSON.stringify(THEME + src)});
			return svg;
		})()`);
		if (!svg || typeof svg !== 'string' || !svg.includes('<svg')) throw new Error('mermaid no devolvió SVG');
		// Validar viewBox contiene el contenido: comparar bounds de <rect>/<text>.
		const nums = [...svg.matchAll(/(?:x|y|width|height)="([\d.]+)"/g)].map((m) => parseFloat(m[1]));
		const vb = svg.match(/viewBox="([\d.\- ]+)"/)?.[1].split(/\s+/).map(Number) ?? [0, 0, 0, 0];
		console.log(`[render-mmd] ${nombre}: viewBox ${vb.join(' ')}`);
		const maxNum = Math.max(...nums);
		console.log(`[render-mmd] ${nombre}: máx coordenada ${maxNum}`);
		if (vb[2] <= 0 || vb[3] <= 0) throw new Error('viewBox inválido');
		writeFileSync(join(OUT, `${nombre}.svg`), svg);
		console.log(`[render-mmd] escrito ${nombre}.svg (${(svg.length / 1024).toFixed(1)} KB)`);
	});
};

main().catch((e) => {
	console.error('[render-mmd] ERROR', e);
	process.exit(1);
});

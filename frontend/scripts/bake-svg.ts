// Hornea los estilos computados (fill/stroke/fuentes) como atributos
// presentación en cada SVG de diagramas. Paged.js fragmenta las figuras
// y puede dejar el <style> en otro fragmento que las formas: sin el
// <style>, los rellenos por clase caen a negro en el PDF. Con los
// atributos horneados el impreso es idéntico a la pantalla.
// Uso: bun scripts/bake-svg.ts  (sobrescribe assets/carpeta/diagramas/*.svg)
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { conPagina } from './cdp-pagina';

const DIR = dirname(fileURLToPath(import.meta.url));
const OUT = join(DIR, '..', 'src/lib/assets/carpeta/diagramas');

const main = async (): Promise<void> => {
	const files = readdirSync(OUT).filter((f) => f.endsWith('.svg')).sort();
	console.log(`[bake-svg] ${files.length} diagramas`);
	await conPagina(9346, async ({ send, expr }) => {
		await send('Page.navigate', { url: 'about:blank' });
		for (const file of files) {
			const raw = readFileSync(join(OUT, file), 'utf8');
			const baked = await expr(
				`(function(){var holder=document.createElement('div');holder.style.cssText='position:absolute;left:-99999px;top:0;';holder.innerHTML=${JSON.stringify(raw)};document.body.appendChild(holder);var svg=holder.querySelector('svg');if(!svg)return null;var els=svg.querySelectorAll('path,rect,circle,ellipse,polygon,polyline,line,text');els.forEach(function(el){var cs=getComputedStyle(el);if(el.tagName==='text'){el.setAttribute('fill',cs.fill);el.setAttribute('font-family',cs.fontFamily);el.setAttribute('font-size',cs.fontSize);el.setAttribute('font-weight',cs.fontWeight);}else{el.setAttribute('fill',cs.fill);el.setAttribute('stroke',cs.stroke);el.setAttribute('stroke-width',cs.strokeWidth);}});var st=svg.querySelector('style');if(st)st.remove();var out=new XMLSerializer().serializeToString(svg);holder.remove();return out;})()`
			);
			if (!baked || typeof baked !== 'string' || !baked.includes('<svg'))
				throw new Error(`horneado vacío: ${file}`);
			writeFileSync(join(OUT, file), baked);
			console.log(`[bake-svg] ${file} (${(baked.length / 1024).toFixed(1)} KB)`);
		}
	});
};

main().catch((e) => {
	console.error('[bake-svg] ERROR', e);
	process.exit(1);
});

/**
 * Tests de DIS-05 (iconos y prohibición de emojis).
 *
 * CA-DIS-05-01: recorre `src` y falla ante emoji o pictograma Unicode fuera
 * de comentarios. También exige que solo `Icono` y `Shell` importen Lucide.
 * CA-DIS-05-02: todo botón cuyo contenido es solo un icono lleva `aria-label`.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const RAIZ_SRC = join(__dirname, '..', '..');
const EMOJI = /\p{Extended_Pictographic}/u;
const PICTOGRAMAS = ['✓', '✕', '⋯', '▾', '↑', '←', '→', '‹', '›', '＋'];

function archivos(dir: string, acc: string[] = []): string[] {
	for (const e of readdirSync(dir)) {
		const p = join(dir, e);
		if (statSync(p).isDirectory()) {
			if (e !== 'assets') archivos(p, acc);
		} else if (/\.(svelte|ts)$/.test(e) && !/\.test\.ts$/.test(e)) {
			acc.push(p);
		}
	}
	return acc;
}

// Propósito: los comentarios pueden nombrar el carácter prohibido al
// documentar la regla; el test mira solo el código visible.
function sinComentarios(texto: string, esSvelte: boolean): string {
	let t = texto.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
	if (esSvelte) t = t.replace(/<!--[\s\S]*?-->/g, '');
	return t;
}

describe('DIS-05 iconos y prohibicion de emojis', () => {
	it('CA-DIS-05-01: sin emojis ni pictogramas fuera de comentarios', () => {
		const fallas: string[] = [];
		for (const f of archivos(RAIZ_SRC)) {
			const texto = readFileSync(f, 'utf8');
			const limpio = sinComentarios(texto, f.endsWith('.svelte'));
			const lineaEmoji = limpio.split('\n').findIndex((l) => EMOJI.test(l));
			if (lineaEmoji >= 0) {
				fallas.push(`${f}:${lineaEmoji + 1} (emoji)`);
				continue;
			}
			const pic = PICTOGRAMAS.find((c) => limpio.includes(c));
			if (pic) fallas.push(`${f} (pictograma ${pic})`);
		}
		expect(fallas, fallas.join('\n')).toEqual([]);
	});

	it('CA-DIS-05-01b: solo Icono y Shell importan @lucide/svelte', () => {
		const fallas: string[] = [];
		for (const f of archivos(RAIZ_SRC)) {
			const texto = readFileSync(f, 'utf8');
			if (texto.includes('@lucide/svelte') && !/(primitives\/Icono\.svelte|features\/nav\/Shell\.svelte)$/.test(f)) {
				fallas.push(f);
			}
		}
		expect(fallas, fallas.join('\n')).toEqual([]);
	});

	it('CA-DIS-05-02: todo boton solo-icono tiene aria-label', () => {
		const fallas: string[] = [];
		for (const f of archivos(RAIZ_SRC).filter((x) => x.endsWith('.svelte'))) {
			const texto = readFileSync(f, 'utf8');
			const botones = texto.match(/<(?:button|Button)[\s\S]*?<\/(?:button|Button)>|<(?:button|Button)[\s\S]*?\/>/g) ?? [];
			for (const b of botones) {
				const esComp = b.startsWith('<Button');
				const interior = b
					.replace(/<(?:button|Button)[\s\S]*?>/, '')
					.replace(/<\/(?:button|Button)>|\/>$/, '')
					.replace(/<!--[\s\S]*?-->/g, '')
					.replace(/\{@const[^}]*\}/g, '')
					.replace(/\{#if[^}]*\}|\{:else[^}]*\}|\{\/if\}/g, '')
					.trim();
				const soloIcono = /^<Icono[\s\S]*?\/>$/.test(interior);
				const conNombre = new RegExp(`<${esComp ? 'Button' : 'button'}[^>]*aria-label=`).test(b);
				if (soloIcono && !conNombre) fallas.push(f);
			}
		}
		expect(fallas, fallas.join('\n')).toEqual([]);
	});
});

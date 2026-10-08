// TYPE: Functional
// ROLE: Motor markdown del composer (ida y vuelta con el DOM).
// RESPONSIBILITY: Convertir DOM<->marcas (*negrita*, _cursiva_, <f:id>, listas,
// tablas, citas) sin tocar estado del componente; el cursor nunca salta.
// MAIN OPERATION: domToMarkdown lee el editor; markdownToHtml pinta el inicial.

import { fontIdOf, fontIdOfClass, fontClassOf } from '$lib/domain/fonts';

const inlineMd = (n: Node): string => {
	let out = '';
	for (const c of [...(n.childNodes ?? [])]) {
		if (c.nodeType === 3) out += c.textContent ?? '';
		else if (c instanceof HTMLElement) {
			const inner = inlineMd(c);
			const tag = c.tagName;
			if (tag === 'STRONG' || tag === 'B') out += `*${inner}*`;
			else if (tag === 'EM' || tag === 'I') out += `_${inner}_`;
			else if (tag === 'BR') out += '\n';
			else if (tag === 'SPAN' || tag === 'FONT') {
				const st = (c as HTMLElement).style;
				const w = st.fontWeight.toLowerCase();
				const it = st.fontStyle.toLowerCase() === 'italic' || st.fontStyle.toLowerCase() === 'oblique';
				const bold = w === 'bold' || Number(w) >= 600;
				const fid = fontIdOf(st.fontFamily || (c as HTMLElement).getAttribute('face') || '') || fontIdOfClass((c as HTMLElement).className);
				let t = inner;
				if (it) t = `_${t}_`;
				if (bold) t = `*${t}*`;
				if (fid) t = `<f:${fid}>${t}</f>`;
				out += t;
			} else out += inner;
		}
	}
	return out;
}
// Propósito: el navegador anida bloques dentro de DIVs; se camina recursivo.
const BLOCKS = new Set(['UL', 'OL', 'H1', 'H2', 'BLOCKQUOTE', 'DIV', 'P', 'LI']);
/** Marca del propio elemento (walk baja al nodo y pierde su estilo). */
const selfMd = (el: HTMLElement): string => {
	const inner = inlineMd(el);
	const tag = el.tagName;
	if (tag === 'STRONG' || tag === 'B') return `*${inner}*`;
	if (tag === 'EM' || tag === 'I') return `_${inner}_`;
	if (tag === 'SPAN' || tag === 'FONT') {
		const st = el.style;
		const w = st.fontWeight.toLowerCase();
		const it = st.fontStyle.toLowerCase() === 'italic' || st.fontStyle.toLowerCase() === 'oblique';
		const fid = fontIdOf(st.fontFamily || el.getAttribute('face') || '') || fontIdOfClass(el.className);
		let t = inner;
		if (it) t = `_${t}_`;
		if (w === 'bold' || Number(w) >= 600) t = `*${t}*`;
		if (fid) t = `<f:${fid}>${t}</f>`;
		return t;
	}
	return inner;
};
/** Lee el editor y devuelve marcas (*negrita*, listas, tablas). */
export const domToMarkdown = (root: HTMLElement): string => {
	const lines: string[] = [];
	let order = 0;
	const walk = (n: Node) => {
		if (n.nodeType === 3) {
			const t = (n.textContent ?? '').replace(/\u00a0/g, ' ');
			if (t.trim() !== '') lines.push(t.trim());
			return;
		}
		if (!(n instanceof HTMLElement)) return;
		if (n.classList.contains('widget')) return;
		const tag = n.tagName;
		if (tag === 'TABLE') {
			for (const tr of [...n.querySelectorAll('tr')]) {
				const cells = [...tr.querySelectorAll('td, th')].map((c) => inlineMd(c).trim());
				if (cells.some((c) => c !== '')) lines.push(`| ${cells.join(' | ')} |`);
			}
		}
		else if (tag === 'H1') lines.push(`# ${inlineMd(n).trim()}`);
		else if (tag === 'H2') lines.push(`## ${inlineMd(n).trim()}`);
		else if (tag === 'BLOCKQUOTE') lines.push(`> ${inlineMd(n).trim()}`);
		else if (tag === 'UL') for (const li of [...n.children]) lines.push(`- ${inlineMd(li).trim()}`);
		else if (tag === 'OL') {
			let i = 0;
			for (const li of [...n.children]) {
				i += 1;
				lines.push(`${i}. ${inlineMd(li).trim()}`);
			}
		} else if (tag === 'LI') lines.push(`- ${inlineMd(n).trim()}`);
		else if (tag === 'BR') return;
		else if ([...(n.childNodes ?? [])].some((c) => c instanceof HTMLElement && BLOCKS.has(c.tagName))) {
			for (const c of [...(n.childNodes ?? [])]) walk(c);
		} else {
			const t = n instanceof HTMLElement && ['SPAN', 'FONT', 'STRONG', 'B', 'EM', 'I'].includes(n.tagName) ? selfMd(n) : inlineMd(n);
			if (t.trim() !== '') lines.push(t.trim());
		}
		order = 0;
	};
	for (const c of [...root.childNodes]) walk(c);
	return lines.join('\n');
}
const escapeHtml = (s: string): string =>
	s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// Propósito: las fuentes viajan como <f:id>…</f> y se pintan con su familia.
const inlineHtml = (s: string): string => {
	const kept: string[] = [];
	const hidden = s.replace(/<f:([a-z]+)>(.+?)<\/f>/g, (_m: string, id: string, inner: string) => {
		kept.push(`<span class="${fontClassOf(id)}">${inlineHtml(inner)}</span>`);
		return `\u0001${kept.length - 1}\u0002`;
	});
	return escapeHtml(hidden)
		.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
		.replace(/_([^_]+)_/g, '<em>$1</em>')
		.replace(/\u0001(\d+)\u0002/g, (_m: string, i: string) => kept[Number(i)] ?? '');
};
/** Pinta marcas iniciales como HTML del editor. */
export const markdownToHtml = (md: string): string => {
	const out: string[] = [];
	let inTbl = false;
	const closeTbl = (): void => {
		if (inTbl) out.push('</table>');
		inTbl = false;
	};
	let list: 'ul' | 'ol' | null = null;
	const close = () => {
		if (list) out.push(list === 'ul' ? '</ul>' : '</ol>');
		list = null;
	};
	for (const raw of md.split('\n')) {
		const line = raw.trim();
		if (line.startsWith('# ')) {
			close();
			closeTbl();
			out.push(`<h1>${inlineHtml(line.slice(2).trim())}</h1>`);
		} else if (line.startsWith('## ')) {
			close();
			closeTbl();
		out.push(`<h2>${inlineHtml(line.slice(3).trim())}</h2>`);
		} else if (line.startsWith('> ')) {
			close();
			closeTbl();
		out.push(`<blockquote>${inlineHtml(line.slice(2).trim())}</blockquote>`);
		} else if (/^(-|•) /.test(line)) {
		closeTbl();
			if (list !== 'ul') {
				close();
			out.push('<ul>');
				list = 'ul';
			}
			out.push(`<li>${inlineHtml(line.slice(2).trim())}</li>`);
			} else if (/^\d+\. /.test(line)) {
		closeTbl();
			if (list !== 'ol') {
				close();
			out.push('<ol>');
				list = 'ol';
			}
			out.push(`<li>${inlineHtml(line.replace(/^\d+\. /, '').trim())}</li>`);
			} else if (line === '') {
			close();
			closeTbl();
			} else if (line.startsWith('|') && line.endsWith('|') && line.length > 2) {
			close();
			if (!inTbl) {
				out.push('<table class="rich-table">');
				inTbl = true;
			}
			const cells = line.slice(1, -1).split('|').map((c) => `<td>${inlineHtml(c.trim())}</td>`).join('');
			out.push(`<tr>${cells}</tr>`);
			} else {
			close();
			closeTbl();
			out.push(`<div>${inlineHtml(raw.trim())}</div>`);
			}
		}
	close();
	closeTbl();
	return out.join('');
}

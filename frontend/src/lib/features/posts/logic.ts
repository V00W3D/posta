// TYPE: Functional
// ROLE: Post helpers: drafts, threads, markdown, metrics and actions.
// RESPONSIBILITY: Draft, conversation, share, detail, metrics, render and receipt.
// DEFINES: ver marcadores por bloque.
import { DocBlock, shortTitle } from '$lib/contracts/doc';
import { POST_VISIBILITY_LEVELS, type PostVisibilityLevel } from '$lib/contracts/visibility';
import { BASE_URL, http } from '$lib/core/http';
import { fontClassOf, fontIdOf, fontIdOfClass } from '$lib/domain/fonts';
import { blockId, parseRichText } from '$lib/domain/post';
import type { Post, PostItem, PostMessage } from '$lib/domain/post';
import { subirMedio } from '$lib/features/media';
import { seenApi } from '$lib/features/posts/api';
import { toast } from '$lib/core/toast.svelte';
// NOTA: sin import estático de stores (ciclo logic→stores→api→logic);
// la sesión se pide por import dinámico dentro de `fire` (ya async).
import { messageApi, postsApi } from './api';

// ── idempotencia.ts:  Idempotencia del alta — clave por intento de formulario. ──
/** Genera un uuid v4 (crypto.randomUUID con fallback a Math.random). */
export const nuevaKey = (): string => {
	if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
		return crypto.randomUUID();
	}
	const b = (): string =>
		Math.floor(Math.random() * 0xffffffff)
			.toString(16)
			.padStart(8, '0');
	const r = b() + b();
	return `${r.slice(0, 8)}-${r.slice(8, 12)}-4${r.slice(13, 16)}-${((parseInt(r[16], 16) & 0x3) | 0x8).toString(16)}${r.slice(17, 20)}-${r.slice(20, 32)}`;
}

/**
 * Arma el header de idempotencia; clave vacía = sin header.
 * @param key - Clave del intento de alta.
 * @returns Headers con Idempotency-Key o vacío.
 */
/** Símbolo exportado `cabezaIdempotencia`. */
export const cabezaIdempotencia = (key: string | null | undefined): Record<string, string> => {
	const k = (key ?? '').trim();
	return k ? { 'Idempotency-Key': k } : {};
}

// ── permisoEdicion.ts:  Decisión cliente de edición de postas (UI-10) ──
/** Mínimo de la posta para decidir edición en cliente (autor o grupo). */
export type PostEditableMin = {
	author_id: string;
	grupo_slug?: string | null;
}

/**
 * Propósito: no negar en cliente lo que el backend permite (posta de grupo
 * con permiso 'publicar' se edita aunque no seas el autor). Sin grupo, solo
 * el autor edita; sin sesión nunca se muestra el editor.
 * Lo que falla si miente: un editor de grupo vería "no disponible" (falso
 * 404) o un ajeno vería el formulario (oráculo). Efecto: booleano puro.
 */
/** Símbolo exportado `puedeEditarEnCliente`. */
export const puedeEditarEnCliente = (
	post: PostEditableMin | null | undefined,
	userId: string
): boolean => {
	if (!post || !userId) return false;
	if (post.author_id === userId) return true;
	// Con grupo el backend decide (puedeActuarComo 'publicar'); el cliente deja intentar.
	if (post.grupo_slug) return true;
	return false;
}

// ── conversation.ts:  Lógica pura de la conversación del detalle (UI-44) ──
/** Encuentro fijado (CD): sale de los items o de la constancia del chat. */
export const encuentroFijadoDe = (
	items: PostItem[],
	messages: Pick<PostMessage, 'cuerpo'>[]
): string | null => {
	const lugar = items.find((i) => (i.data as Record<string, unknown>)['key'] === 'lugar_encuentro');
	const cuando = items.find((i) => i.label === 'encuentro');
	const vl = lugar ? String((lugar.data as Record<string, unknown>)['value'] ?? '') : '';
	const vc = cuando
		? String(
				((cuando.data as Record<string, unknown>)['start'] as string | undefined) ??
					(cuando.data as Record<string, unknown>)['value'] ??
					''
			)
		: '';
	if (vl || vc) return [vl, vc].filter(Boolean).join(' — ') || null;
	const constancia = [...messages]
		.reverse()
		.find((m) => m.cuerpo.toLowerCase().startsWith('encuentro fijado:'));
	if (!constancia) return null;
	return constancia.cuerpo.slice('encuentro fijado:'.length).trim() || null;
}

// ── share.ts: share.ts ──
/**
 * @module compartir
 * @description Enlace para compartir una posta fuera de la plataforma.
 *              Apunta al endpoint `/compartir/postas/:id` del backend, que
 *              sirve la tarjeta Open Graph y redirige al cliente.
 *
 * @example
 * ```ts
 * import { shareUrl } from '$lib/features/posts/logic';
 * const url = shareUrl(posta.id);
 * ```
 */


/** Arma el enlace compartible de una posta (el que genera la vista previa al pegarlo). */
export const shareUrl = (id: string, base: string = BASE_URL): string => {
	return `${base.replace(/\/+$/, '')}/compartir/postas/${id}`;
}

/** Copia un texto al portapapeles, con fallback para navegadores sin Clipboard API. */
export const copiarAlPortapapeles = async (text: string): Promise<boolean> => {
	try {
		await navigator.clipboard.writeText(text);
		return true;
	} catch {
		const area = document.createElement('textarea');
		area.value = text;
		area.setAttribute('readonly', '');
		area.style.position = 'fixed';
		area.style.opacity = '0';
		document.body.appendChild(area);
		area.select();
		let ok = false;
		try {
			ok = document.execCommand('copy');
		} catch {
			ok = false;
		}
		area.remove();
		return ok;
	}
}

// ── detail.ts:  Lógica pura del detalle de posta (UI-08) ──
/** Destino de login para una acción sin sesión desde el detalle inline. */
export const loginRedirect = (id: string): string => {
	return `/login?redirect=${encodeURIComponent(`/feed?post=${id}`)}`;
}

/** Arma el payload de adhesión: verbo válido de la categoría; monto solo con `ofrecer`. */
export const buildResponsePayload = (
	type: string,
	category: string,
	monto: string | undefined,
	esVerbo: (category: string, tipo: string) => boolean
): { tipo: string; monto?: string } | { error: string } => {
	if (!esVerbo(category, type)) return { error: `«${type}» no vale para esta posta` };
	const m = (monto ?? '').trim();
	if (type !== 'ofrecer' && m) return { error: 'El monto solo vale con ofrecer' };
	if (type === 'ofrecer' && !m) return { tipo: type };
	return m ? { tipo: type, monto: m } : { tipo: type };
}

// ── thread.ts:  Hilos de comentarios POST-14 — árbol en memoria desde lista plana. ──
/** Tope visual de sangría (POST-14): más allá sigue anidado sin más margen. */
export const MAX_VISUAL_DEPTH = 6;

/** Nodo del hilo: mensaje más hijos en orden cronológico y profundidad. */
export type ThreadNode = {
	message: PostMessage;
	children: ThreadNode[];
	/** Profundidad lógica (0 = raíz). */
	depth: number;
	/** Cantidad de descendientes (para "N respuestas"). */
	descendants: number;
};

/** Arma el árbol del hilo desde la lista plana cronológica. */
export const buildThread = (messages: PostMessage[]): ThreadNode[] => {
	const byId = new Map<string, ThreadNode>();
	for (const m of messages) byId.set(m.id, { message: m, children: [], depth: 0, descendants: 0 });
	const roots: ThreadNode[] = [];
	for (const node of byId.values()) {
		const parentId = node.message.parent_id ?? null;
		const parent = parentId ? byId.get(parentId) : undefined;
		if (parent && parent !== node) {
			node.depth = parent.depth + 1;
			parent.children.push(node);
		} else {
			node.depth = 0;
			roots.push(node);
		}
	}
	const count = (n: ThreadNode): number => {
		let total = 0;
		for (const c of n.children) total += 1 + count(c);
		n.descendants = total;
		return total;
	};
	for (const r of roots) count(r);
	return roots;
};

/** Profundidad visual con tope (la sangría no crece más allá del máximo). */
export const visualDepth = (depth: number): number => Math.min(Math.max(0, depth), MAX_VISUAL_DEPTH);

// ── metrics.ts:  Pure math for post metrics charts (POST-21) ──
/** One visible metric in the chart. */
export type MetricRow = {
	/** Stable key. */
	key: string;
	/** Spanish label. */
	label: string;
	/** Non-negative integer value. */
	value: number;
};

/** Raw input: what the frontend already carries from the detail. */
export type MetricInput = {
	comments: number;
	views: number;
	reactions: Record<string, number>;
	responseCounts: Record<string, number>;
};

const asInt = (n: unknown): number => {
	const v = typeof n === 'number' && Number.isFinite(n) ? Math.floor(n) : 0;
	return v < 0 ? 0 : v;
};

const sumCounts = (r: Record<string, number>): number =>
	Object.values(r).reduce((acc, n) => acc + asInt(n), 0);

/**
 * Builds the requested metric rows (2 to 4 of the 4 known keys).
 * @param input - Counts the frontend already carries.
 * @param keys - Keys to include (comments, reactions, views, responses).
 */
/** Símbolo exportado `buildMetricRows`. */
export const buildMetricRows = (input: MetricInput, keys: readonly string[]): MetricRow[] => {
	const all: Record<string, MetricRow> = {
		comments: { key: 'comments', label: 'Comentarios', value: asInt(input.comments) },
		reactions: { key: 'reactions', label: 'Reacciones', value: sumCounts(input.reactions) },
		views: { key: 'views', label: 'Vistos', value: asInt(input.views) },
		responses: { key: 'responses', label: 'Adhesiones', value: sumCounts(input.responseCounts) }
	};
	const wanted = keys.filter((k) => k in all).slice(0, 4);
	const rows = wanted.map((k) => all[k] as MetricRow);
	if (rows.length >= 2) return rows;
	return ['comments', 'reactions'].map((k) => all[k] as MetricRow);
};

/** Pie slice with precomputed angles. */
export type PieSlice = MetricRow & { from: number; to: number };

/**
 * Splits 360 degrees across rows by value.
 * @param rows - Rows with values already built.
 */
export const pieSlices = (rows: MetricRow[]): PieSlice[] => {
	const total = rows.reduce((acc, r) => acc + r.value, 0);
	if (total <= 0) return rows.map((r) => ({ ...r, from: 0, to: 0 }));
	let acc = 0;
	return rows.map((r) => {
		const span = (r.value / total) * 360;
		const s = { ...r, from: acc, to: acc + span };
		acc += span;
		return s;
	});
};

// ── post-note.ts: post-note.ts ──
/**
 * @module posta
 * @description Lógica pura del Posta (DIS-04): dato clave por canal,
 *              verbos visibles (≤2 + Más) y renglones recortados.
 */


/** Dato clave CD por canal: una sola cosa, definida por plantilla. */
export const keyDetailOf = (
	category: string,
	post: {
		precio?: string | null;
		moneda?: string | null;
		fecha?: string | null;
		zona?: string | null;
		vistoEn?: string | null;
	}
): { kind: 'precio' | 'fecha' | 'lugar' | 'nada'; text: string } => {
	if (category === 'mercado' && post.precio) {
		return { kind: 'precio', text: post.moneda ? `${post.moneda} ${post.precio}` : post.precio };
	}
	if (category === 'eventos' && post.fecha) return { kind: 'fecha', text: post.fecha };
	const place = post.vistoEn ?? post.zona;
	if (place) return { kind: 'lugar', text: place };
	return { kind: 'nada', text: '' };
}

/** Renglones CC: hasta 3 pares etiqueta/valor de la plantilla. */
export const rowsOf = (
	items: Array<{ label: string; value: string }>,
	max = 3
): Array<{ label: string; value: string }> => {
	return items.filter((r) => r.label.trim() && r.value.trim()).slice(0, max);
}

// ── borrador.ts:  Borrador local del editor de postas (UI-09). ──
/** Snapshot mínimo del formulario para sobrevivir a un cierre accidental. */
export type BorradorPosta = {
	canal: string;
	body: string;
	fotos: string[];
	visibilidad: string;
	base?: string;
	groupSlug: string;
	ocultos: string[];
	extra: { id: string; type: string; data: Record<string, unknown> }[];
	guardadoEn: number;
}

/** Clave del borrador de alta (el de edición vive bajo `posta-borrador-editar:<id>`). */
export const keyBorrador = (modo: 'crear' | 'editar', id?: string): string => {
	return modo === 'editar' && id ? `posta-borrador-editar:${id}` : 'posta-borrador-nueva';
}

/**
 * Guarda el borrador solo con campos de texto (sin lat/lng ni estilo).
 * @param key - Clave del borrador (alta o edición).
 * @param b - Snapshot del formulario sin fecha.
 * @returns Snapshot guardado con fecha.
 */
/** Símbolo exportado `guardarBorrador`. */
export const guardarBorrador = (key: string, b: Omit<BorradorPosta, 'guardadoEn'>): BorradorPosta => {
	const snap: BorradorPosta = { ...b, guardadoEn: Date.now() };
	try {
		localStorage.setItem(key, JSON.stringify(snap));
	} catch {
		// Sin almacenamiento (privado, lleno): el borrador se pierde en silencio.
	}
	return snap;
}

/** Lee el snapshot o null si no hay o está corrupto (y lo limpia). */
export const leerBorrador = (key: string): BorradorPosta | null => {
	let raw: string | null = null;
	try {
		raw = localStorage.getItem(key);
	} catch {
		return null;
	}
	if (!raw) return null;
	try {
		const o = JSON.parse(raw) as Partial<BorradorPosta>;
		if (typeof o.body !== 'string' && !Array.isArray(o.fotos)) return null;
		const strs = (v: unknown): string[] => Array.isArray(v) ? (v as unknown[]).filter((p): p is string => typeof p === 'string') : [];
		return {
			canal: typeof o.canal === 'string' ? o.canal : '',
			body: typeof o.body === 'string' ? o.body : '',
			fotos: strs(o.fotos),
			visibilidad: typeof o.visibilidad === 'string' ? o.visibilidad : 'publica',
			groupSlug: typeof o.groupSlug === 'string' ? o.groupSlug : '',
			ocultos: strs(o.ocultos),
			extra: Array.isArray(o.extra) ? (o.extra as BorradorPosta['extra']) : [],
			guardadoEn: typeof o.guardadoEn === 'number' ? o.guardadoEn : 0
		};
	} catch {
		try {
			localStorage.removeItem(key);
		} catch {
			// Sin almacenamiento: nada que limpiar.
		}
		return null;
	}
}

/** Borra el snapshot (tras publicar o descartar). */
export const limpiarBorrador = (key: string): void => {
	try {
		localStorage.removeItem(key);
	} catch {
		// Sin almacenamiento: nada que limpiar.
	}
}

/** "hace 5 s" para la etiqueta AD del editor; puro y testeable. */
export const haceCuanto = (guardadoEn: number, ahora: number = Date.now()): string => {
	const s = Math.max(0, Math.round((ahora - guardadoEn) / 1000));
	if (s < 5) return 'ahora mismo';
	if (s < 60) return `hace ${s} s`;
	const m = Math.floor(s / 60);
	if (m < 60) return `hace ${m} min`;
	const h = Math.floor(m / 60);
	return `hace ${h} h`;
}

// ── post-markdown.ts:  Motor markdown del composer (ida y vuelta con el DOM). ──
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

// ── post-widgets.ts:  Bloques vivos del composer (encuesta, item, enlace, foto, audio, tabla). ──
/** Entrada de la fábrica: elemento del editor y toque de reactividad. */
export type WidgetHost = {
	getEditor: () => HTMLDivElement | null;
	touch: () => void;
};

/** Ata las ops de bloques al editor (getEditor + touch). */
export const createWidgetOps = (host: WidgetHost) => {
	const { getEditor, touch } = host;
	// Propósito: true si el cursor está adentro de un bloque vivo.
	const inWidget = (): boolean => {
		const node = document.getSelection()?.anchorNode;
		if (!node || !getEditor()) return false;
		const host = node instanceof HTMLElement ? node : node.parentElement;
		return !!host?.closest?.('.widget');
	}
	// Propósito: cantidad de bloques vivos en el nivel superior del editor.
	const widgetCount = (): number => getEditor()?.querySelectorAll(':scope > .widget').length ?? 0;
	// Propósito: cuántas fotos-bloque hay en el editor (tope de subida).
	const photoCount = (): number => {
	
		return getEditor()?.querySelectorAll(':scope > .widget[data-block="image"]').length ?? 0;
	}

	const cleanText = (el: Element | null): string => (el?.textContent ?? '').replace(/\u00a0/g, ' ').trim();
	// Propósito: campo editable con ejemplo fantasma.
	const fieldEl = (ph: string, text = ''): HTMLDivElement => {
		const d = document.createElement('div');
		d.className = 'w-field';
		d.contentEditable = 'true';
		d.dataset['ph'] = ph;
		d.textContent = text;
		return d;
	}
	// Propósito: envoltorio SVG con el trazo de la app (DIS-05).
	const svgEl = (inner: string): string =>
		`<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
	// Propósito: SVG de estrella y de cruz (sin glifos baneados por CI).
	const SVG_STAR = svgEl('<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>');
	const SVG_X = svgEl('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>');
	// Propósito: más, borrar, varias, quiz, foto y modo (iconografía sin letras).
	const SVG_PLUS = svgEl('<path d="M5 12h14"/><path d="M12 5v14"/>');
	const SVG_TRASH = svgEl('<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>');
	const SVG_MULTI = svgEl('<path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/>');
	const SVG_QUIZ = svgEl('<path d="M21.42 10.92a1 1 0 0 0-.02-1.84L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.83l8.57 3.91a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/>');
	const SVG_PHOTO = svgEl('<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21"/>');
	const SVG_FULL = svgEl('<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>');
	const SVG_MINI = svgEl('<path d="M8 3v3a2 2 0 0 1-2 2H3"/><path d="M21 8h-3a2 2 0 0 1-2-2V3"/><path d="M3 16h3a2 2 0 0 1 2 2v3"/><path d="M16 21v-3a2 2 0 0 1 2-2h3"/>');
	const SVG_FILE = svgEl('<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/>');
	const SVG_AUDIO = svgEl('<path d="M2 13a2 2 0 0 0 2-2V7a2 2 0 0 1 4 0v13a2 2 0 0 0 4 0V4a2 2 0 0 1 4 0v13a2 2 0 0 0 4 0v-4a2 2 0 0 1 2-2"/>');
	// Propósito: la app detecta URLs pegadas o escritas (http/https).
	const URL_RE = /^https?:\/\/\S+$/i;
	// Propósito: botón chico del bloque (siempre type button).
	const actBtn = (act: string, label: string, title: string, html?: string): HTMLButtonElement => {
		const b = document.createElement('button');
		b.type = 'button';
		b.className = 'w-btn';
		b.dataset['act'] = act;
		if (html) b.innerHTML = html;
		else b.textContent = label;
		b.title = title;
		b.setAttribute('aria-label', title);
		return b;
	}
	// Propósito: cáscara no editable del bloque con su tipo y id.
	const shellEl = (kind: string, bid: string): HTMLDivElement => {
		const w = document.createElement('div');
		w.className = 'widget';
		w.contentEditable = 'false';
		w.dataset['block'] = kind;
		w.dataset['bid'] = bid;
		return w;
	}
	// Propósito: interruptor con icono (apagado claro, prendido negro).
	const toggleBtn = (act: string, title: string, html: string, on: boolean): HTMLButtonElement => {
		const b = actBtn(act, '', title, html);
		if (on) b.classList.add('on');
		b.setAttribute('aria-pressed', on ? 'true' : 'false');
		return b;
	}
	// Propósito: sincroniza los interruptores con lo guardado en el bloque.
	const paintToggles = (w: HTMLElement): void => {
		for (const act of ['multi', 'quiz']) {
			const b = w.querySelector(`[data-act="${act}"]`) as HTMLElement | null;
			const on = (act === 'multi' ? w.dataset['multiple'] : w.dataset['quiz']) === '1';
			if (b) {
				b.classList.toggle('on', on);
			b.setAttribute('aria-pressed', on ? 'true' : 'false');
			}
		}
	}
	// Propósito: fila de opción con estrella de correcta y cruz de borrado.
	const optionRow = (text = ''): HTMLDivElement => {
		const row = document.createElement('div');
		row.className = 'w-opt';
		const f = fieldEl('Opción…', text);
		f.dataset['poll'] = 'opt';
		row.append(f, actBtn('star', '', 'Marcar como correcta', SVG_STAR), actBtn('del-opt', '', 'Sacar opción', SVG_X));
		return row;
	}
	// Propósito: pinta las estrellas según la correcta elegida.
	const paintStars = (w: HTMLElement): void => {
		const want = w.dataset['correct'] ?? '-1';
		const rows = [...w.querySelectorAll(':scope > .w-opt')];
		rows.forEach((r, i) => {
			const star = r.querySelector('[data-act="star"]') as HTMLElement | null;
		if (star) star.classList.toggle('on', String(i) === want);
		});
	}
	// Propósito: deja el cursor al final del nodo (sin saltos).
	const placeCaretEnd = (el: Node) => {
		const sel = document.getSelection();
		if (!sel) return;
		const range = document.createRange();
		range.selectNodeContents(el);
		range.collapse(false);
		sel.removeAllRanges();
		sel.addRange(range);
	}
	// Propósito: deja el bloque en el editor (en el cursor o al final) y entra al primer campo.
	const placeWidget = (w: HTMLDivElement, focus: boolean): void => {
		const host = getEditor();
	if (!host) return;
		const sel = document.getSelection();
		let top: Node | null = sel && sel.rangeCount > 0 ? sel.anchorNode : null;
		while (top && top.parentNode !== host) top = top.parentNode;
		if (top && top.parentNode === host && host.contains(top)) top.parentNode.insertBefore(w, top.nextSibling);
		else host.appendChild(w);
		touch();
		if (!focus) return;
		const first = w.querySelector('.w-field') as HTMLElement | null;
		first?.focus();
		if (first) placeCaretEnd(first);
		w.scrollIntoView({ block: 'nearest' });
	}
	// Propósito: inserta o monta una encuesta (datos para borrador/edición).
	const insertPoll = (data?: { question: string; options: string[]; multiple?: boolean; correct?: number }, bid?: string, focus = true): void => {
		const host = getEditor();
	if (!host) return;
		const w = shellEl('poll', bid ?? blockId());
		const q = fieldEl('Pregunta…', data?.question ?? '');
		q.dataset['poll'] = 'q';
		w.appendChild(q);
		const opts = data?.options?.length ? data.options : ['', ''];
		for (const o of opts.slice(0, 8)) w.appendChild(optionRow(o));
		const quiz = data?.correct !== undefined;
		if (data?.multiple) w.dataset['multiple'] = '1';
		if (quiz) {
			w.dataset['quiz'] = '1';
			w.dataset['correct'] = String(data?.correct ?? 0);
		}
		const row = document.createElement('div');
		row.className = 'w-row';
		row.append(
			actBtn('add-opt', '', 'Agregar opción', SVG_PLUS),
			toggleBtn('multi', 'Varias respuestas', SVG_MULTI, !!data?.multiple),
			toggleBtn('quiz', 'Quiz: una es correcta', SVG_QUIZ, quiz),
			actBtn('drop', '', 'Sacar bloque', SVG_TRASH)
		);
		w.appendChild(row);
		paintToggles(w);
		if (quiz) paintStars(w);
		placeWidget(w, focus);
	}
	// Propósito: inserta o monta un ítem genérico: título, descripción,
	// una media (foto o archivo) y pares libres que salen en grande.
	const insertItem = (data?: { title: string; description: string; photo: string; file?: { url: string; name?: string }; fields?: { key: string; value: string }[] }, bid?: string, focus = true): void => {
		const host = getEditor();
	if (!host) return;
		const w = shellEl('item', bid ?? blockId());
		const img = document.createElement('img');
		img.className = 'w-photo';
		img.dataset['item'] = 'photo';
		img.alt = '';
		if (data?.photo) img.src = data.photo;
		else img.hidden = true;
		const chip = document.createElement('div');
		chip.className = 'w-filechip';
		chip.dataset['item'] = 'filechip';
		if (data?.file?.url) {
			chip.dataset['url'] = data.file.url;
			chip.textContent = data.file.name || 'Archivo';
		} else chip.hidden = true;
		const title = fieldEl('Qué es…', data?.title ?? '');
		title.dataset['item'] = 'title';
		const desc = fieldEl('Descripción (opcional)…', data?.description ?? '');
		desc.dataset['item'] = 'description';
		const pairs = document.createElement('div');
		pairs.className = 'w-pairs';
		pairs.dataset['item'] = 'pairs';
		for (const f of (data?.fields ?? [])) pairs.appendChild(pairRow(f.key, f.value));
		const pickPhoto = document.createElement('label');
		pickPhoto.className = 'w-btn';
		pickPhoto.innerHTML = SVG_PHOTO;
		pickPhoto.title = 'Agregar foto del ítem';
		pickPhoto.setAttribute('aria-label', 'Agregar foto del ítem');
		const photoInput = document.createElement('input');
		photoInput.type = 'file';
		photoInput.accept = 'image/jpeg,image/png,image/webp';
		photoInput.dataset['wphoto'] = '1';
		photoInput.hidden = true;
		pickPhoto.appendChild(photoInput);
		const pickFile = document.createElement('label');
		pickFile.className = 'w-btn';
		pickFile.innerHTML = SVG_FILE;
		pickFile.title = 'Agregar archivo (PDF) del ítem';
		pickFile.setAttribute('aria-label', 'Agregar archivo del ítem');
		const fileInput = document.createElement('input');
		fileInput.type = 'file';
		fileInput.accept = 'application/pdf';
		fileInput.dataset['wfile'] = '1';
		fileInput.hidden = true;
		pickFile.appendChild(fileInput);
		const row = document.createElement('div');
		row.className = 'w-row';
		row.append(pickPhoto, pickFile, actBtn('add-pair', '', 'Agregar par', SVG_PLUS), actBtn('drop', '', 'Sacar bloque', SVG_TRASH));
		w.append(img, chip, title, desc, pairs, row);
		placeWidget(w, focus);
	}
	// Propósito: fila clave:valor del ítem (el valor sale en grande al publicar).
	const pairRow = (key = '', value = ''): HTMLDivElement => {
		const row = document.createElement('div');
		row.className = 'w-pair';
		const k = fieldEl('Dato…', key);
		k.dataset['pair'] = 'key';
		const v = fieldEl('Valor…', value);
		v.dataset['pair'] = 'value';
		row.append(k, v, actBtn('del-pair', '', 'Sacar par', SVG_X));
		return row;
	}

	// Propósito: inserta o monta un enlace; la tarjeta se busca sola.
	const insertLink = (url: string, bid?: string, focus = false, known?: { title: string; image: string; site: string; description: string }): void => {
		const host = getEditor();
	if (!host) return;
		const w = shellEl('link', bid ?? blockId());
		w.dataset['url'] = url;
		w.dataset['mode'] = 'full';
		const card = document.createElement('div');
		card.className = 'w-prev w-loading';
		const row = document.createElement('div');
		row.className = 'w-row';
		row.append(actBtn('mode', '', 'Cambiar tamaño de la tarjeta', SVG_MINI), actBtn('drop', '', 'Sacar bloque', SVG_TRASH));
		w.append(card, row);
		placeWidget(w, focus);
		if (known && (known.title || known.site)) paintLinkPreview(w, known);
		else void doLinkFetch(w);
	}
	// Propósito: inserta o monta una foto como bloque al final del texto.
	const insertPhoto = (url: string, bid?: string): void => {
		const host = getEditor();
	if (!host || !url) return;
		const w = shellEl('image', bid ?? blockId());
		const img = document.createElement('img');
		img.className = 'w-photo';
		img.src = url;
		img.alt = '';
		const row = document.createElement('div');
		row.className = 'w-row';
		row.appendChild(actBtn('drop', '', 'Sacar foto', SVG_TRASH));
		w.append(img, row);
		placeWidget(w, false);
	}
	// Propósito: inserta o monta un audio como bloque al final del texto.
	const insertAudio = (url: string, bid?: string): void => {
		const host = getEditor();
	if (!host || !url) return;
		const w = shellEl('audio', bid ?? blockId());
		const player = document.createElement('audio');
		player.className = 'w-audio';
		player.src = url;
		player.controls = true;
		player.preload = 'none';
		const row = document.createElement('div');
		row.className = 'w-row';
		row.appendChild(actBtn('drop', '', 'Sacar audio', SVG_TRASH));
		w.append(player, row);
		placeWidget(w, false);
	}
	// Propósito: inserta o monta una tabla editable (celdas con texto).
	const tableCell = (text = ''): HTMLTableCellElement => {
		const td = document.createElement('td');
		td.className = 'w-cell';
		td.contentEditable = 'true';
		td.textContent = text;
		return td;
	};
	const tableRowEl = (cols: number, texts: string[] = []): HTMLTableRowElement => {
		const tr = document.createElement('tr');
		for (let i = 0; i < cols; i += 1) tr.appendChild(tableCell(texts[i] ?? ''));
		return tr;
	};
	const insertTable = (rows: string[][] = [['', ''], ['', '']], bid?: string, focus = true): void => {
		const host = getEditor();
	if (!host) return;
		const w = shellEl('table', bid ?? blockId());
		const table = document.createElement('table');
		table.className = 'w-table';
		for (const r of rows) table.appendChild(tableRowEl(Math.max(2, r.length), r));
		const bar = document.createElement('div');
		bar.className = 'w-row';
		bar.append(actBtn('add-row', '', 'Agregar fila', SVG_PLUS), actBtn('add-col', '', 'Agregar columna', SVG_PLUS), actBtn('drop', '', 'Sacar bloque', SVG_TRASH));
		w.append(table, bar);
		placeWidget(w, focus);
	};
	// Propósito: la app detecta la URL pegada y arma la tarjeta sola.
	const onPasteLink = (e: ClipboardEvent): void => {
		const text = e.clipboardData?.getData('text/plain').trim() ?? '';
		if (!URL_RE.test(text) || !getEditor()) return;
		e.preventDefault();
		insertLink(text, undefined, false);
		getEditor()?.focus();
	}
	// Propósito: la app detecta URLs en el texto (solas o entre palabras).
	const URL_ANY = /https?:\/\/\S+/i;
	// Propósito: saca la URL del texto dejando el resto intacto.
	const removeUrlText = (root: Node, url: string): void => {
		const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
		let node = walker.nextNode() as Text | null;
		while (node) {
			const i = node.data.indexOf(url);
			if (i >= 0) {
				node.data = (node.data.slice(0, i) + ' ' + node.data.slice(i + url.length)).replace(/ {2,}/g, ' ');
				break;
			}
			node = walker.nextNode() as Text | null;
		}
	}
	// Propósito: convierte la URL escrita o pegada entre texto en tarjeta.
	const scanBareUrls = (): void => {
		const host = getEditor();
	if (!host) return;
		for (const child of [...host.childNodes]) {
			if (!(child instanceof HTMLElement) || child.classList.contains('widget')) continue;
			const m = URL_ANY.exec(child.textContent ?? '');
			if (!m) continue;
			const url = m[0].replace(/[.,;:!?)]+$/, '');
			insertLink(url, undefined, false);
			removeUrlText(child, m[0]);
			if ((child.textContent ?? '').trim() === '') {
				const next = document.createElement('div');
				next.innerHTML = '<br>';
				child.replaceWith(next);
			}
		}
	}
	// Propósito: monta un bloque guardado (borrador o edición) en el editor.
	const mountWidget = (b: DocBlock): void => {
		const d = b.data as Record<string, unknown>;
		if (b.type === 'poll')
			insertPoll(
				{ question: String(d['question'] ?? ''), options: ((d['options'] as string[]) ?? []).map(String), multiple: d['multiple'] === true, correct: typeof d['correct'] === 'number' ? (d['correct'] as number) : undefined },
				b.id,
			false
			);
		else if (b.type === 'item')
			insertItem(
				{
					title: String(d['title'] ?? ''),
					description: String(d['description'] ?? ''),
					photo: String(d['photo'] ?? ''),
					...((d['file'] as { url?: string; name?: string } | undefined)?.url
						? { file: { url: String((d['file'] as { url: string }).url), name: String((d['file'] as { name?: string }).name ?? '') } }
						: {}),
					fields: (((d['fields'] as { key: string; value: string }[]) ?? []).map((f) => ({ key: String(f.key), value: String(f.value) })))
				},
				b.id,
				false
			);
		else if (b.type === 'link')
			insertLink(
				String(d['url'] ?? ''),
				b.id,
				false,
				{ title: String(d['title'] ?? ''), image: String(d['image'] ?? ''), site: String(d['site'] ?? ''), description: String(d['description'] ?? '') }
			);
		else if (b.type === 'image') insertPhoto(String(d['url'] ?? ''), b.id);
		else if (b.type === 'audio') insertAudio(String(d['url'] ?? ''), b.id);
		else if (b.type === 'table') insertTable(((d['rows'] as string[][]) ?? []).map((r) => r.map(String)), b.id, false);
	}
	// Propósito: lee un bloque vivo del DOM (null si está incompleto).
	const widgetToBlock = (w: HTMLElement): DocBlock | null => {
		const kind = w.dataset['block'];
		const bid = w.dataset['bid'] ?? blockId();
		if (kind === 'poll') {
			const question = cleanText(w.querySelector('[data-poll="q"]'));
			const options = [...w.querySelectorAll('[data-poll="opt"]')].map(cleanText).filter((o) => o !== '');
			if (!question || options.length < 2) return null;
			const multiple = w.dataset['multiple'] === '1';
			const quiz = w.dataset['quiz'] === '1';
			const correct = Number(w.dataset['correct'] ?? -1);
			return { id: bid, type: 'poll', data: { question, options, ...(multiple ? { multiple: true } : {}), ...(quiz && correct >= 0 && correct < options.length ? { correct } : {}) } };
		}
		if (kind === 'item') {
			const title = cleanText(w.querySelector('[data-item="title"]'));
			if (!title) return null;
			const description = cleanText(w.querySelector('[data-item="description"]'));
			const photo = (w.querySelector('[data-item="photo"]') as HTMLImageElement | null)?.currentSrc ?? '';
			const chip = w.querySelector('[data-item="filechip"]') as HTMLElement | null;
			const fileUrl = chip && !chip.hidden ? (chip.dataset['url'] ?? '') : '';
			const fields: { key: string; value: string }[] = [];
			for (const row of w.querySelectorAll('[data-item="pairs"] > .w-pair')) {
				const key = cleanText(row.querySelector('[data-pair="key"]'));
				const value = cleanText(row.querySelector('[data-pair="value"]'));
				if (key && value) fields.push({ key, value });
			}
			return {
				id: bid,
				type: 'item',
				data: {
					title,
					...(description ? { description } : {}),
					...(photo ? { photo } : {}),
					...(fileUrl ? { file: { url: fileUrl, name: chip?.textContent?.trim() || 'Archivo' } } : {}),
					...(fields.length > 0 ? { fields } : {})
				}
			};
		}
		if (kind === 'link') {
			const url = w.dataset['url'] ?? '';
			if (!url) return null;
			return { id: bid, type: 'link', data: { url, title: w.dataset['title'] ?? '', image: w.dataset['image'] ?? '', site: w.dataset['site'] ?? '', description: w.dataset['description'] ?? '' } };
		}
		if (kind === 'image') {
			const src = (w.querySelector(':scope > img') as HTMLImageElement | null)?.currentSrc ?? '';
			if (!src) return null;
			return { id: bid, type: 'image', data: { url: src } };
		}
		if (kind === 'audio') {
			const src = (w.querySelector(':scope > audio') as HTMLAudioElement | null)?.currentSrc ?? '';
			if (!src) return null;
			return { id: bid, type: 'audio', data: { url: src } };
		}
		if (kind === 'table') {
			const rows: string[][] = [];
			for (const tr of [...((w.querySelector(':scope > table') as HTMLTableElement | null)?.rows ?? [])]) {
				const cells = [...tr.cells].map(cleanText);
				if (cells.some((c) => c !== '')) rows.push(cells);
			}
			if (rows.length === 0) return null;
			return { id: bid, type: 'table', data: { rows } };
		}
		return null;
	}
	// Propósito: bloques vivos completos (borrador y previsualización los usan).
	const collectWidgetBlocks = (): DocBlock[] => {
		const host = getEditor();
	if (!host) return [];
		const out: DocBlock[] = [];
		for (const w of [...host.querySelectorAll(':scope > .widget')]) {
			const b = widgetToBlock(w as HTMLElement);
			if (b) out.push(b);
		}
		return out;
	}
	// Propósito: documento en el orden del editor (texto y bloques mezclados).
	const collectDoc = (): DocBlock[] => {
		const out: DocBlock[] = [];
		const host = getEditor();
	if (!host) return out;
		let run: Node[] = [];
		const flush = (): void => {
			if (run.length === 0) return;
			const tmp = document.createElement('div');
			for (const n of run) tmp.appendChild(n.cloneNode(true));
			for (const b of parseRichText(domToMarkdown(tmp), [])) out.push(b);
			run = [];
		};
		for (const child of [...host.childNodes]) {
			if (child instanceof HTMLElement && child.classList.contains('widget')) {
				flush();
			const b = widgetToBlock(child);
			if (b) out.push(b);
			} else run.push(child);
		}
		flush();
		return out;
	}
	// Propósito: pinta la tarjeta del enlace (full: miniatura+descripción; mini: título+sitio).
	const paintLinkPreview = (w: HTMLElement, prev: { title: string; image: string; site: string; description: string }): void => {
		w.dataset['fetched'] = '1';
		w.dataset['title'] = prev.title;
		w.dataset['image'] = prev.image;
		w.dataset['site'] = prev.site;
		w.dataset['description'] = prev.description;
		if (!prev.image && !prev.description) w.dataset['mode'] = 'mini';
		paintLinkMode(w);
	}
	// Propósito: redibuja la tarjeta según el modo guardado.
	const paintLinkMode = (w: HTMLElement): void => {
		const box = w.querySelector(':scope > .w-prev') as HTMLDivElement | null;
		const modeBtn = w.querySelector('[data-act="mode"]') as HTMLElement | null;
		if (!box) return;
		const url = w.dataset['url'] ?? '';
		const title = w.dataset['title'] ?? '';
		const image = w.dataset['image'] ?? '';
		const site = w.dataset['site'] ?? '';
		const description = w.dataset['description'] ?? '';
		const full = (w.dataset['mode'] ?? 'full') === 'full';
		box.classList.remove('w-loading');
		box.innerHTML = '';
		box.hidden = false;
		if (full && image) {
			const img = document.createElement('img');
			img.className = 'w-thumb';
		img.src = image;
		img.alt = '';
		box.appendChild(img);
		}
		const t = document.createElement('p');
		t.className = 'w-linktitle';
		t.textContent = title || site || url;
		box.appendChild(t);
		if (full && description) {
			const d = document.createElement('p');
		d.className = 'w-linkdesc';
			d.textContent = description;
			box.appendChild(d);
		}
		const s = document.createElement('p');
		s.className = 'w-sitename';
		s.textContent = site || url;
		box.appendChild(s);
		if (modeBtn) modeBtn.innerHTML = full ? SVG_MINI : SVG_FULL;
		touch();
	}
	// Propósito: busca sola la vista previa del enlace del bloque.
	const doLinkFetch = async (w: HTMLElement): Promise<void> => {
		const url = w.dataset['url'] ?? '';
		if (!url || !url.startsWith('http')) return;
		try {
			const prev = await http.get<{ title: string; image: string; site: string; description: string }>(`/enlace/vista?url=${encodeURIComponent(url)}`);
			paintLinkPreview(w, prev);
		} catch {
			paintLinkPreview(w, { title: '', image: '', site: '', description: '' });
		}
	}
	// Propósito: sube la media del ítem (foto o PDF) directo al bloque.
	const widgetFile = async (input: HTMLInputElement): Promise<void> => {
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		const w = input.closest('.widget') as HTMLElement | null;
		if (!w) return;
		const isPdf = input.dataset['wfile'] === '1';
		try {
			const done = await subirMedio(file);
			const img = w.querySelector('[data-item="photo"]') as HTMLImageElement | null;
			const chip = w.querySelector('[data-item="filechip"]') as HTMLElement | null;
			if (isPdf) {
				if (chip) {
					chip.dataset['url'] = done.url;
					chip.textContent = file.name || 'Archivo';
					chip.hidden = false;
				}
				if (img) {
					img.removeAttribute('src');
					img.hidden = true;
				}
			} else {
				if (img) {
					img.src = done.url;
					img.hidden = false;
				}
				if (chip) {
					delete chip.dataset['url'];
					chip.hidden = true;
				}
			}
			touch();
		} catch {
			toast.show('error', isPdf ? 'No se pudo subir el archivo' : 'No se pudo subir la foto');
		}
	}
	// Propósito: un solo oído para todos los botones del bloque.
	const onWidgetAction = (e: MouseEvent): void => {
		const btn = (e.target as HTMLElement | null)?.closest?.('[data-act]') as HTMLElement | null;
		if (!btn || !getEditor()?.contains(btn)) return;
		e.preventDefault();
		const w = btn.closest('.widget') as HTMLElement | null;
		if (!w) return;
		const act = btn.dataset['act'];
		if (act === 'add-pair') {
			const box = w.querySelector('[data-item="pairs"]');
			if (!box || box.querySelectorAll(':scope > .w-pair').length >= 4) return;
			box.appendChild(pairRow());
			touch();
			(box.querySelector(':scope > .w-pair:last-child .w-field') as HTMLElement | null)?.focus();
			return;
		}
		if (act === 'del-pair') {
			btn.closest('.w-pair')?.remove();
			touch();
			return;
		}
		if (act === 'drop') {
			w.remove();
			touch();
			getEditor()?.focus();
			return;
		}
		if (act === 'add-row') {
			const table = w.querySelector(':scope > table') as HTMLTableElement | null;
			if (!table) return;
			const cols = table.rows[0]?.cells.length ?? 2;
			table.appendChild(tableRowEl(Math.min(cols, 6)));
			touch();
			return;
		}
		if (act === 'add-col') {
			const table = w.querySelector(':scope > table') as HTMLTableElement | null;
			if (!table || (table.rows[0]?.cells.length ?? 0) >= 6) return;
			for (const tr of [...table.rows]) tr.appendChild(tableCell());
			touch();
			return;
		}
		if (act === 'add-opt') {
			const rows = w.querySelectorAll(':scope > .w-opt');
			if (rows.length >= 8) return;
			w.insertBefore(optionRow(), w.querySelector(':scope > .w-row'));
			touch();
			const last = w.querySelector(':scope > .w-opt:last-child .w-field') as HTMLElement | null;
			last?.focus();
			return;
		}
		if (act === 'del-opt') {
			const rows = [...w.querySelectorAll(':scope > .w-opt')];
			if (rows.length <= 2) return;
			btn.closest('.w-opt')?.remove();
			delete w.dataset['correct'];
			touch();
			return;
		}
		if (act === 'star') {
			const rows = [...w.querySelectorAll(':scope > .w-opt')];
			const idx = rows.indexOf(btn.closest('.w-opt') as Element);
			if (idx < 0) return;
			w.dataset['correct'] = String(idx);
			w.dataset['quiz'] = '1';
			paintToggles(w);
			paintStars(w);
			touch();
			return;
		}
		if (act === 'multi' || act === 'quiz') {
			const key = act === 'multi' ? 'multiple' : 'quiz';
			if (w.dataset[key] === '1') delete w.dataset[key];
			else w.dataset[key] = '1';
			paintToggles(w);
			if (act === 'quiz') paintStars(w);
			touch();
			return;
		}
		if (act === 'mode') {
			w.dataset['mode'] = (w.dataset['mode'] ?? 'full') === 'full' ? 'mini' : 'full';
			paintLinkMode(w);
			return;
		}
	}
	return { inWidget, widgetCount, photoCount, cleanText, fieldEl, svgEl, SVG_STAR, SVG_X, SVG_PLUS, SVG_TRASH, SVG_MULTI, SVG_QUIZ, SVG_PHOTO, SVG_FULL, SVG_MINI, SVG_FILE, SVG_AUDIO, URL_RE, actBtn, shellEl, toggleBtn, paintToggles, optionRow, paintStars, placeWidget, insertPoll, insertItem, pairRow, insertLink, insertPhoto, insertAudio, tableCell, tableRowEl, insertTable, onPasteLink, URL_ANY, removeUrlText, scanBareUrls, mountWidget, widgetToBlock, collectWidgetBlocks, collectDoc, paintLinkPreview, paintLinkMode, doLinkFetch, widgetFile, onWidgetAction };
};

// ── visibility.ts:  Niveles de visibilidad de postas para el composer (PRIV-03) ──
/** Nivel de visibilidad: deriva del backend (9 de PRIV-01). */
export type VisibilidadPosta = PostVisibilityLevel;

/** Los 7 niveles con etiqueta, icono y color para el selector. */
export const VISIBILIDADES: ReadonlyArray<{
	value: VisibilidadPosta;
	label: string;
	icon: 'Earth' | 'UserCheck' | 'HandHeart' | 'BadgeCheck' | 'Heart' | 'Users' | 'SlidersHorizontal';
	color: string;
	soft: string;
}> = [
	{ value: 'publica', label: 'Pública', icon: 'Earth', color: 'var(--color-ink-900)', soft: 'var(--color-ink-100)' },
	{ value: 'seguidores', label: 'Seguidores', icon: 'UserCheck', color: 'var(--color-info)', soft: 'var(--color-info-soft)' },
	{ value: 'amigos', label: 'Amigos', icon: 'HandHeart', color: 'var(--color-success)', soft: 'var(--color-success-soft)' },
	{ value: 'mejores', label: 'Mejores', icon: 'BadgeCheck', color: 'var(--color-warning)', soft: 'var(--color-warning-soft)' },
	{ value: 'pareja', label: 'Pareja', icon: 'Heart', color: 'var(--color-danger)', soft: 'var(--color-danger-soft)' },
	{ value: 'grupo', label: 'Grupo', icon: 'Users', color: 'var(--color-brand)', soft: 'var(--color-brand-soft)' },
	{ value: 'personalizada', label: 'Elegir', icon: 'SlidersHorizontal', color: 'var(--color-ink-600)', soft: 'var(--color-ink-100)' }
];

/** Propósito: dice si el nivel es válido (lo que el backend acepta en `visibilidad`). */
export const esVisibilidad = (v: unknown): v is VisibilidadPosta => {
	return (POST_VISIBILITY_LEVELS as readonly string[]).includes(v as string);
}

/**
 * Etiqueta para un nivel fuera del selector (postas viejas `cercanos`/`solo_yo`):
 * muestra el valor crudo en vez de mentir con otro.
 */
export const labelVisibility = (v: VisibilidadPosta): string => {
	return VISIBILIDADES.find((o) => o.value === v)?.label ?? v;
}

/**
 * Propósito: resuelve el default desde los ajustes de privacidad.
 * Solo `publica` y `seguidores` pueden ser default; el resto cae a `publica`.
 */
/** Símbolo exportado `defaultVisibilidad`. */
export const defaultVisibilidad = (settings: { visibilidad_default?: unknown } | null): VisibilidadPosta => {
	const v = settings?.visibilidad_default;
	if (v === 'publica' || v === 'seguidores') return v;
	return 'publica';
}

/**
 * Propósito: valida visibilidad+grupo+excluidos antes de publicar (el backend
 * responde 400 con field=visibilidad/ocultos si algo falta).
 */
export const validarVisibilidad = (
	visibility: VisibilidadPosta,
	groupSlug: string,
	excluidos: number
): string | null => {
	if (!esVisibilidad(visibility)) return 'Elegí quién puede verla';
	if (visibility === 'grupo' && !groupSlug.trim()) return 'Elegí un grupo';
	if (visibility === 'personalizada' && excluidos === 0) return 'Marcá a quién no se la mostrás';
	return null;
}

// ── reaction-props.ts: reaction-props.ts ──
/**
 * Props de reacciones compartidas por PostNote y PostNoteStats (G3: una sola
 * declaración; el cableado FeedCard/PostExpandido varía en guardias y se queda local).
 */

/** Quién reaccionó por emoji con fecha ISO (misma forma que el backend). */
export type Reactors = Record<string, { username: string; created_at: string }[]>;

/** Seis props de reacciones que PostNote pasa tal cual a PostNoteStats. */
export type ReactionProps = {
	reactionCounts?: Record<string, number>;
	reactionMine?: string[];
	reactionReactors?: Reactors | null;
	reactionPostId?: string | null;
	onToggleReaction?: (emoji: string) => void;
	onComentarios?: () => void;
};

// ── seenObserver.ts:  Observador de dwell real para el visto (POST-16, estilo WhatsApp). ──
/** Segundos visibles antes de contar el visto (dwell real, no mero render). */
export const SEEN_DWELL_MS = 3000;

// Propósito: el visto exige permanencia visible (dwell real): solo tras
// 3s en viewport con sesión se registra, una sola vez por montaje. Sin
// sesión no se registra nada (el anónimo +1 lo cuenta el GET del detalle).
// Si falla el POST, se ignora en silencio (el visto no rompe la lectura).
/**
 * Observa el elemento y registra el visto tras el dwell con sesión.
 * @param element Tarjeta o detalle a observar. @param postId Posta vista. @returns Limpieza del observer y el timer.
 */
export const watchSeen = (element: Element, postId: string): (() => void) => {
	let timer: ReturnType<typeof setTimeout> | null = null;
	let done = false;
	let intentos = 0;
	const fire = async (): Promise<void> => {
		if (done) return;
		const { session } = await import('$lib/stores.svelte');
		// La sesión hidrata async (/me): hasta `listo` no se sabe si hay
		// sesión; reintenta en vez de descartar. Tope ~55s.
		if (!session.isReady()) {
			intentos += 1;
			if (intentos <= 55) timer = setTimeout(() => void fire(), 1000);
			else done = true;
			return;
		}
		// Anónimo: nada que POSTear (el +1 lo cuenta el GET del detalle).
		if (!session.isAuthenticated()) {
			done = true;
			return;
		}
		done = true;
		void seenApi.mark(postId).catch(() => {});
	};
	const observer = new IntersectionObserver((entries) => {
		const visible = entries.some((e) => e.isIntersecting);
		if (visible && !timer && !done) {
			timer = setTimeout(() => {
				timer = null;
				void fire();
			}, SEEN_DWELL_MS);
		} else if (!visible && timer) {
			clearTimeout(timer);
			timer = null;
		}
	});
	observer.observe(element);
	return () => {
		if (timer) clearTimeout(timer);
		observer.disconnect();
	};
};

// ── receipt.ts:  Recibo de venta de la charla (DEAL-01) ──
/** Datos del trato extraídos del hilo (monto null = no hubo oferta con precio). */
export type DealReceipt = {
	buyer: string;
	amount: string | null;
	meetup: string | null;
};

type ThreadRow = Pick<PostMessage, 'cuerpo' | 'author_id' | 'author_username'>;

const OFFER_RX = /^Te ofrezco \$(.+?)\s*$/;

/** Último trato del hilo: última oferta con precio + encuentro fijado, si hay. */
export const receiptOf = (
	rows: ThreadRow[],
	sellerId: string,
	items: Parameters<typeof encuentroFijadoDe>[0]
): DealReceipt | null => {
	const others = rows.filter((m) => m.author_id !== sellerId && m.author_username);
	if (!others.length) return null;
	const offers = others.filter((m) => OFFER_RX.test(m.cuerpo.trim()));
	const last = offers[offers.length - 1];
	const buyer = last?.author_username ?? others[others.length - 1]?.author_username;
	if (!buyer) return null;
	const amount = last ? (last.cuerpo.trim().match(OFFER_RX)?.[1] ?? null) : null;
	const bodies = rows.map((m) => ({ cuerpo: m.cuerpo }));
	return { buyer, amount, meetup: encuentroFijadoDe(items, bodies) };
};

/** Texto de la constancia (lo publica el autor al marcar completada). */
export const receiptText = (title: string, receipt: DealReceipt): string => {
	const price = receipt.amount ? ` por $${receipt.amount}` : ' (monto no registrado en la charla)';
	const place = receipt.meetup ? `. Encuentro: ${receipt.meetup}` : '';
	return `Recibo · constancia automática: «${title}» se entregó a @${receipt.buyer}${price}${place}.`;
};

/**
 * Resuelve la posta y deja el recibo si es venta con trato; punto único de cierre.
 * @returns El mensaje recibo publicado, o null si no correspondía.
 */
export const resolveWithReceipt = async (post: Post): Promise<PostMessage | null> => {
	await postsApi.resolver(post.id);
	if (post.canal !== 'mercado') return null;
	const rows = await messageApi.list(post.id, 200, 0);
	const receipt = receiptOf(rows, post.author_id, post.items ?? []);
	if (!receipt) return null;
	const out = await messageApi.crear(post.id, receiptText(shortTitle(post.doc), receipt));
	return out.mensaje;
};


// ── routes:filtros.ts (plegado: lógica de ruta en su feature) ──
// TYPE: Functional
// ROLE: Lógica pura de filtros del feed UI-07 (URL + derivados).
// RESPONSIBILITY: Parsear y construir la query del feed (?canal&q&origen&...) y sus derivados.
// MAIN OPERATION: parseFeedQuery + buildFeedQuery + contarFiltros + toApiFilters.

/** Canales del muro (CANAL-01). `global` es el canal de Todo: no tiene tab propia. */
const VALID_CANALES = ['global', 'mercado', 'eventos', 'ayuda', 'alertas', 'sistema'] as const;
type Canal = (typeof VALID_CANALES)[number];

/** Operaciones del canal mercado. */
export const OPERACIONES = ['compra', 'venta', 'permuta', 'servicio', 'trabajo'] as const;

/** Contenidos filtrables (?con=): etiquetas que ve el usuario. */
export const CONTENT_OPTIONS: ReadonlyArray<{ id: string; label: string }> = [
	{ id: 'fotos', label: 'Fotos' },
	{ id: 'videos', label: 'Videos' },
	{ id: 'audio', label: 'Audio' },
	{ id: 'encuestas', label: 'Encuestas' }
];

const CONTENT_IDS = new Set(CONTENT_OPTIONS.map((c) => c.id));

/** Lee ?con=fotos,videos (+ legado foto=1) como lista válida. */
export const parseContentFilter = (params: URLSearchParams): string[] => {
	const out = (params.get('con') ?? '').split(',').map((t) => t.trim().toLowerCase()).filter((t) => CONTENT_IDS.has(t));
	if (['1', 'true', 'si', 'sí'].includes((params.get('foto') ?? '').toLowerCase()) && !out.includes('fotos')) out.push('fotos');
	return [...new Set(out)];
};

/** Query del feed UI-07. `canal` y `origen` viven en las tabs; el resto en el panel. */
export type FeedQuery = {
	canal: Canal | null;
	q: string;
	origen: 'todo' | 'siguiendo';
	author: string;
	group: string;
	since: string;
	until: string;
	con: string[];
	precioMin: string;
	precioMax: string;
	operacion: string;
	lugar: string;
};

/** Propósito: leer la URL (?canal=&q=&origen=&autor=&grupo=&desde=&hasta=&con=&foto=&precio_min=&precio_max=&operacion=&lugar=). */
export const parseFeedQuery = (params: URLSearchParams): FeedQuery => {
	const raw = params.get('canal')?.trim() ?? '';
	const canal: Canal | null = (VALID_CANALES as readonly string[]).includes(raw)
		? (raw as Canal)
		: null;
	const rawOp = params.get('operacion')?.trim().toLowerCase() ?? '';
	return {
		canal,
		q: params.get('q')?.trim() ?? '',
		origen: params.get('origen') === 'siguiendo' ? 'siguiendo' : 'todo',
		author: params.get('autor')?.trim() ?? '',
		group: params.get('grupo')?.trim() ?? '',
		since: params.get('desde')?.trim() ?? '',
		until: params.get('hasta')?.trim() ?? '',
		con: parseContentFilter(params),
		precioMin: params.get('precio_min')?.trim() ?? '',
		precioMax: params.get('precio_max')?.trim() ?? '',
		operacion: (OPERACIONES as readonly string[]).includes(rawOp) ? rawOp : '',
		lugar: params.get('lugar')?.trim() ?? ''
	};
};

/** Propósito: escribir la query preservando el resto de claves no tocadas. */
export const buildFeedQuery = (
	base: URLSearchParams,
	patch: Record<string, string | undefined>
): string => {
	const query = new URLSearchParams(base.toString());
	for (const [key, value] of Object.entries(patch)) {
		if (value) query.set(key, value);
		else query.delete(key);
	}
	// Legado: nunca escribir `cat`, `categoria`, `prop`, `zona`, `orden` ni
	// `vencen-pronto`: las publicaciones no caducan y el muro es Recientes.
	for (const legacy of ['cat', 'categoria', 'prop', 'zona', 'orden', 'vencen-pronto']) query.delete(legacy);
	const queryString = query.toString();
	return queryString ? `/feed?${queryString}` : '/feed';
};

/** Propósito: cuántos filtros del panel hay (las tabs no cuentan: tienen su propio activo). */
export const contarFiltros = (query: FeedQuery): number => {
	return (
		(query.q ? 1 : 0) +
		(query.author ? 1 : 0) +
		(query.group ? 1 : 0) +
		(query.since ? 1 : 0) +
		(query.until ? 1 : 0) +
		(query.con.length > 0 ? 1 : 0) +
		(query.precioMin ? 1 : 0) +
		(query.precioMax ? 1 : 0) +
		(query.operacion ? 1 : 0) +
		(query.lugar ? 1 : 0)
	);
};

/** Propósito: mapea la query de la URL a los filtros del cliente del feed. */
export const toApiFilters = (fq: FeedQuery): Record<string, string | boolean> => {
	const out: Record<string, string | boolean> = {};
	if (fq.canal) out['canal'] = fq.canal;
	if (fq.q) out['q'] = fq.q;
	if (fq.origen === 'siguiendo') out['origen'] = 'siguiendo';
	if (fq.author) out['autor'] = fq.author;
	if (fq.group) out['grupo'] = fq.group;
	if (fq.since) out['desde'] = fq.since;
	if (fq.until) out['hasta'] = fq.until;
	if (fq.con.length > 0) out['con'] = fq.con.join(',');
	if (fq.precioMin) out['precio_min'] = fq.precioMin;
	if (fq.precioMax) out['precio_max'] = fq.precioMax;
	if (fq.operacion) out['operacion'] = fq.operacion;
	if (fq.lugar) out['lugar'] = fq.lugar;
	return out;
};

/** Scroll preservado: vive en `$lib/utils` (lo usan feed y tarjetas). */


// ── routes:guardados.ts (plegado: lógica de ruta en su feature) ──
// TYPE: Functional
// ROLE: Lógica pura de /guardados (UI-22): quitadas con Deshacer.
// RESPONSIBILITY: Quitar, reponer y detectar no disponibles.
// MAIN OPERATION: quitarDeLista + reponerEnIndice + esGris.

/** Ventana de Deshacer tras quitar una guardada (CU-UI-22-01: 5 s). */
export const DESHACER_MS = 5000;

/** Saca una quitada de la lista y devuelve su índice (-1 si no estaba). Puro y testeable. */
export const quitarDeLista = (list: Post[], id: string): { resto: Post[]; indice: number } => {
	const indice = list.findIndex((x) => x.id === id);
	if (indice < 0) return { resto: [...list], indice: -1 };
	return { resto: list.filter((x) => x.id !== id), indice };
}

/** Repone una posta en su posición original (Deshacer). Puro y testeable. */
export const reponerEnIndice = (list: Post[], post: Post, indice: number): Post[] => {
	const copia = [...list];
	copia.splice(Math.min(Math.max(indice, 0), copia.length), 0, post);
	return copia;
}

/**
 * Tarjeta gris «Este posta ya no está» (CU-UI-22-01): la publicación borrada o
 * no visible no llega del GET /cuenta/guardados; la que llega marcada como
 * no disponible se pinta gris con Quitar en vez de posta.
 */
/** true si la guardada ya no está disponible (borrada o invisible). */
export const esGris = (p: Post): boolean => {
	return p.disponible === false;
}

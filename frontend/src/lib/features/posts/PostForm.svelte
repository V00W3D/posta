<script lang="ts">
	/**
	 * @component PostForm
	 * @description Composer único de postas (crear o editar) en una sola
	 *              pantalla: quién la ve, qué querés hacer, body con
	 *              formato y Publicar. Sin pasos, sin autores de grupo,
	 *              sin categorías visibles: toda alta es alerta_reporte.
	 *
	 * @prop {(posta: Posta) => void} onCreated - Callback al crear exitosamente.
	 * @prop {() => void} onCancel - Callback para cancelar y cerrar.
	 */

	import { createAction } from '$lib/core/async.svelte';
	import { postsApi, plantillasApi } from '$lib/features/posts/api';
	import { worldApi } from '$lib/features/world';
	import { session } from '$lib/stores/session.svelte';
	import { nuevaKey } from '$lib/features/posts/idempotencia';
	import {
		DEFAULT_RULE,
		CURRENCIES,
		esVenta,
		parseRichText,
		docToRichText,
		blockId,
		toPostInput,
		validarVenta,
		validarPlantilla,
		type TemplateItem,
		type Post,
		type PostFormState,
		type ResolutionRule
	} from '$lib/domain/post';
	import {
		VISIBILIDADES,
		defaultVisibilidad,
		esVisibilidad,
		validarVisibilidad,
		type VisibilidadPosta
	} from '$lib/features/posts/visibility';
	import { http, esApiError } from '$lib/core/http';
	import { toast } from '$lib/stores/toast.svelte';
	import { validateDoc } from '$lib/utils/validation';
	import { imageUrls } from '$lib/domain/doc';
	import { FONT_LIST, fontIdOf, fontIdOfClass, fontProbeOf, fontClassOf } from '$lib/domain/fonts';
	import { subirMedio, MAX_FOTOS } from '$lib/features/media';
	import { caida } from '$lib/voz/messages';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import Select from '$lib/design-system/primitives/Select.svelte';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import { onMount } from 'svelte';
	import { guardarBorrador, leerBorrador, limpiarBorrador, type BorradorPosta } from '$lib/features/posts/borrador';
	import type { DocBlock } from '$lib/domain/doc';

	type Props = {
		/** Callback al crear la posta exitosamente. */
		onCreated: (post: Post) => void;
		/** Callback para cancelar y cerrar el formulario. */
		onCancel: () => void;
		/** 'crear' publica, 'editar' hace PATCH (requiere `initial.id`). */
		mode?: 'crear' | 'editar';
		/** Posta a editar (solo en mode editar; precarga el formulario). */
		initial?: Post | null;
		/** Callback al guardar cambios en mode editar. */
		onEdited?: (post: Post) => void;
		/** Vista previa viva (compat: se emite ante cada cambio). */
		onChange?: (vista: Post) => void;
		/** Aviso de validación fallida. */
		onInvalid?: (mensaje: string) => void;
		/** Clave de borrador local (solo alta); sin clave no se persiste nada. */
		borradorKey?: string | null;
		/** Avisa si hay cambios sin guardar (para confirmar al salir). */
		onModified?: (sucio: boolean) => void;
		/** Último guardado del borrador (para "Borrador guardado hace…"). */
		onSaved?: (en: number) => void;
		/** Grupo destinatario inicial (al publicar desde un grupo). */
		grupoInicial?: string | null;
	};

	let { onCreated, onCancel, mode = 'crear', initial = null, onEdited, onChange, onInvalid, borradorKey = null, onModified, onSaved, grupoInicial = null }: Props = $props();

	let visibilidad: VisibilidadPosta = $state('publica');
	let body = $state('');
	let excluidos: string[] = $state([]);
	let groupSlug = $state('');
	let precio = $state('');
	let currency = $state('');
	let showPrice = $state(false);
	let flexPrecio = $state(false);
	let regla: ResolutionRule = $state(DEFAULT_RULE);
	let subiendo = $state(0);
	let errorMsg: string | null = $state(null);
	type Friend = Awaited<ReturnType<typeof worldApi.seguidosDe>>[number];
	let friends: Friend[] = $state([]);
	/** Bloques vivos (encuesta, ítem, enlace) que se agregan al doc al publicar. */
	let widgetRev = $state(0);
	let pendingWidgets: DocBlock[] = $state([]);
	let loadingFriends = $state(false);
	let groups: { slug: string; nombre: string; foto: string | null }[] = $state([]);
	let loadingGroups = $state(false);

	// Sin modos: toda posta nueva es un aviso; al editar se respeta su categoría.
	const categorySlug = (): string => (mode === 'editar' && initial ? initial.categoria : 'alerta_reporte');
	const esVentaAhora = (): boolean => esVenta(categorySlug());

	// Propósito: cuántas fotos-bloque hay en el editor (tope de subida).
	const photoCount = (): number => {
		void widgetRev;
		return editor?.querySelectorAll(':scope > .widget[data-block="image"]').length ?? 0;
	}

	// Propósito: foto directo del dispositivo (sin pasar por URL).
	const agregarFotos = async (archivos: File[]) => {
		for (const archivo of archivos.slice(0, Math.max(0, MAX_FOTOS - photoCount()))) {
			if (!/^image\/(jpeg|png|webp)$/.test(archivo.type)) {
				falla('Elegí imágenes JPEG, PNG o WebP');
				continue;
			}
			if (archivo.size > 5 * 1024 * 1024) {
				falla('Una imagen supera los 5 MB');
				continue;
			}
			subiendo += 1;
			const m = await subirMedio(archivo).catch((err) => {
				toast.show('error', esApiError(err) ? err.message : caida('subir'));
				return null;
			});
			subiendo -= 1;
			if (!m) continue;
			insertPhoto(m.url);
		}
	}

	// Propósito: audio directo del dispositivo (mp3, ogg o wav, tope 5 MB).
	const agregarAudios = async (archivos: File[]) => {
		for (const archivo of archivos) {
			if (!/^audio\/(mpeg|ogg|wav|x-wav)$/.test(archivo.type)) {
				falla('Elegí audios MP3, OGG o WAV');
				continue;
			}
			if (archivo.size > 5 * 1024 * 1024) {
				falla('Un audio supera los 5 MB');
				continue;
			}
			subiendo += 1;
			const m = await subirMedio(archivo).catch((err) => {
				toast.show('error', esApiError(err) ? err.message : caida('subir'));
				return null;
			});
			subiendo -= 1;
			if (!m) continue;
			insertAudio(m.url);
		}
	}

	// Propósito: el editor visual (contenteditable) es la fuente de verdad.
	// El DOM se lee a marcas solo al publicar/guardar: jamás se re-renderiza
	// ante cada tecla, así el cursor nunca salta.
	let editor: HTMLDivElement | null = $state(null);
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
	const domToMarkdown = (root: HTMLElement): string => {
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
	const markdownToHtml = (md: string): string => {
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
	// Propósito: pinta el HTML inicial (borrador/edición) sin tocarlo después.
	const paintEditor = () => {
		if (editor) editor.innerHTML = body.trim() === '' ? '' : markdownToHtml(body);
	}
	// Propósito: el DOM manda; las marcas se derivan en silencio.
	const syncFromDom = () => {
		if (editor) body = domToMarkdown(editor);
	}
	// Propósito: true si el cursor está adentro de un bloque vivo.
	const inWidget = (): boolean => {
		const node = document.getSelection()?.anchorNode;
		if (!node || !editor) return false;
		const host = node instanceof HTMLElement ? node : node.parentElement;
		return !!host?.closest?.('.widget');
	}
	// Propósito: cantidad de bloques vivos en el nivel superior del editor.
	const widgetCount = (): number => editor?.querySelectorAll(':scope > .widget').length ?? 0;
	// Propósito: texto limpio de un campo editable (sin nbsp de fin).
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
	// Propósito: deja el bloque en el editor (en el cursor o al final) y entra al primer campo.
	const placeWidget = (w: HTMLDivElement, focus: boolean): void => {
		if (!editor) return;
		const sel = document.getSelection();
		let top: Node | null = sel && sel.rangeCount > 0 ? sel.anchorNode : null;
		while (top && top.parentNode !== editor) top = top.parentNode;
		if (top && top.parentNode === editor && editor.contains(top)) top.parentNode.insertBefore(w, top.nextSibling);
		else editor.appendChild(w);
		widgetRev += 1;
		if (!focus) return;
		const first = w.querySelector('.w-field') as HTMLElement | null;
		first?.focus();
		if (first) placeCaretEnd(first);
		w.scrollIntoView({ block: 'nearest' });
	}
	// Propósito: inserta o monta una encuesta (datos para borrador/edición).
	const insertPoll = (data?: { question: string; options: string[]; multiple?: boolean; correct?: number }, bid?: string, focus = true): void => {
		if (!editor) return;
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
		if (!editor) return;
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
		if (!editor) return;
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
		if (!editor || !url) return;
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
		if (!editor || !url) return;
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
		if (!editor) return;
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
		if (!URL_RE.test(text) || !editor) return;
		e.preventDefault();
		insertLink(text, undefined, false);
		editor.focus();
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
		if (!editor) return;
		for (const child of [...editor.childNodes]) {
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
		if (!editor) return [];
		const out: DocBlock[] = [];
		for (const w of [...editor.querySelectorAll(':scope > .widget')]) {
			const b = widgetToBlock(w as HTMLElement);
			if (b) out.push(b);
		}
		return out;
	}
	// Propósito: documento en el orden del editor (texto y bloques mezclados).
	const collectDoc = (): DocBlock[] => {
		const out: DocBlock[] = [];
		if (!editor) return out;
		let run: Node[] = [];
		const flush = (): void => {
			if (run.length === 0) return;
			const tmp = document.createElement('div');
			for (const n of run) tmp.appendChild(n.cloneNode(true));
			for (const b of parseRichText(domToMarkdown(tmp), [])) out.push(b);
			run = [];
		};
		for (const child of [...editor.childNodes]) {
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
		widgetRev += 1;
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
			widgetRev += 1;
		} catch {
			toast.show('error', isPdf ? 'No se pudo subir el archivo' : 'No se pudo subir la foto');
		}
	}
	// Propósito: un solo oído para todos los botones del bloque.
	const onWidgetAction = (e: MouseEvent): void => {
		const btn = (e.target as HTMLElement | null)?.closest?.('[data-act]') as HTMLElement | null;
		if (!btn || !editor?.contains(btn)) return;
		e.preventDefault();
		const w = btn.closest('.widget') as HTMLElement | null;
		if (!w) return;
		const act = btn.dataset['act'];
		if (act === 'add-pair') {
			const box = w.querySelector('[data-item="pairs"]');
			if (!box || box.querySelectorAll(':scope > .w-pair').length >= 4) return;
			box.appendChild(pairRow());
			widgetRev += 1;
			(box.querySelector(':scope > .w-pair:last-child .w-field') as HTMLElement | null)?.focus();
			return;
		}
		if (act === 'del-pair') {
			btn.closest('.w-pair')?.remove();
			widgetRev += 1;
			return;
		}
		if (act === 'drop') {
			w.remove();
			widgetRev += 1;
			editor.focus();
			return;
		}
		if (act === 'add-row') {
			const table = w.querySelector(':scope > table') as HTMLTableElement | null;
			if (!table) return;
			const cols = table.rows[0]?.cells.length ?? 2;
			table.appendChild(tableRowEl(Math.min(cols, 6)));
			widgetRev += 1;
			return;
		}
		if (act === 'add-col') {
			const table = w.querySelector(':scope > table') as HTMLTableElement | null;
			if (!table || (table.rows[0]?.cells.length ?? 0) >= 6) return;
			for (const tr of [...table.rows]) tr.appendChild(tableCell());
			widgetRev += 1;
			return;
		}
		if (act === 'add-opt') {
			const rows = w.querySelectorAll(':scope > .w-opt');
			if (rows.length >= 8) return;
			w.insertBefore(optionRow(), w.querySelector(':scope > .w-row'));
			widgetRev += 1;
			const last = w.querySelector(':scope > .w-opt:last-child .w-field') as HTMLElement | null;
			last?.focus();
			return;
		}
		if (act === 'del-opt') {
			const rows = [...w.querySelectorAll(':scope > .w-opt')];
			if (rows.length <= 2) return;
			btn.closest('.w-opt')?.remove();
			delete w.dataset['correct'];
			widgetRev += 1;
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
			widgetRev += 1;
			return;
		}
		if (act === 'multi' || act === 'quiz') {
			const key = act === 'multi' ? 'multiple' : 'quiz';
			if (w.dataset[key] === '1') delete w.dataset[key];
			else w.dataset[key] = '1';
			paintToggles(w);
			if (act === 'quiz') paintStars(w);
			widgetRev += 1;
			return;
		}
		if (act === 'mode') {
			w.dataset['mode'] = (w.dataset['mode'] ?? 'full') === 'full' ? 'mini' : 'full';
			paintLinkMode(w);
			return;
		}
	}
	// Propósito: aplica el comando al seleccionado y re-deriva las marcas.
	const rich = (cmd: string, value?: string) => {
		if ((cmd === 'insertUnorderedList' || cmd === 'insertOrderedList' || cmd === 'formatBlock') && inWidget()) return;
		editor?.focus();
		try {
			document.execCommand('styleWithCSS', false);
			document.execCommand(cmd, false, value);
		} catch {
			// Comando no soportado: el texto plano igual se guarda.
		}
		syncFromDom();
		refreshFmt();
	}
	// Propósito: aplica la familia al tramo seleccionado (tramo con fuente).
	const applyFont = (id: string): void => {
		if (!editor || inWidget()) return;
		editor.focus();
		try {
			document.execCommand('styleWithCSS', false);
			const fam = fontProbeOf(id);
			document.execCommand('fontName', false, id === 'base' ? 'inherit' : fam);
		} catch {
			// Sin fuente: el texto plano igual se guarda.
		}
		syncFromDom();
		refreshFmt();
	};
	// Qué formato está activo bajo el cursor (para pintar los botones).
	type FmtState = { bold: boolean; italic: boolean; h1: boolean; h2: boolean; ul: boolean; ol: boolean };
	let fmt: FmtState = $state({ bold: false, italic: false, h1: false, h2: false, ul: false, ol: false });
	// Propósito: lee el formato real del cursor y lo refleja en la barra.
	const refreshFmt = () => {
		if (!editor || document.activeElement !== editor) {
			fmt = { bold: false, italic: false, h1: false, h2: false, ul: false, ol: false };
			return;
		}
		let block = '';
		try {
			block = document.queryCommandValue('formatBlock').toLowerCase();
		} catch {
			block = '';
		}
		const on = (cmd: string): boolean => {
			try {
				return document.queryCommandState(cmd);
			} catch {
				return false;
			}
		};
		fmt = { bold: on('bold'), italic: on('italic'), h1: block === 'h1', h2: block === 'h2', ul: on('insertUnorderedList'), ol: on('insertOrderedList') };
	}
	// Propósito: `**x**`, `*x*`, `# `, `- `, `1. ` se vuelven formato al escribirlos.
	const autoMd = () => {
		const sel = document.getSelection();
		if (!sel || sel.rangeCount === 0 || !editor) return;
		const node = sel.anchorNode;
		if (!node || node.nodeType !== 3 || !editor.contains(node)) return;
		const text = node.textContent ?? '';
		const at = sel.anchorOffset;
		const before = text.slice(0, at);
		// Línea nueva con marcador (`# `, `- `, `1. `): convierte el bloque.
		const lineStart = beforeStartOfLine(text, at);
		const head = text.slice(lineStart, at);
		const headMap: Array<[RegExp, string]> = [
			[/^#\s$/, 'h1'],
			[/^##\s$/, 'h2'],
			[/^[-*]\s$/, 'insertUnorderedList'],
			[/^1\.\s$/, 'insertOrderedList']
		];
		const inBox = !!node.parentElement?.closest?.('.widget');
		if (!inBox) for (const [re, cmd] of headMap) {
			if (!re.test(head)) continue;
			const range = sel.getRangeAt(0);
			range.setStart(node, lineStart);
			range.setEnd(node, at);
			range.deleteContents();
			manualBlock(cmd);
			syncFromDom();
			refreshFmt();
			return;
		}
		// Par cerrado (`*x*` negrita, `_x_` cursiva): lo envuelve y saca los marcadores.
		const inlineMap: Array<[RegExp, string]> = [
			[/\*([^*\n]+)\*$/, 'bold'],
			[/_([^_\n]+)_$/, 'italic']
		];
		for (const [re, cmd] of inlineMap) {
			const m = re.exec(before);
			if (!m || m[1].trim() === '') continue;
			const range = sel.getRangeAt(0);
			range.setStart(node, at - m[0].length);
			range.setEnd(node, at);
			const el = document.createElement(cmd === 'bold' ? 'b' : 'i');
			el.textContent = m[1];
			range.deleteContents();
			range.insertNode(el);
			range.setStartAfter(el);
			range.collapse(true);
			sel.removeAllRanges();
			sel.addRange(range);
			try {
				// Apaga el estilo heredado: lo que sigue se escribe normal.
				document.execCommand(cmd, false);
			} catch {
				// Sin estilo que apagar: sigue igual.
			}
			syncFromDom();
			refreshFmt();
			return;
		}
	}
	// Propósito: convierte la línea actual en bloque (atajo `# `, `- `, `1. `).
	// Manual porque el comando nativo falla con el cursor colapsado en línea vacía.
	const manualBlock = (cmd: string) => {
		const sel = document.getSelection();
		if (!sel || sel.rangeCount === 0 || !editor) return;
		let n = sel.anchorNode as Node | null;
		if (n && n.nodeType === 3) n = n.parentNode;
		while (n && n !== editor && n instanceof HTMLElement && !/^(H1|H2|P|DIV|LI|BLOCKQUOTE)$/.test(n.tagName)) n = n.parentNode;
		if (!n) return;
		if (n === editor) {
			wrapLineAtCaret(cmd);
			editor.focus();
			return;
		}
		const block = n as HTMLElement;
		if (cmd === 'h1' || cmd === 'h2') {
			const h = document.createElement(cmd);
			while (block.firstChild) h.append(block.firstChild);
			block.replaceWith(h);
			placeCaretEnd(h);
		} else {
			const list = document.createElement(cmd === 'insertUnorderedList' ? 'ul' : 'ol');
			const li = document.createElement('li');
			while (block.firstChild) li.append(block.firstChild);
			list.append(li);
			block.replaceWith(list);
			placeCaretEnd(li);
		}
		editor.focus();
	}
	// Propósito: el cursor está suelto en el editor: arma el bloque en el caret
	// y muda la línea actual adentro (para el atajo recién tipeado).
	const wrapLineAtCaret = (cmd: string) => {
		const sel = document.getSelection();
		if (!sel || sel.rangeCount === 0 || !editor) return;
		const anchor = sel.anchorNode;
		if (!anchor || anchor.parentNode !== editor) return;
		const inner = cmd === 'insertUnorderedList' || cmd === 'insertOrderedList' ? document.createElement('li') : null;
		const box = document.createElement(cmd === 'h1' || cmd === 'h2' ? cmd : cmd === 'insertUnorderedList' ? 'ul' : 'ol');
		const target = inner ?? box;
		if (inner) box.append(inner);
		sel.getRangeAt(0).insertNode(box);
		let move: Node | null = anchor;
		while (move && !(move instanceof HTMLElement && /^(H1|H2|P|DIV|UL|OL|BLOCKQUOTE|BR)$/.test(move.tagName))) {
			const next: Node | null = move.nextSibling;
			if (move.nodeType === 3 && (move.textContent ?? '') === '') move.parentNode?.removeChild(move);
			else target.append(move);
			move = next;
		}
		if (target instanceof HTMLElement && target.innerHTML === '') target.append(document.createElement('br'));
		placeCaretEnd(target);
	}
	// Propósito: deja el cursor al final del nodo dado (offset de elemento,
	// que el navegador respeta aun con el bloque vacío recién creado).
	const placeCaretEnd = (el: Node) => {
		const sel = document.getSelection();
		if (!sel || !editor) return;
		const range = document.createRange();
		if (el instanceof HTMLElement && el.childNodes.length === 0) {
			range.setStart(el, 0);
			range.collapse(true);
		} else {
			range.selectNodeContents(el);
			range.collapse(false);
		}
		sel.removeAllRanges();
		sel.addRange(range);
	}
	// Propósito: dónde empieza la línea actual dentro del nodo de texto.
	const beforeStartOfLine = (text: string, at: number): number => {
		const cut = text.lastIndexOf('\n', at - 1);
		return cut < 0 ? 0 : cut + 1;
	}
	// Propósito: H1/H2 alternan con párrafo (el comando nativo no alterna).
	const toggleBlock = (tag: 'h1' | 'h2') => {
		if (inWidget()) return;
		try {
			const cur = document.queryCommandValue('formatBlock').toLowerCase();
			rich('formatBlock', cur === tag ? 'p' : tag);
		} catch {
			rich('formatBlock', tag);
		}
	}

	// Propósito: al pedir Amigos por primera vez trae los seguidos para excluir.
	const ensureFriends = () => {
		if (friends.length > 0 || loadingFriends) return;
		const yo = session.getUsername();
		if (!yo) return;
		loadingFriends = true;
		worldApi
			.seguidosDe(yo, 50, 0)
			.then((r) => {
				friends = r;
			})
			.catch(() => {})
			.finally(() => {
				loadingFriends = false;
			});
	}

	// Propósito: al pedir Grupal por primera vez trae mis groups destino.
	const ensureGroups = () => {
		if (groups.length > 0 || loadingGroups) return;
		loadingGroups = true;
		worldApi
			.misGrupos()
			.then((r) => {
				groups = r;
			})
			.catch(() => {})
			.finally(() => {
				loadingGroups = false;
			});
	}

	const elegirVisibilidad = (v: VisibilidadPosta) => {
		visibilidad = v;
		if (v === 'personalizada') ensureFriends();
		if (v === 'grupo') ensureGroups();
	}

	const alternarExcluido = (username: string) => {
		if (excluidos.includes(username)) excluidos = excluidos.filter((u) => u !== username);
		else if (excluidos.length < 50) excluidos = [...excluidos, username];
	}

	const visibilidadActual = (): { label: string; icon: string } =>
		VISIBILIDADES.find((o) => o.value === visibilidad) ?? VISIBILIDADES[0];

	// Propósito: el botón "Guardar borrador" externo fuerza el guardado.
	const guardarYa = () => {
		if (mode !== 'crear' || !borradorKey) return;
		const snap = guardarBorrador(borradorKey, {
			categoria: categorySlug(),
			body,
			fotos: imageUrls(collectWidgetBlocks()),
			visibilidad,
			groupSlug,
			ocultos: excluidos,
				extra: collectWidgetBlocks() as BorradorPosta['extra']
		});
		onSaved?.(snap.guardadoEn);
	}

	onMount(() => {
		if (mode === 'editar' && initial) precargar(initial);
		else if (grupoInicial) {
			visibilidad = 'grupo';
			groupSlug = grupoInicial;
			ensureGroups();
		} else if (mode === 'crear' && borradorKey) {
			const b = leerBorrador(borradorKey);
			if (b && (b.body.trim() || b.fotos.length > 0 || (b.extra ?? []).length > 0)) {
				body = b.body;
				pendingWidgets = [
					...b.fotos.map((u) => ({ id: blockId(), type: 'image', data: { url: u } }) as DocBlock),
					...((b.extra ?? []) as DocBlock[])
				];
				if (esVisibilidad(b.visibilidad)) visibilidad = b.visibilidad;
				groupSlug = b.groupSlug;
				excluidos = [...b.ocultos];
			}
		}
		paintEditor();
		for (const w of pendingWidgets) mountWidget(w);
		pendingWidgets = [];
		// Fluidez: cursor ya adentro al abrir (solo con mouse; en táctil abriría el teclado solo).
		if (window.matchMedia?.('(pointer:fine)').matches && editor) {
			editor.focus();
			if (body.trim() !== '') placeCaretEnd(editor);
		}
		window.addEventListener('posta-guardar-borrador', guardarYa);
		if (mode === 'crear' && !grupoInicial) {
			http
				.get<{ visibilidad_default?: unknown }>('/me/ajustes')
				.then((a) => {
					if (visibilidad === 'publica') visibilidad = defaultVisibilidad(a);
				})
				.catch(() => {});
		}
		void cargarPlantilla(categorySlug());
		return () => window.removeEventListener('posta-guardar-borrador', guardarYa);
	});

	// Propósito: precarga el composer con la posta a editar.
	const precargar = (p: Post) => {
		const living = (p.doc ?? []).filter((b) => b.type === 'poll' || b.type === 'item' || b.type === 'link' || b.type === 'image' || b.type === 'table');
		body = docToRichText((p.doc ?? []).filter((b) => b.type !== 'poll' && b.type !== 'item' && b.type !== 'link' && b.type !== 'image' && b.type !== 'table'));
		pendingWidgets = [...living];
		const v = (p.visibilidad as VisibilidadPosta) ?? 'publica';
		visibilidad = esVisibilidad(v) ? v : 'publica';
		groupSlug = p.grupo_slug ?? '';
		excluidos = [...(p.ocultos ?? [])];
		regla = p.regla_resolucion;
		flexPrecio = p.flex_price ?? false;
		precio = '';
		currency = '';
		for (const it of p.items ?? []) {
			const d = it.data as Record<string, unknown>;
			if (d['key'] === 'precio' && typeof d['value'] === 'string') precio = d['value'];
			if (d['key'] === 'currency' && typeof d['value'] === 'string') currency = d['value'];
		}
		if (esVentaAhora() && (precio || currency)) showPrice = true;
		void cargarPlantilla(p.categoria);
	}

	// Propósito: autosave silencioso + vista viva para compatibilidad.
	let primerCambio = $state(true);
	$effect(() => {
		void widgetRev;
		const sucio = body.trim() !== '' || groupSlug.trim() !== '' || widgetCount() > 0;
		onModified?.(sucio);
		if (!onChange && !borradorKey) return;
		const doc = collectDoc();
		const view: Post = {
			id: initial?.id ?? 'preview',
			author_id: initial?.author_id ?? '',
			author_username: initial?.author_username ?? 'vos',
			categoria: categorySlug(),
			doc,
			tag: null,
			regla_resolucion: regla,
			resolved: false,
			created_at: initial?.created_at ?? new Date().toISOString(),
			updated_at: initial?.updated_at ?? new Date().toISOString(),
			editada: false,
			expires_at: null,
			items: [],
			estilo: { borde: 'recto', intensidad: 1, textura: 'papel', fuente: 'texto', tinta: 'auto' },
			visibilidad,
			precio: precio.trim() || null
		};
		if (primerCambio) {
			primerCambio = false;
		} else if (borradorKey && mode === 'crear' && sucio) {
			const snap = guardarBorrador(borradorKey, {
				categoria: categorySlug(),
				body,
				fotos: imageUrls(collectWidgetBlocks()),
				visibilidad,
				groupSlug,
				ocultos: excluidos,
				extra: collectWidgetBlocks() as BorradorPosta['extra']
			});
			onSaved?.(snap.guardadoEn);
		}
		onChange?.(view);
	});

	// Propósito: trae la plantilla de la categoría (solo la venta la exige).
	const templates: Record<string, TemplateItem[]> = {};
	const cargarPlantilla = async (slug: string): Promise<void> => {
		const hit = templates[slug];
		if (hit) {
			esquema = hit;
			return;
		}
		esquema = [];
		try {
			const pl = await plantillasApi.byCategory(slug);
			if (categorySlug() !== slug) return;
			templates[slug] = pl.esquema ?? [];
			esquema = templates[slug] ?? [];
		} catch {
			if (categorySlug() === slug) esquema = [];
		}
	}
	let esquema: TemplateItem[] = $state([]);

	const publishAction = createAction(
		async (state: PostFormState, key: string) => {
			if (mode === 'editar' && initial) return postsApi.editar(initial.id, toPostInput(state, esquema) as unknown as Record<string, unknown>);
			return postsApi.crear(toPostInput(state, esquema), key);
		},
		{
			fallback: 'Error inesperado al publicar',
			onDone: (post) => {
				keyIntento = null;
				errorMsg = null;
				if (mode === 'editar') {
					toast.show('success', '¡Cambios guardados!');
					onEdited?.(post);
				} else {
					toast.show('success', '¡Posta publicada!');
					if (borradorKey) limpiarBorrador(borradorKey);
					onCreated(post);
				}
			}
		}
	);
	let keyIntento: string | null = $state(null);

	const falla = (mensaje: string) => {
		errorMsg = mensaje;
		toast.show('error', mensaje);
		onInvalid?.(mensaje);
	}

	const listo = (): boolean => {
		void widgetRev;
		return body.trim() !== '' || widgetCount() > 0;
	};

	const publish = (event: SubmitEvent) => {
		event.preventDefault();
		errorMsg = null;
		if (widgetCount() > collectWidgetBlocks().length) {
			falla('Terminá o sacá el bloque incompleto');
			return;
		}
		const doc = collectDoc();
		const invalido = validateDoc(doc);
		if (invalido) {
			falla('Contá algo o agregá una foto');
			return;
		}
		const status: PostFormState = {
			categoria: categorySlug(),
			doc,
			etiqueta: '',
			regla,
			grupo_slug: visibilidad === 'grupo' ? groupSlug.trim() : '',
			ocultos: visibilidad === 'personalizada' ? excluidos : [],
			visibilidad,
			flexPrecio,
			extras: {
				precio: precio.trim(),
				currency: currency.trim(),
				foto: imageUrls(collectDoc())[0] ?? ''
			},
			estilo: { borde: 'recto', intensidad: 1, textura: 'papel', fuente: 'texto', tinta: 'auto' }
		};
		const faltaPlantilla = validarPlantilla(status, esquema);
		if (faltaPlantilla) {
			falla(faltaPlantilla);
			return;
		}
		const faltaVenta = validarVenta(status);
		if (faltaVenta) {
			falla(faltaVenta);
			return;
		}
		const faltaVisibilidad = validarVisibilidad(visibilidad, groupSlug, excluidos.length);
		if (faltaVisibilidad) {
			falla(faltaVisibilidad);
			return;
		}
		publishAction.run(status, (keyIntento ??= nuevaKey()));
	}
</script>

<form id="posta-form" onsubmit={publish} class="space-y-5">
	<!-- 1 · Quién la ve: grilla de 7 niveles con icono y color -->
	<fieldset>
		<legend class="type-kicker mb-2">Quién la ve</legend>
		<div class="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Quién la ve">
			{#each VISIBILIDADES as o (o.value)}
				<button
					type="button"
					role="radio"
					aria-checked={visibilidad === o.value}
					title={o.label}
					onclick={() => elegirVisibilidad(o.value)}
					class="flex flex-col items-center gap-1 border px-1 py-2 transition-all active:scale-95 {visibilidad === o.value ? 'border-ink-900 bg-paper-raised' : 'border-ink-200 bg-paper'}"
				>
					<span
						class="flex h-10 w-10 items-center justify-center"
						style="background: {visibilidad === o.value ? o.color : o.soft}; color: {visibilidad === o.value ? 'var(--color-paper)' : o.color};"
					>
						<Icon name={o.icon} tamano={20} decorativo />
					</span>
					<span class="text-caption {visibilidad === o.value ? 'font-bold text-ink-900' : 'text-ink-600'}">{o.label}</span>
				</button>
			{/each}
		</div>
		{#if visibilidad === 'grupo'}
			<div class="mt-2 border border-ink-300" role="radiogroup" aria-label="A qué grupo">
				{#if loadingGroups}
					<p class="px-3 py-2 text-body text-ink-600">Buscando tus groups…</p>
				{:else if groups.length === 0}
					<p class="px-3 py-2 text-body text-ink-600">No estás en ningún grupo todavía.</p>
				{:else}
					<ul class="divide-y divide-ink-200">
						{#each groups as g (g.slug)}
							<li>
								<button
									type="button"
									role="radio"
									aria-checked={groupSlug === g.slug}
									onclick={() => (groupSlug = g.slug)}
									class="flex w-full items-center gap-3 px-3 py-2 text-left {groupSlug === g.slug ? 'bg-ink-100' : ''}"
								>
									{#if g.foto}
										<img src={g.foto} alt="" class="h-10 w-10 object-cover" />
									{:else}
										<span class="flex h-10 w-10 items-center justify-center bg-ink-200">
											<Icon name="Users" tamano={20} decorativo />
										</span>
									{/if}
									<span class="text-body font-semibold text-ink-900">{g.nombre}</span>
									{#if groupSlug === g.slug}
										<span class="ml-auto"><Icon name="Check" tamano={20} decorativo /></span>
									{/if}
								</button>
							</li>
						{/each}
					</ul>
				{/if}
			</div>
		{/if}
		{#if visibilidad === 'personalizada'}
			<div class="mt-2 border border-ink-300 px-3 py-2">
				<p class="text-body text-ink-600">Tus friends la ven, menos quienes marques.</p>
				{#if loadingFriends}
					<p class="mt-2 text-body text-ink-600">Buscando…</p>
				{:else if friends.length === 0}
					<p class="mt-2 text-body text-ink-600">Todavía no seguís a nadie.</p>
				{:else}
					<ul class="mt-2 flex flex-wrap gap-2" aria-label="A quién no se la mostrás">
						{#each friends as a (a.username)}
							<li>
								<button
									type="button"
									aria-label={a.username}
									aria-pressed={excluidos.includes(a.username)}
									title={excluidos.includes(a.username) ? 'La ve' : 'No la ve'}
									onclick={() => alternarExcluido(a.username)}
									class="relative block h-12 w-12 overflow-hidden border-2 {excluidos.includes(a.username) ? 'border-red-600 opacity-60' : 'border-ink-300'}"
								>
									{#if a.foto_url}
										<img src={a.foto_url} alt="" class="h-full w-full object-cover" />
									{:else}
										<span class="flex h-full w-full items-center justify-center bg-ink-200">
											<Icon name="User" tamano={20} decorativo />
										</span>
									{/if}
									{#if excluidos.includes(a.username)}
										<span class="absolute inset-0 flex items-center justify-center bg-red-600/30">
											<Icon name="X" tamano={20} decorativo />
										</span>
									{/if}
								</button>
							</li>
						{/each}
					</ul>
					{#if excluidos.length > 0}
						<p class="mt-2 text-body font-semibold text-ink-900">{excluidos.length} no la {excluidos.length === 1 ? 've' : 'ven'}</p>
					{/if}
				{/if}
			</div>
		{/if}
	</fieldset>

	<!-- 2 · Barra arriba (alcance del pulgar, nunca tapa lo que escribís) + editor visual -->
	<div>
		<span class="sr-only" id="posta-texto-label">Contá qué pasa</span>
		<div class="border border-ink-300 transition-colors focus-within:border-ink-900">
			<div class="flex items-center border-b border-ink-200 bg-paper" role="toolbar" aria-label="Formato">
				<button type="button" title="Negrita" aria-label="Negrita" aria-pressed={fmt.bold} onmousedown={(e) => e.preventDefault()}
				onclick={() => rich('bold')} class="flex h-11 w-11 items-center justify-center transition-all active:scale-90 {fmt.bold ? 'bg-ink-900 text-paper' : 'text-ink-900'}">
					<Icon name="Bold" tamano={20} decorativo />
				</button>
				<button type="button" title="Cursiva" aria-label="Cursiva" aria-pressed={fmt.italic} onmousedown={(e) => e.preventDefault()}
				onclick={() => rich('italic')} class="flex h-11 w-11 items-center justify-center transition-all active:scale-90 {fmt.italic ? 'bg-ink-900 text-paper' : 'text-ink-900'}">
					<Icon name="Italic" tamano={20} decorativo />
				</button>
				<select
					aria-label="Fuente"
				title="Fuente"
				class="h-11 max-w-24 cursor-pointer bg-paper px-1 text-ink-900"
				onmousedown={(e) => e.preventDefault()}
					onchange={(e) => applyFont((e.currentTarget as HTMLSelectElement | null)?.value ?? 'base')}
				>
					{#each FONT_LIST as f}<option value={f.id}>{f.label}</option>{/each}
				</select>
				<button type="button" title="Título" aria-label="Título" aria-pressed={fmt.h1} onmousedown={(e) => e.preventDefault()}
				onclick={() => toggleBlock('h1')} class="flex h-11 w-11 items-center justify-center transition-all active:scale-90 {fmt.h1 ? 'bg-ink-900 text-paper' : 'text-ink-900'}">
					<Icon name="Heading1" tamano={20} decorativo />
				</button>
				<button type="button" title="Subtítulo" aria-label="Subtítulo" aria-pressed={fmt.h2} onmousedown={(e) => e.preventDefault()}
				onclick={() => toggleBlock('h2')} class="flex h-11 w-11 items-center justify-center transition-all active:scale-90 {fmt.h2 ? 'bg-ink-900 text-paper' : 'text-ink-900'}">
					<Icon name="Heading2" tamano={20} decorativo />
				</button>
				<button type="button" title="Lista con viñetas" aria-label="Lista con viñetas" aria-pressed={fmt.ul} onmousedown={(e) => e.preventDefault()}
				onclick={() => rich('insertUnorderedList')} class="flex h-11 w-11 items-center justify-center transition-all active:scale-90 {fmt.ul ? 'bg-ink-900 text-paper' : 'text-ink-900'}">
					<Icon name="List" tamano={20} decorativo />
				</button>
				<button type="button" title="Lista numerada" aria-label="Lista numerada" aria-pressed={fmt.ol} onmousedown={(e) => e.preventDefault()}
				onclick={() => rich('insertOrderedList')} class="flex h-11 w-11 items-center justify-center transition-all active:scale-90 {fmt.ol ? 'bg-ink-900 text-paper' : 'text-ink-900'}">
					<Icon name="ListOrdered" tamano={20} decorativo />
				</button>
				{#if photoCount() < MAX_FOTOS}
					<label class="flex h-11 w-11 cursor-pointer items-center justify-center text-ink-900 transition-all active:scale-90" title="Foto" aria-label="Foto">
						<Icon name="Image" tamano={20} decorativo />
						<input
							type="file"
							accept="image/jpeg,image/png,image/webp"
							multiple
							capture="environment"
							class="sr-only"
							disabled={subiendo > 0}
							onchange={(e) => void agregarFotos([...((e.currentTarget as HTMLInputElement | null)?.files ?? [])])}
						/>
					</label>
				{/if}
				<label class="flex h-11 w-11 cursor-pointer items-center justify-center text-ink-900 transition-all active:scale-90" title="Audio" aria-label="Audio">
					<Icon name="AudioLines" tamano={20} decorativo />
					<input
						type="file"
						accept="audio/mpeg,audio/ogg,audio/wav"
						class="sr-only"
						disabled={subiendo > 0}
						onchange={(e) => void agregarAudios([...((e.currentTarget as HTMLInputElement | null)?.files ?? [])])}
					/>
				</label>
				{#if esVentaAhora()}
					<button
						type="button"
						title="Precio"
						aria-label="Precio"
						aria-expanded={showPrice}
						onclick={() => (showPrice = !showPrice)}
						class="flex h-11 w-11 items-center justify-center transition-all active:scale-90 {showPrice ? 'text-paper bg-ink-900' : 'text-ink-900'}"
					>
						<Icon name="Banknote" tamano={20} decorativo />
					</button>
				{/if}
				<button type="button" title="Tabla" aria-label="Agregar tabla" onmousedown={(e) => e.preventDefault()}
				onclick={() => insertTable()} class="flex h-11 w-11 items-center justify-center text-ink-900 transition-all active:scale-90">
					<Icon name="Table" tamano={20} decorativo />
				</button>
				<button type="button" title="Encuesta" aria-label="Agregar encuesta" onmousedown={(e) => e.preventDefault()}
				onclick={() => insertPoll()} class="flex h-11 w-11 items-center justify-center text-ink-900 transition-all active:scale-90">
					<Icon name="ChartColumn" tamano={20} decorativo />
				</button>
				<button type="button" title="Ítem" aria-label="Agregar ítem" onmousedown={(e) => e.preventDefault()}
				onclick={() => insertItem()} class="flex h-11 w-11 items-center justify-center text-ink-900 transition-all active:scale-90">
					<Icon name="Tag" tamano={20} decorativo />
				</button>
				{#if subiendo > 0}
					<span class="ml-auto px-2 text-body text-ink-600">Subiendo…</span>
				{/if}
			</div>
			<div
				bind:this={editor}
				contenteditable="true"
				tabindex={0}
				role="textbox"
				aria-multiline="true"
				aria-labelledby="posta-texto-label"
				data-placeholder="Contá qué pasa… (*negrita*, _cursiva_, # título)"
				oninput={(e) => {
					const t = e.target as HTMLElement | null;
					if (t?.classList?.contains('w-field') && t.innerHTML === '<br>') t.innerHTML = '';
					widgetRev += 1;
					autoMd();
					scanBareUrls();
					syncFromDom();
					refreshFmt();
				}}
				onpaste={(e) => onPasteLink(e)}
				onclick={(e) => {
					onWidgetAction(e);
					refreshFmt();
				}}
				onmousedown={(e) => {
					if ((e.target as HTMLElement | null)?.closest?.('[data-act]')) e.preventDefault();
				}}
				onchange={(e) => {
					const input = e.target as HTMLInputElement | null;
					if (input?.dataset?.['wphoto'] || input?.dataset?.['wfile']) void widgetFile(input);
					else widgetRev += 1;
				}}

				onkeyup={refreshFmt}
				onkeydown={refreshFmt}
				onblur={() => {
					syncFromDom();
					refreshFmt();
				}}
				class="rich min-h-32 cursor-text px-3 py-3 text-body text-ink-900 focus:outline-none empty:before:text-ink-600/50 empty:before:content-[attr(data-placeholder)]"
			></div>
		</div>
	</div>

	<!-- 3 · Precio: solo al editar una venta vieja -->
	{#if esVentaAhora() && showPrice}
		<div class="grid grid-cols-2 gap-2">
			<Input
				label="Precio"
				bind:value={precio}
				inputmode="decimal"
				placeholder="Ej.: 15000"
			/>
			<Select
				label="Moneda"
				bind:value={currency}
				onchange={(e) => {
					currency = (e.currentTarget as HTMLSelectElement | null)?.value ?? '';
				}}
				options={CURRENCIES.map((m) => ({ value: m, label: m }))}
				placeholder="Elegí"
			/>
		</div>
		<label class="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-body text-ink-900">
			<input type="checkbox" bind:checked={flexPrecio} class="h-5 w-5 accent-ink-900" />
			Precio charlable
		</label>
	{/if}

	<!-- 5 · Publicar: un solo botón -->
	{#if errorMsg}
		<p class="border border-red-300 bg-red-50 px-3 py-2 text-body font-semibold text-red-700" role="alert">{errorMsg}</p>
	{/if}
	<div class="flex justify-end gap-2 border-t border-ink-200 pt-4">
		<Button variant="ghost" onclick={onCancel} disabled={publishAction.getPending()}>Cancelar</Button>
		<Button
			variant="brand"
			type="submit"
			loading={publishAction.getPending()}
			disabled={!listo()}
			title={!listo() ? 'Escribí algo o agregá una foto' : mode === 'editar' ? 'Guardar cambios' : 'Publicar la posta'}
		>
			{publishAction.getPending() ? (mode === 'editar' ? 'Guardando…' : 'Publicando…') : mode === 'editar' ? 'Guardar cambios' : 'Publicar'}
		</Button>
	</div>
</form>

<style>
	/* El editor muestra el formato real: lo que ves es lo que se publica.
	   :global porque el DOM lo crea el navegador, no la plantilla. */
	.rich :global(strong) {
		font-weight: 700;
	}
	.rich :global(em) {
		font-style: italic;
	}
	.rich :global(h1) {
		font-size: 1.3125rem;
		font-weight: 800;
		line-height: 1.3;
	}
	.rich :global(h2) {
		font-size: 1rem;
		font-weight: 700;
		line-height: 1.4;
	}
	.rich :global(ul) {
		list-style: disc;
		padding-left: 1.5rem;
	}
	.rich :global(ol) {
		list-style: decimal;
		padding-left: 1.5rem;
	}
	.rich :global([style*='bold']) {
		font-weight: 700;
	}
	.rich :global([style*='italic']) {
		font-style: italic;
	}
	.rich :global(blockquote) {
		border-left: 3px solid var(--color-ink-300);
		padding-left: 0.75rem;
		color: var(--color-ink-600);
	}
	/* Bloques vivos: se ven armados adentro del editor y se editan ahí mismo. */
	.rich :global(.widget) {
		border: 1px solid var(--color-ink-300);
		background: var(--color-paper-raised);
		padding: 0.625rem;
		margin: 0.5rem 0;
	}
	.rich :global(.w-field) {
		min-height: 1.75rem;
		padding: 0.125rem 0;
		border-bottom: 1px dashed var(--color-ink-300);
		outline: none;
		overflow-wrap: anywhere;
	}
	.rich :global(.w-field:focus) {
		border-bottom: 1px solid var(--color-brand);
	}
	.rich :global(.w-field:empty::before) {
		content: attr(data-ph);
		opacity: 0.55;
	}
	.rich :global(.w-opt) {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	.rich :global(.w-opt .w-field) {
		flex: 1;
	}
	.rich :global(.w-row) {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
		margin-top: 0.5rem;
	}
	.rich :global(.w-btn) {
		display: inline-flex;
		width: 2.75rem;
		height: 2.75rem;
		align-items: center;
		justify-content: center;
		border: 1px solid var(--color-ink-300);
		background: var(--color-paper);
		color: var(--color-ink-900);
		cursor: pointer;
	}
	.rich :global(.w-btn[disabled]) {
		opacity: 0.5;
		cursor: wait;
	}
	.rich :global(.w-btn.on) {
		background: var(--color-ink-900);
		color: var(--color-paper);
		border-color: var(--color-ink-900);
	}
	.rich :global(.w-btn.on svg) {
		fill: currentColor;
	}
	.rich :global(.w-btn svg) {
		display: block;
	}
	.rich :global(.w-pairs) {
		display: flex;
		flex-direction: column;
		gap: 0.375rem;
		margin-top: 0.5rem;
	}
	.rich :global(.w-pair) {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	.rich :global(.w-pair .w-field) {
		flex: 1;
	}
	.rich :global(.w-pair .w-field[data-pair="value"]) {
		font-weight: 700;
	}
	.rich :global(.w-filechip) {
		display: inline-block;
		max-width: 100%;
		margin-bottom: 0.5rem;
		padding: 0.375rem 0.625rem;
		border: 1px solid var(--color-ink-300);
		font-size: 0.875rem;
		overflow-wrap: anywhere;
	}
	.rich :global(.w-photo) {
		display: block;
		max-width: 100%;
		margin-bottom: 0.5rem;
	}
	.rich :global(.w-audio) {
		display: block;
		width: 100%;
		margin-bottom: 0.5rem;
	}
	.rich :global(.w-table), .rich :global(.rich-table) {
		width: 100%;
		border-collapse: collapse;
		margin-bottom: 0.5rem;
		font-size: 0.875rem;
	}
	.rich :global(.w-table td), .rich :global(.rich-table td) {
		border: 1px solid var(--color-ink-300);
		padding: 0.25rem 0.5rem;
		min-width: 3rem;
	}
	.rich :global(.w-table td:focus) {
		outline: 2px solid var(--color-brand);
		outline-offset: -2px;
	}
	.rich :global(.w-prev) {
		border: 1px solid var(--color-ink-200);
		background: var(--color-paper);
		padding: 0.5rem;
		margin-top: 0.5rem;
	}
	.rich :global(.w-thumb) {
		display: block;
		max-width: 100%;
		margin-bottom: 0.375rem;
	}
	.rich :global(.w-linktitle) {
		margin: 0;
		font-size: 1rem;
		font-weight: 700;
		overflow-wrap: anywhere;
	}
	.rich :global(.w-sitename) {
		margin: 0;
		font-size: 0.875rem;
		color: var(--color-ink-600);
	}
	.rich :global(.w-linkdesc) {
		margin: 0.125rem 0;
		font-size: 0.875rem;
		color: var(--color-ink-900);
		overflow-wrap: anywhere;
	}
	.rich :global(.w-loading) {
		min-height: 3.5rem;
		animation: w-pulso 1.2s ease-in-out infinite;
	}
	@keyframes w-pulso {
		0%, 100% { opacity: 0.35; }
		50% { opacity: 1; }
	}
</style>

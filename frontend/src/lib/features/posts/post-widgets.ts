// TYPE: Functional
// ROLE: ver marcador original abajo.
// RESPONSIBILITY: extraído de logic.ts (R4: un archivo por responsabilidad).
import {DocBlock, shortTitle} from '$lib/contracts/doc';
import {BASE_URL, http} from '$lib/core/http';
import {Rutas} from '$lib/core/rutas';
import {blockId, parseRichText} from '$lib/domain/post';
import {subirMedio} from '$lib/features/media';
import {toast} from '$lib/core/toast.svelte';
import {CURRENCIES} from '$lib/contracts/currencies';
import {domToMarkdown} from './post-markdown';

/** Entrada de la fábrica: elemento del editor y toque de reactividad. */
export type WidgetHost = {
	getEditor: () => HTMLDivElement | null;
	touch: () => void;
};

/** Kinds que viven como bloque (fuente única: montaje, lectura y precarga). */
/** Símbolo exportado `WIDGET_KINDS`. */
export const WIDGET_KINDS = new Set(['poll', 'item', 'link', 'image', 'table', 'audio', 'video', 'file', 'date', 'place']);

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
	// Propósito: renglón editable vacío (con <br> para que tenga alto y se pueda clicar).
	const blankLine = (): HTMLDivElement => {
		const d = document.createElement('div');
		d.innerHTML = '<br>';
		return d;
	}
	// Propósito: siempre hay dónde escribir antes del primer bloque y después
	// del último (sin esto el cursor queda atrapado entre bloques).
	const ensureBreathing = (host: HTMLElement): void => {
		const first = host.firstElementChild;
		if (first && first.classList.contains('widget')) {
			// Solo si no hay texto antes: si ya se escribió arriba no se agrega aire.
			let prev: Node | null = null;
			for (let n: Node | null = first.previousSibling; n; n = n.previousSibling) {
				const t = n.textContent ?? '';
				if (t.trim() !== '') {
					prev = n;
					break;
				}
			}
			if (!prev) host.prepend(blankLine());
		}
		const last = host.lastElementChild;
		if (last && last.classList.contains('widget')) host.appendChild(blankLine());
	}
	// Propósito: deja el bloque en el editor (en el cursor o al final), con
	// aire editable alrededor; entra al primer campo o sigue abajo del bloque.
	const placeWidget = (w: HTMLDivElement, focus: boolean): void => {
		const host = getEditor();
	if (!host) return;
		const sel = document.getSelection();
		let top: Node | null = sel && sel.rangeCount > 0 ? sel.anchorNode : null;
		while (top && top.parentNode !== host) top = top.parentNode;
		if (top && top.parentNode === host && host.contains(top)) top.parentNode.insertBefore(w, top.nextSibling);
		else host.appendChild(w);
		ensureBreathing(host);
		touch();
		if (!focus) return;
		const field = (w.querySelector('.w-field, td.w-cell') as HTMLElement | null);
		if (field) {
			field.focus();
			placeCaretEnd(field);
		} else {
			const next = w.nextElementSibling as HTMLElement | null;
			next?.focus();
			if (next) placeCaretEnd(next);
		}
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
	const insertItem = (data?: { title: string; description: string; photo: string; file?: { url: string; name?: string }; fields?: { key: string; value: string }[]; template?: string; modo?: string }, bid?: string, focus = true): void => {
		const host = getEditor();
	if (!host) return;
		const w = shellEl('item', bid ?? blockId());
		const template = data?.template === 'mercado' || data?.template === 'eventos' ? data.template : null;
		if (template) w.dataset['template'] = template;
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
		if (template === 'eventos') {
			const modo = data?.modo === 'privado' ? 'privado' : 'publico';
			w.dataset['modo'] = modo;
			row.append(modoBtn('publico', 'Público: confirmar suma directo', modo === 'publico'), modoBtn('privado', 'Privado: el autor aprueba', modo === 'privado'));
		}
		row.append(pickPhoto, pickFile, actBtn('add-pair', '', 'Agregar par', SVG_PLUS));
		if (!template) row.appendChild(actBtn('drop', '', 'Sacar bloque', SVG_TRASH));
		w.append(img, chip, title, desc, pairs, row);
		placeWidget(w, focus);
	}
	// Propósito: botón de modo del evento (la plantilla no se saca, se elige).
	const modoBtn = (modo: string, title: string, on: boolean): HTMLButtonElement => {
		const b = actBtn('modo', modo === 'publico' ? 'Público' : 'Privado', title);
		b.dataset['modo'] = modo;
		b.classList.add('w-wide');
		if (on) b.classList.add('on');
		b.setAttribute('aria-pressed', on ? 'true' : 'false');
		return b;
	}
	// Propósito: pinta el modo elegido en la plantilla de eventos.
	const paintModo = (w: HTMLElement): void => {
		const want = w.dataset['modo'] ?? 'publico';
		for (const b of [...w.querySelectorAll('[data-act="modo"]')]) {
			const on = (b as HTMLElement).dataset['modo'] === want;
			(b as HTMLElement).classList.toggle('on', on);
			(b as HTMLElement).setAttribute('aria-pressed', on ? 'true' : 'false');
		}
	}
	// Propósito: fila clave:valor del ítem (el valor sale en grande al publicar).
	// fecha/hora/moneda usan control nativo (ISO válido y moneda del catálogo).
	const pairValueEl = (key: string, value: string): HTMLElement => {
		const k = key.trim().toLowerCase();
		if (k === 'fecha' || k === 'hora') {
			const i = document.createElement('input');
			i.className = 'w-field';
			i.type = k === 'fecha' ? 'date' : 'time';
			i.dataset['pair'] = 'value';
			i.value = value;
			i.setAttribute('aria-label', k === 'fecha' ? 'Fecha' : 'Hora');
			return i;
		}
		if (k === 'moneda') {
			const sel = document.createElement('select');
			sel.className = 'w-field';
			sel.dataset['pair'] = 'value';
			sel.setAttribute('aria-label', 'Moneda');
			const none = document.createElement('option');
			none.value = '';
			none.textContent = 'Elegí';
			sel.appendChild(none);
			for (const m of CURRENCIES) {
				const o = document.createElement('option');
				o.value = m;
				o.textContent = m;
				if (m === value) o.selected = true;
				sel.appendChild(o);
			}
			return sel;
		}
		const v = fieldEl('Valor…', value);
		v.dataset['pair'] = 'value';
		return v;
	}
	// Propósito: lee el valor del par (div editable o control nativo).
	const pairValue = (row: Element): string => {
		const v = row.querySelector('[data-pair="value"]') as HTMLElement | null;
		if (v instanceof HTMLInputElement || v instanceof HTMLSelectElement) return v.value.trim();
		return cleanText(v);
	}
	const pairRow = (key = '', value = ''): HTMLDivElement => {
		const row = document.createElement('div');
		row.className = 'w-pair';
		const k = fieldEl('Dato…', key);
		k.dataset['pair'] = 'key';
		row.append(k, pairValueEl(key, value), actBtn('del-pair', '', 'Sacar par', SVG_X));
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
	// Propósito: inserta o monta un video como bloque (vista previa + borrado).
	const insertVideo = (url: string, bid?: string): void => {
		const host = getEditor();
	if (!host || !url) return;
		const w = shellEl('video', bid ?? blockId());
		w.dataset['url'] = url;
		const player = document.createElement('video');
		player.className = 'w-video';
		player.src = url;
		player.controls = true;
		player.preload = 'none';
		w.append(player, dropRow());
		placeWidget(w, false);
	}
	// Propósito: inserta o monta un lugar como bloque (texto editable + borrado).
	const insertPlace = (text = '', bid?: string, focus = true): void => {
		const host = getEditor();
	if (!host) return;
		const w = shellEl('place', bid ?? blockId());
		const f = fieldEl('¿Dónde? (ej.: Plaza Independencia)', text);
		f.dataset['place'] = 'text';
		w.append(f, dropRow());
		placeWidget(w, focus);
	}
	// Propósito: inserta o monta un archivo como bloque (nombre + borrado).
	const insertFile = (url: string, name: string, bid?: string): void => {
		const host = getEditor();
	if (!host || !url) return;
		const w = shellEl('file', bid ?? blockId());
		w.dataset['url'] = url;
		w.dataset['name'] = name;
		const show = document.createElement('div');
		show.className = 'w-field';
		show.contentEditable = 'false';
		show.textContent = `Archivo: ${name}`;
		w.append(show, dropRow());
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
	// Si el cursor sigue al final de la URL se está escribiendo: se espera
	// al espacio o al blur para no convertirla a medias.
	const scanBareUrls = (): void => {
		const host = getEditor();
	if (!host) return;
		const sel = document.getSelection();
		const foco = sel && sel.rangeCount > 0 ? sel.anchorNode : null;
		for (const child of [...host.childNodes]) {
			if (!(child instanceof HTMLElement) || child.classList.contains('widget')) continue;
			const m = URL_ANY.exec(child.textContent ?? '');
			if (!m) continue;
			if (foco && child.contains(foco) && (m.index ?? 0) + m[0].length >= (child.textContent ?? '').trimEnd().length) continue;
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
	// Propósito: fila única de borrado para bloques de solo-montaje.
	const dropRow = (): HTMLDivElement => {
		const row = document.createElement('div');
		row.className = 'w-row';
		row.appendChild(actBtn('drop', '', 'Sacar bloque', SVG_TRASH));
		return row;
	}
	// Propósito: monta video/archivo/fecha (no se crean en el composer, pero
	// editar no debe comerlos: se conservan con su dato en el shell).
	const mountMedia = (kind: 'video' | 'file' | 'date', d: Record<string, unknown>, bid: string): void => {
		const w = shellEl(kind, bid);
		const show = document.createElement('div');
		show.className = 'w-field';
		show.contentEditable = 'false';
		if (kind === 'video') {
			w.dataset['url'] = String(d['url'] ?? '');
			show.textContent = `Video: ${String(d['url'] ?? '')}`;
		} else if (kind === 'file') {
			w.dataset['url'] = String(d['url'] ?? '');
			w.dataset['name'] = String(d['name'] ?? '');
			show.textContent = `Archivo: ${String(d['name'] ?? d['url'] ?? '')}`;
		} else {
			w.dataset['at'] = String(d['at'] ?? '');
			w.dataset['label'] = String(d['label'] ?? '');
			show.textContent = `${String(d['label'] ?? 'Fecha')}: ${String(d['at'] ?? '')}`;
		}
		w.append(show, dropRow());
		placeWidget(w, false);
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
					fields: (((d['fields'] as { key: string; value: string }[]) ?? []).map((f) => ({ key: String(f.key), value: String(f.value) }))),
					...((d['template'] === 'mercado' || d['template'] === 'eventos') ? { template: String(d['template']) } : {}),
					...(d['modo'] === 'privado' || d['modo'] === 'publico' ? { modo: String(d['modo']) } : {})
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
		else if (b.type === 'video' || b.type === 'file' || b.type === 'date') mountMedia(b.type, d, b.id);
		else if (b.type === 'place') insertPlace(String(d['text'] ?? ''), b.id, false);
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
				const value = pairValue(row);
				if (key && value) fields.push({ key, value });
			}
			const template = w.dataset['template'] === 'mercado' || w.dataset['template'] === 'eventos' ? w.dataset['template'] : null;
			const modo = template === 'eventos' ? (w.dataset['modo'] === 'privado' ? 'privado' : 'publico') : null;
			return {
				id: bid,
				type: 'item',
				data: {
					title,
					...(description ? { description } : {}),
					...(photo ? { photo } : {}),
					...(fileUrl ? { file: { url: fileUrl, name: chip?.textContent?.trim() || 'Archivo' } } : {}),
					...(fields.length > 0 ? { fields } : {}),
					...(template ? { template } : {}),
					...(modo ? { modo } : {})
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
		if (kind === 'video') {
			const url = (w.querySelector(':scope > video') as HTMLVideoElement | null)?.currentSrc || w.dataset['url'] || '';
			if (!url) return null;
			return { id: bid, type: 'video', data: { url } };
		}
		if (kind === 'file') {
			const url = w.dataset['url'] ?? '';
			if (!url) return null;
			const name = w.dataset['name'] ?? '';
			return { id: bid, type: 'file', data: { url, ...(name ? { name } : {}) } };
		}
		if (kind === 'date') {
			const at = w.dataset['at'] ?? '';
			if (!at) return null;
			const label = w.dataset['label'] ?? '';
			return { id: bid, type: 'date', data: { at, ...(label ? { label } : {}) } };
		}
		if (kind === 'place') {
			const text = cleanText(w.querySelector('[data-place="text"]'));
			if (!text) return null;
			return { id: bid, type: 'place', data: { text } };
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
			const prev = await http.get<{ title: string; image: string; site: string; description: string }>(Rutas.LinkPreview.path(), {
				query: { url }
			});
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
			if (!box || box.querySelectorAll(':scope > .w-pair').length >= 6) return;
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
		if (act === 'modo') {
			w.dataset['modo'] = btn.dataset['modo'] === 'privado' ? 'privado' : 'publico';
			paintModo(w);
			touch();
			return;
		}
		if (act === 'drop') {
			if (w.dataset['template']) return;
			const host = getEditor();
			w.remove();
			if (host) ensureBreathing(host);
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
	return { inWidget, widgetCount, photoCount, WIDGET_KINDS, insertVideo, insertFile, insertPlace, cleanText, fieldEl, svgEl, SVG_STAR, SVG_X, SVG_PLUS, SVG_TRASH, SVG_MULTI, SVG_QUIZ, SVG_PHOTO, SVG_FULL, SVG_MINI, SVG_FILE, SVG_AUDIO, URL_RE, actBtn, shellEl, toggleBtn, paintToggles, optionRow, paintStars, placeWidget, insertPoll, insertItem, pairRow, insertLink, insertPhoto, insertAudio, tableCell, tableRowEl, insertTable, onPasteLink, URL_ANY, removeUrlText, scanBareUrls, mountWidget, widgetToBlock, collectWidgetBlocks, collectDoc, paintLinkPreview, paintLinkMode, doLinkFetch, widgetFile, onWidgetAction };
};

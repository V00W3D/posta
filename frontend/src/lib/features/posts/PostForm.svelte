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
	import { subirMedio, displayablePhotoUrl, MAX_FOTOS } from '$lib/features/media';
	import { caida } from '$lib/voz/messages';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import Select from '$lib/design-system/primitives/Select.svelte';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import { onMount } from 'svelte';
	import { guardarBorrador, leerBorrador, limpiarBorrador, type BorradorPosta } from '$lib/features/posts/borrador';
	import BlockComposer from '$lib/features/posts/BlockComposer.svelte';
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
	let fotos: string[] = $state([]);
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
	let extra: DocBlock[] = $state([]);
	let loadingFriends = $state(false);
	let groups: { slug: string; nombre: string; foto: string | null }[] = $state([]);
	let loadingGroups = $state(false);

	// Sin modos: toda posta nueva es un aviso; al editar se respeta su categoría.
	const categorySlug = (): string => (mode === 'editar' && initial ? initial.categoria : 'alerta_reporte');
	const esVentaAhora = (): boolean => esVenta(categorySlug());

	// Propósito: el área escribe body con marcas; el doc se arma al publicar.
	const removePhoto = (url: string) => {
		fotos = fotos.filter((f) => f !== url);
	}

	// Propósito: foto directo del dispositivo (sin pasar por URL).
	const agregarFotos = async (archivos: File[]) => {
		for (const archivo of archivos.slice(0, MAX_FOTOS - fotos.length)) {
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
			fotos = [...fotos, m.url];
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
					let t = inner;
					if (it) t = `_${t}_`;
					if (bold) t = `*${t}*`;
					out += t;
				} else out += inner;
			}
		}
		return out;
	}
	// Propósito: el navegador anida bloques dentro de DIVs; se camina recursivo.
	const BLOCKS = new Set(['UL', 'OL', 'H1', 'H2', 'BLOCKQUOTE', 'DIV', 'P', 'LI']);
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
			const tag = n.tagName;
			if (tag === 'H1') lines.push(`# ${inlineMd(n).trim()}`);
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
				const t = inlineMd(n);
				if (t.trim() !== '') lines.push(t.trim());
			}
			order = 0;
		};
		for (const c of [...root.childNodes]) walk(c);
		return lines.join('\n');
	}
	const escapeHtml = (s: string): string =>
		s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
	const inlineHtml = (s: string): string =>
		escapeHtml(s)
			.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
			.replace(/_([^_]+)_/g, '<em>$1</em>');
	const markdownToHtml = (md: string): string => {
		const out: string[] = [];
		let list: 'ul' | 'ol' | null = null;
		const close = () => {
			if (list) out.push(list === 'ul' ? '</ul>' : '</ol>');
			list = null;
		};
		for (const raw of md.split('\n')) {
			const line = raw.trim();
			if (line.startsWith('# ')) {
				close();
				out.push(`<h1>${inlineHtml(line.slice(2).trim())}</h1>`);
			} else if (line.startsWith('## ')) {
				close();
			out.push(`<h2>${inlineHtml(line.slice(3).trim())}</h2>`);
			} else if (line.startsWith('> ')) {
				close();
			out.push(`<blockquote>${inlineHtml(line.slice(2).trim())}</blockquote>`);
			} else if (/^(-|•) /.test(line)) {
				if (list !== 'ul') {
					close();
				out.push('<ul>');
					list = 'ul';
				}
				out.push(`<li>${inlineHtml(line.slice(2).trim())}</li>`);
				} else if (/^\d+\. /.test(line)) {
				if (list !== 'ol') {
					close();
				out.push('<ol>');
					list = 'ol';
				}
				out.push(`<li>${inlineHtml(line.replace(/^\d+\. /, '').trim())}</li>`);
				} else if (line === '') {
				close();
				} else {
				close();
				out.push(`<div>${inlineHtml(raw.trim())}</div>`);
				}
			}
		close();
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
	// Propósito: aplica el comando al seleccionado y re-deriva las marcas.
	const rich = (cmd: string, value?: string) => {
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
		for (const [re, cmd] of headMap) {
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

	// Propósito: un solo botón recorre los 4 niveles en orden.
	const ciclarVisibilidad = () => {
		const i = VISIBILIDADES.findIndex((o) => o.value === visibilidad);
		elegirVisibilidad(VISIBILIDADES[(i + 1) % VISIBILIDADES.length].value);
	}
	const visibilidadActual = (): { label: string; icon: string } =>
		VISIBILIDADES.find((o) => o.value === visibilidad) ?? VISIBILIDADES[0];

	// Propósito: el botón "Guardar borrador" externo fuerza el guardado.
	const guardarYa = () => {
		if (mode !== 'crear' || !borradorKey) return;
		const snap = guardarBorrador(borradorKey, {
			categoria: categorySlug(),
			body,
			fotos,
			visibilidad,
			groupSlug,
			ocultos: excluidos,
			extra: extra as BorradorPosta['extra']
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
				fotos = [...b.fotos];
				extra = [...((b.extra ?? []) as DocBlock[])];
				if (esVisibilidad(b.visibilidad)) visibilidad = b.visibilidad;
				groupSlug = b.groupSlug;
				excluidos = [...b.ocultos];
			}
		}
		paintEditor();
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
		body = docToRichText(p.doc ?? []);
		fotos = imageUrls(p.doc ?? []);
		extra = (p.doc ?? []).filter((b) => b.type === 'poll' || b.type === 'item' || b.type === 'link');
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
		const sucio = body.trim() !== '' || fotos.length > 0 || groupSlug.trim() !== '' || extra.length > 0;
		onModified?.(sucio);
		if (!onChange && !borradorKey) return;
		const doc = [...parseRichText(body, fotos), ...extra];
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
				fotos,
				visibilidad,
				groupSlug,
				ocultos: excluidos,
				extra: extra as BorradorPosta['extra']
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

	const listo = (): boolean => body.trim() !== '' || fotos.length > 0 || extra.length > 0;

	const publish = (event: SubmitEvent) => {
		event.preventDefault();
		errorMsg = null;
		const doc = [...parseRichText(body, fotos), ...extra];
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
				foto: fotos[0] ?? ''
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
	<!-- 1 · Quién la ve: un botón recorre los 4 niveles -->
	<fieldset>
		<legend class="type-kicker mb-2">Quién la ve</legend>
		<button
			type="button"
			onclick={ciclarVisibilidad}
			title="Tocá para cambiar quién la ve"
			aria-label={`Quién la ve: ${visibilidadActual().label}. Tocá para cambiar.`}
			class="flex min-h-[48px] items-center gap-2 border border-ink-900 bg-ink-900 px-4 text-body font-semibold text-paper"
		>
			<Icon name={visibilidadActual().icon as 'Earth'} tamano={20} decorativo />
			{visibilidadActual().label}
		</button>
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
				{#if fotos.length < MAX_FOTOS}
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
				oninput={() => {
					autoMd();
					syncFromDom();
					refreshFmt();
				}}
				onkeyup={refreshFmt}
				onkeydown={refreshFmt}
				onclick={refreshFmt}
				onblur={() => {
					syncFromDom();
					refreshFmt();
				}}
				class="rich min-h-32 cursor-text px-3 py-3 text-body text-ink-900 focus:outline-none empty:before:text-ink-600/50 empty:before:content-[attr(data-placeholder)]"
			></div>
		</div>
		{#if fotos.length > 0}
			<ul class="mt-2 flex flex-wrap gap-2" aria-label="Fotos agregadas">
				{#each fotos as url, i (url)}
					<li class="relative">
						<img src={displayablePhotoUrl(url)} alt={`Foto ${i + 1}`} class="h-20 w-20 border border-ink-300 object-cover" crossorigin="anonymous" />
						<button
							type="button"
							aria-label={`Quitar foto ${i + 1}`}
							onclick={() => removePhoto(url)}
							class="absolute right-0 top-0 flex min-h-[44px] min-w-[44px] items-center justify-center bg-ink-900/70 text-paper"
						>
							<Icon name="X" tamano={16} decorativo />
						</button>
					</li>
				{/each}
			</ul>
		{/if}
	</div>

	<!-- 3 · Bloques vivos: encuesta/quiz, ítem, enlace (agnósticos a la categoría) -->
	<BlockComposer bind:blocks={extra} />

	<!-- 4 · Precio: solo al editar una venta vieja -->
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
</style>

<script lang="ts">
	/**
	 * @component PostForm
	 * @description Composer único de postas (crear o editar) en una sola
	 *              pantalla: quién la ve, canal, body con formato y
	 *              Publicar. Sin pasos, sin autores de grupo.
	 *
	 * @prop {(posta: Posta) => void} onCreated - Callback al crear exitosamente.
	 * @prop {() => void} onCancel - Callback para cancelar y closeTracks.
	 */

	import { createAction } from '$lib/core/async.svelte';
	import { postsApi, plantillasApi } from '$lib/features/posts/api';
	import { worldApi } from '$lib/features/world';
	import { session } from '$lib/stores.svelte';
	import { nuevaKey } from '$lib/features/posts/logic';
	import { CURRENCIES } from '$lib/contracts/currencies';
	import {
		DEFAULT_RULE,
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
		labelVisibility,
		validarVisibilidad,
		type VisibilidadPosta
	} from '$lib/features/posts/logic';
	import { http, esApiError } from '$lib/core/http';
	import { Rutas } from '$lib/core/rutas';
	import { toast } from '$lib/stores.svelte';
	import { validateDoc } from '$lib/utils';
	import { imageUrls } from '$lib/contracts/doc';
	import { FONT_LIST, fontIdOf, fontIdOfClass, fontProbeOf, fontClassOf } from '$lib/domain/fonts';
	import { subirMedio, MAX_FOTOS, canRecord, recordVoice, type Grabacion } from '$lib/features/media';
	import { caida } from '$lib/voz/messages';
	import Avatar from '$lib/design-system/primitives/Avatar.svelte';
	import Botonera from '$lib/design-system/primitives/Botonera.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import Select from '$lib/design-system/primitives/Select.svelte';
	import Icon, { type IconName } from '$lib/design-system/primitives/Icon.svelte';
	import { onMount } from 'svelte';
	import { guardarBorrador, leerBorrador, limpiarBorrador, type BorradorPosta } from '$lib/features/posts/logic';
	import { PAISES, PROVINCIAS_AR } from '$lib/places/zonas';
	import type { DocBlock } from '$lib/contracts/doc';

	type Props = {
		/** Callback al crear la posta exitosamente. */
		onCreated: (post: Post) => void;
		/** Callback para cancelar y closeTracks el formulario. */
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
	/** Base cuando el modo es personalizado (el botón chico elige esta). */
	let base: VisibilidadPosta = $state('amigos');
	/** Desplegable de canales abierto o cerrado. */
	let showChannels = $state(false);
	let body = $state('');
	let excluidos: string[] = $state([]);
	let groupSlug = $state('');
	let precio = $state('');
	let currency = $state('');
	let operation = $state('');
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

	/** Canal elegido (Publicar lo deja cambiar; al editar se respeta el suyo). */
	let canal: string = $state(mode === 'editar' && initial ? initial.canal : 'global');
	const esVentaAhora = (): boolean => esVenta(canal);
	/** Canales elegibles al publicar (sistema lo usa solo la red). */
	const CANALES_ELEGIBLES: { id: string; label: string; icon: IconName }[] = [
		{ id: 'global', label: 'Global', icon: 'Earth' },
		{ id: 'mercado', label: 'Mercado', icon: 'Banknote' },
		{ id: 'eventos', label: 'Eventos', icon: 'CalendarDays' },
		{ id: 'ayuda', label: 'Ayuda', icon: 'HandHeart' },
		{ id: 'alertas', label: 'Alertas', icon: 'Megaphone' }
	];
	/** Texto guía por canal: al elegir canal con el editor vacío se
	 *  precarga para ahorrar tiempo (el usuario lo edita o lo borra). */
	const STARTER: Record<string, string> = {
		mercado: 'Vendo [qué] en [estado].\nPrecio: $…\nSe retira por [dónde].',
		eventos: 'Este [día] a las [hora] en [lugar]:\n[qué va a haber].\nEntrada: libre.',
		ayuda: 'Necesito una mano con [qué].\n¿Cuándo? [día/hora].\n¿Dónde? [lugar].',
		alertas: 'Atención: [qué pasa].\nZona: [dónde].\n¿Hasta cuándo? [hora].'
	};
	const PLACEHOLDER: Record<string, string> = {
		mercado: '¿Qué vendés? Describilo; el precio va abajo…',
		eventos: '¿Qué evento? Contá qué va a haber…',
		ayuda: '¿Qué necesitás? Pedí sin vergüenza…',
		alertas: '¿Qué está pasando? Avisá…'
	};
	let lugar = $state('');
	let country = $state('');
	let region = $state('');
	let dateText = $state('');
	const elegirCanal = (id: string): void => {
		canal = id;
		showChannels = false;
		if (esVenta(canal)) showPrice = true;
		if (mode === 'crear' && body.trim() === '' && STARTER[id]) {
			body = STARTER[id]!;
			paintEditor();
		}
		void cargarPlantilla(canal);
	};
	/** Operaciones válidas del mercado (espejo del 400 del backend). */
	const OPERATIONS = [
		{ id: 'compra', label: 'Compra' },
		{ id: 'venta', label: 'Venta' },
		{ id: 'permuta', label: 'Permuta' },
		{ id: 'servicio', label: 'Servicio' },
		{ id: 'trabajo', label: 'Trabajo' }
	];

	import { createWidgetOps } from './logic';
	import { domToMarkdown, markdownToHtml } from './logic';
	// Propósito: las ops de bloques viven en post-widgets (fábrica atada al editor).
	const ops = createWidgetOps({ getEditor: () => editor, touch: () => { widgetRev += 1; } });
	const { inWidget, widgetCount, photoCount, cleanText, fieldEl, svgEl, SVG_STAR, SVG_X, SVG_PLUS, SVG_TRASH, SVG_MULTI, SVG_QUIZ, SVG_PHOTO, SVG_FULL, SVG_MINI, SVG_FILE, SVG_AUDIO, URL_RE, actBtn, shellEl, toggleBtn, paintToggles, optionRow, paintStars, placeWidget, insertPoll, insertItem, pairRow, insertLink, insertPhoto, insertAudio, tableCell, tableRowEl, insertTable, onPasteLink, URL_ANY, removeUrlText, scanBareUrls, mountWidget, widgetToBlock, collectWidgetBlocks, collectDoc, paintLinkPreview, paintLinkMode, doLinkFetch, widgetFile, onWidgetAction } = ops;

	// Propósito: subida directa del dispositivo (foto o audio, tope 5 MB).
	// Una sola vuelta valida tipo y peso, sube e inserta; cada medio aporta
	// su filtro, sus textos y su inserción.
	const addMedia = async (
		archivos: File[],
		spec: { mime: RegExp; typeMessage: string; sizeMessage: string; insert: (url: string) => void }
	) => {
		for (const archivo of archivos) {
			if (!spec.mime.test(archivo.type)) {
				falla(spec.typeMessage);
				continue;
			}
			if (archivo.size > 5 * 1024 * 1024) {
				falla(spec.sizeMessage);
				continue;
			}
			subiendo += 1;
			const m = await subirMedio(archivo).catch((err) => {
				toast.show('error', esApiError(err) ? err.message : caida('subir'));
				return null;
			});
			subiendo -= 1;
			if (!m) continue;
			spec.insert(m.url);
		}
	};

	// Propósito: foto directo del dispositivo (sin pasar por URL).
	const agregarFotos = async (archivos: File[]) => {
		void addMedia(archivos.slice(0, Math.max(0, MAX_FOTOS - photoCount())), {
			mime: /^image\/(jpeg|png|webp)$/,
			typeMessage: 'Elegí imágenes JPEG, PNG o WebP',
			sizeMessage: 'Una imagen supera los 5 MB',
			insert: insertPhoto
		});
	};

	// Propósito: nota de voz del micrófono (Opus, como WhatsApp): graba, sube e inserta como bloque de audio.
	let voiceRec: Grabacion | null = $state(null);
	const toggleVoice = async () => {
		if (voiceRec) {
			const g = voiceRec;
			voiceRec = null;
		subiendo += 1;
		try {
			const archivo = await g.parar();
			await agregarAudios([archivo]);
		} finally {
			subiendo -= 1;
		}
		return;
	}
		if (!canRecord()) {
			toast.show('error', 'Este navegador no deja usar el micrófono');
			return;
	}
		try {
			voiceRec = await recordVoice();
		} catch {
			voiceRec = null;
			toast.show('error', 'No se pudo usar el micrófono');
	}
	};

	// Propósito: audio directo del dispositivo o del micrófono (mp3, ogg, wav o webm con Opus, tope 5 MB).
	const agregarAudios = async (archivos: File[]) => {
		void addMedia(archivos, {
			mime: /^audio\/(mpeg|ogg|wav|x-wav|webm|mp4)$/,
			typeMessage: 'Elegí audios MP3, OGG, WAV o WebM',
			sizeMessage: 'Un audio supera los 5 MB',
			insert: insertAudio
		});
	}

	// Propósito: el editor visual (contenteditable) es la fuente de verdad.
	// El DOM se lee a marcas solo al publicar/guardar: jamás se re-renderiza
	// ante cada tecla, así el cursor nunca salta.
	let editor: HTMLDivElement | null = $state(null);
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
			.seguidosDe(yo)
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

	/** Orden del botón único (recorre los 7 niveles). */
	const VIS_ORDER = VISIBILIDADES.map((o) => o.value);
	const cycleVisibility = () => {
		visibilidad = VIS_ORDER[(VIS_ORDER.indexOf(visibilidad) + 1) % VIS_ORDER.length] ?? 'publica';
		if (visibilidad === 'personalizada') ensureFriends();
		if (visibilidad === 'grupo') ensureGroups();
	}

	/** Bases elegibles en modo personalizado (todo menos grupo y personalizada). */
	const VIS_BASE_OPTIONS = VISIBILIDADES.filter((o) => o.value !== 'grupo' && o.value !== 'personalizada');
	const cycleBase = () => {
		const ids = VIS_BASE_OPTIONS.map((o) => o.value);
		base = ids[(ids.indexOf(base) + 1) % ids.length] ?? 'amigos';
	}

	const baseInfo = (): { label: string; icon: IconName } => {
		const o = VISIBILIDADES.find((x) => x.value === base);
		return { label: o?.label ?? labelVisibility(base), icon: (o?.icon ?? 'Users') as IconName };
	}

	const channelInfo = () => CANALES_ELEGIBLES.find((c) => c.id === canal) ?? CANALES_ELEGIBLES[0];

	/** Visibilidad que se envía (en personalizada se manda la base + ocultos). */
	const resolvedVisibility = (): VisibilidadPosta => (visibilidad === 'personalizada' ? base : visibilidad);

	/** Texto libre del excepto (usernames o grupos, separados por coma). */
	const applyExcept = (input: string) => {
		excluidos = [
			...new Set(
				input
					.split(/[,\n]/)
					.map((u) => u.trim().replace(/^@+/, '').toLowerCase())
					.filter(Boolean)
			)
		].slice(0, 50);
	}

	const visibilidadActual = (): { label: string; icon: IconName } => {
		const o = VISIBILIDADES.find((x) => x.value === visibilidad);
		return { label: o?.label ?? labelVisibility(visibilidad), icon: (o?.icon ?? 'Earth') as IconName };
	};

	// Propósito: foto única del borrador (guardado manual y autosave usan la misma).
	const visInfo = $derived(visibilidadActual());
	const chanInfo = $derived(channelInfo());
	const baseVisInfo = $derived(baseInfo());
	const buildDraft = () => ({
		canal,
		body,
		fotos: imageUrls(collectWidgetBlocks()),
		visibilidad,
		base,
		groupSlug,
		ocultos: excluidos,
		extra: collectWidgetBlocks() as BorradorPosta['extra']
	});

	// Propósito: el botón "Guardar borrador" externo fuerza el guardado.
	const guardarYa = () => {
		if (mode !== 'crear' || !borradorKey) return;
		const snap = guardarBorrador(borradorKey, buildDraft());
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
				if (b.base && esVisibilidad(b.base) && b.base !== 'grupo' && b.base !== 'personalizada') base = b.base;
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
				.get<{ visibilidad_default?: unknown; excluidos_default?: unknown }>(Rutas.ReadSettings.path())
				.then((a) => {
					if (visibilidad === 'publica') visibilidad = defaultVisibilidad(a);
					if (excluidos.length === 0 && Array.isArray(a.excluidos_default)) {
						excluidos = a.excluidos_default
							.map((u) => String(u).trim().replace(/^@+/, '').toLowerCase())
							.filter(Boolean)
							.slice(0, 50);
					}
				})
				.catch(() => {});
		}
		canal = mode === 'editar' && initial ? initial.canal : 'global';
		void cargarPlantilla(canal);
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
		operation = '';
		country = '';
		region = '';
		for (const it of p.items ?? []) {
			const d = it.data as Record<string, unknown>;
			if (d['key'] === 'precio' && typeof d['value'] === 'string') precio = d['value'];
			if ((d['key'] === 'moneda' || d['key'] === 'currency') && typeof d['value'] === 'string') currency = d['value'];
			if (d['key'] === 'operacion' && typeof d['value'] === 'string') operation = d['value'];
			if (d['key'] === 'lugar' && typeof d['value'] === 'string') lugar = d['value'];
			if (d['key'] === 'pais' && typeof d['value'] === 'string') country = d['value'];
			if (d['key'] === 'provincia' && typeof d['value'] === 'string') region = d['value'];
			if (d['key'] === 'fecha' && typeof d['start'] === 'string') dateText = d['start'];
		}
		if (esVentaAhora() && (precio || currency)) showPrice = true;
		canal = p.canal;
		void cargarPlantilla(p.canal);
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
			canal,
			doc,
			tag: null,
			etiquetas: [],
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
			const snap = guardarBorrador(borradorKey, buildDraft());
			onSaved?.(snap.guardadoEn);
		}
		onChange?.(view);
	});

	// Propósito: trae la plantilla del canal (solo el mercado la exige).
	const templates: Record<string, TemplateItem[]> = {};
	const cargarPlantilla = async (slug: string): Promise<void> => {
		const hit = templates[slug];
		if (hit) {
			esquema = hit;
			return;
		}
		esquema = [];
		try {
			const pl = await plantillasApi.byCanal(slug);
			if (canal !== slug) return;
			templates[slug] = pl.esquema ?? [];
			esquema = templates[slug] ?? [];
		} catch {
			if (canal === slug) esquema = [];
		}
	}
	let esquema: TemplateItem[] = $state([]);
	/** La plantilla del canal pide lugar o fecha (eventos, alertas). */
	const needsPlace = $derived(esquema.some((r) => r.key === 'lugar'));
	const needsZone = $derived(esquema.some((r) => r.key === 'pais'));
	const needsDate = $derived(esquema.some((r) => r.key === 'fecha'));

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
					toast.show('success', '¡Publicada!');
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
			canal,
			doc,
			etiqueta: '',
			regla,
			grupo_slug: visibilidad === 'grupo' ? groupSlug.trim() : '',
			ocultos: excluidos,
			visibilidad: resolvedVisibility(),
			flexPrecio,
			extras: {
				precio: precio.trim(),
				moneda: currency.trim(),
				operacion: operation.trim(),
				lugar: lugar.trim(),
				pais: country.trim(),
				provincia: region.trim(),
				fecha: dateText.trim(),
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
		const faltaVisibilidad = validarVisibilidad(resolvedVisibility(), groupSlug, excluidos.length);
		if (faltaVisibilidad) {
			falla(faltaVisibilidad);
			return;
		}
		publishAction.run(status, (keyIntento ??= nuevaKey()));
	}
</script>

<form id="posta-form" onsubmit={publish} class="space-y-5">
	<!-- 1 · Quién la ve + canal: un botón cada uno, lado a lado -->
	<fieldset>
		<legend class="type-kicker mb-2">Quién la ve y dónde</legend>
		<div class="flex gap-2">
			<button
				type="button"
				title="Tocar para cambiar quién la ve"
				onclick={cycleVisibility}
				aria-label="Quién la ve: {visInfo.label}. Tocar para cambiar"
				class="flex min-h-[44px] flex-1 items-center gap-2 border border-ink-900 bg-paper-raised px-3 transition-all active:scale-95"
			>
				<Icon name={visInfo.icon} tamano={20} decorativo />
				<span class="text-body font-bold text-ink-900">{visInfo.label}</span>
			</button>
			<div class="relative flex-1">
					<button
						type="button"
						onclick={() => (showChannels = !showChannels)}
						aria-expanded={showChannels}
						aria-label="Canal: {chanInfo.label}. Tocar para cambiar"
					class="flex min-h-[44px] w-full items-center gap-2 border border-ink-300 bg-paper px-3 transition-all active:scale-95"
				>
					<Icon name={chanInfo.icon} tamano={20} decorativo />
					<span class="text-body font-bold text-ink-900">{chanInfo.label}</span>
					<span class="ml-auto"><Icon name={showChannels ? 'ChevronUp' : 'ChevronDown'} tamano={20} decorativo /></span>
				</button>
				{#if showChannels}
					<ul role="menu" aria-label="Canal" style="z-index: var(--z-menu)" class="absolute right-0 mt-1 w-full border border-ink-900 bg-paper shadow-lg">
						{#each CANALES_ELEGIBLES as c (c.id)}
							<li>
								<button
									type="button"
									role="menuitemradio"
									aria-checked={canal === c.id}
									onclick={() => elegirCanal(c.id)}
									class="flex min-h-[44px] w-full items-center gap-2 px-3 text-left {canal === c.id ? 'bg-ink-100' : ''}"
								>
									<Icon name={c.icon} tamano={20} decorativo />
									<span class="text-body text-ink-900">{c.label}</span>
									{#if canal === c.id}
										<span class="ml-auto"><Icon name="Check" tamano={20} decorativo /></span>
									{/if}
								</button>
							</li>
						{/each}
					</ul>
				{/if}
			</div>
		</div>
		{#if visibilidad === 'personalizada'}
			<button
				type="button"
				title="Tocar para cambiar la visibilidad base"
				onclick={cycleBase}
				aria-label="La ven: {baseVisInfo.label}. Tocar para cambiar"
				class="mt-2 flex min-h-[44px] w-full items-center gap-2 border border-ink-300 bg-paper px-3 transition-all active:scale-95"
			>
				<Icon name={baseVisInfo.icon} tamano={20} decorativo />
				<span class="text-body text-ink-900">La ven: <strong>{baseVisInfo.label}</strong></span>
			</button>
		{/if}
		<div class="mt-2">
			<label for="posta-excepto" class="text-body text-ink-600">Excepto:</label>
			<input
				id="posta-excepto"
				type="text"
				value={excluidos.join(', ')}
				oninput={(e) => applyExcept(e.currentTarget.value)}
				onfocus={() => {
					ensureFriends();
					ensureGroups();
				}}
				placeholder="usuarios o grupos, separados por coma"
				list="posta-excepto-sugeridos"
				autocomplete="off"
				class="mt-1 min-h-[44px] w-full border border-ink-300 bg-paper px-3 text-body text-ink-900 placeholder:text-ink-500 focus:border-brand focus:outline-none"
			/>
			<datalist id="posta-excepto-sugeridos">
				{#each friends as a (a.username)}<option value={a.username}></option>{/each}
				{#each groups as g (g.slug)}<option value={g.slug}></option>{/each}
			</datalist>
			{#if excluidos.length > 0}
				<p class="mt-1 text-body font-semibold text-ink-900">{excluidos.length} no la {excluidos.length === 1 ? 've' : 'ven'}</p>
			{/if}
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
									<Avatar username={g.nombre} fotoUrl={g.foto} tamano={40} insignia="grupo" />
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
		{#if canal === 'mercado'}
			<p class="mt-2 text-body text-ink-600">El mercado pide foto, precio y operación: se valida al publicar.</p>
		{:else if canal === 'eventos'}
			<p class="mt-2 text-body text-ink-600">El evento pide fecha y lugar: se valida al publicar.</p>
		{:else if canal === 'alertas'}
			<p class="mt-2 text-body text-ink-600">Si sabés la zona, sumala abajo: ayuda a ubicar el aviso.</p>
		{/if}
	</fieldset>

	<!-- 3 · Barra arriba (alcance del pulgar, nunca tapa lo que escribís) + editor visual -->
	<div>
		<span class="sr-only" id="posta-texto-label">Contá qué pasa</span>
		<div class="border border-ink-300 transition-colors focus-within:border-ink-900">
			<div class="flex items-center border-b border-ink-200 bg-paper" role="toolbar" aria-label="Formato">
			{#snippet fmtBtn(etiqueta: string, activo: boolean, icono: IconName, alTocar: () => void)}
				<button type="button" title={etiqueta} aria-label={etiqueta} aria-pressed={activo} onmousedown={(e) => e.preventDefault()} onclick={alTocar} class="flex h-11 w-11 items-center justify-center transition-all active:scale-90 {activo ? 'bg-ink-900 text-paper' : 'text-ink-900'}">
					<Icon name={icono} tamano={20} decorativo />
				</button>
			{/snippet}
				{@render fmtBtn('Negrita', fmt.bold, 'Bold', () => rich('bold'))}
				{@render fmtBtn('Cursiva', fmt.italic, 'Italic', () => rich('italic'))}
				<select
					aria-label="Fuente"
				title="Fuente"
				class="h-11 max-w-24 cursor-pointer bg-paper px-1 text-ink-900"
				onmousedown={(e) => e.preventDefault()}
					onchange={(e) => applyFont((e.currentTarget as HTMLSelectElement | null)?.value ?? 'base')}
				>
					{#each FONT_LIST as f}<option value={f.id}>{f.label}</option>{/each}
				</select>
				{@render fmtBtn('Título', fmt.h1, 'Heading1', () => toggleBlock('h1'))}
				{@render fmtBtn('Subtítulo', fmt.h2, 'Heading2', () => toggleBlock('h2'))}
				{@render fmtBtn('Lista con viñetas', fmt.ul, 'List', () => rich('insertUnorderedList'))}
				{@render fmtBtn('Lista numerada', fmt.ol, 'ListOrdered', () => rich('insertOrderedList'))}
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
						accept="audio/mpeg,audio/ogg,audio/wav,audio/webm,audio/mp4"
						class="sr-only"
						disabled={subiendo > 0}
						onchange={(e) => void agregarAudios([...((e.currentTarget as HTMLInputElement | null)?.files ?? [])])}
					/>
				</label>
				<button type="button" title="Nota de voz" aria-label={voiceRec ? 'Terminar y agregar la nota de voz' : 'Grabar nota de voz'} aria-pressed={voiceRec !== null} onmousedown={(e) => e.preventDefault()}
			onclick={() => void toggleVoice()} disabled={subiendo > 0 && !voiceRec} class="flex h-11 w-11 items-center justify-center transition-all active:scale-90 {voiceRec ? 'text-paper bg-danger' : 'text-ink-900'}">
					<Icon name="Mic" tamano={20} decorativo />
				</button>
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
				data-placeholder={PLACEHOLDER[canal] ?? 'Contá qué pasa… (*negrita*, _cursiva_, # título)'}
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

	<!-- 4 · Precio y operación: siempre visible en el mercado -->
	{#if esVentaAhora() && showPrice}
		<div class="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Operación">
			{#each OPERATIONS as o (o.id)}
				<button
					type="button"
					role="radio"
					aria-checked={operation === o.id}
					onclick={() => (operation = o.id)}
					class="min-h-[44px] px-4 text-body transition-all active:scale-95 {operation === o.id
						? 'bg-ink-900 font-bold text-paper'
						: 'border border-ink-300 bg-paper text-ink-600'}"
				>
					{o.label}
				</button>
			{/each}
		</div>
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

	<!-- 4b · Dónde y cuándo: solo si la plantilla del canal los pide.
	     Mercado = país+provincia a elección (solo para filtrar por zona,
	     nunca ubicación real). Eventos = lugar libre. Sin GPS ni IP. -->
	{#if needsZone || needsPlace || needsDate}
		<div class="grid grid-cols-2 gap-2">
			{#if needsZone}
				<div>
					<Input
						label="País"
						bind:value={country}
						placeholder="Ej.: Argentina"
						list="paises-zona"
						autocomplete="off"
					/>
				</div>
				<div>
					<Input
						label="Provincia"
						bind:value={region}
						placeholder="Ej.: Tucumán"
						list="provincias-zona"
						autocomplete="off"
					/>
				</div>
			{/if}
			{#if needsDate}
				<div>
					<Input label="Fecha" type="date" bind:value={dateText} />
				</div>
			{/if}
			{#if needsPlace}
				<div>
					<Input
						label="Lugar"
						bind:value={lugar}
						placeholder="Ej.: Plaza Independencia"
						autocomplete="off"
					/>
				</div>
			{/if}
		</div>
		{#if needsZone}
			<datalist id="paises-zona">
				{#each PAISES as p (p.nombre)}
					<option value={p.nombre}></option>
				{/each}
			</datalist>
			<datalist id="provincias-zona">
				{#each PROVINCIAS_AR as p (p)}
					<option value={p}></option>
				{/each}
			</datalist>
		{/if}
	{/if}

	<!-- 5 · Publicar: un solo botón -->
	{#if errorMsg}
		<p class="border border-danger bg-danger-soft px-3 py-2 text-body font-semibold text-danger" role="alert">{errorMsg}</p>
	{/if}
	<div class="border-t border-ink-200 pt-4">
		<Botonera
			varianteCancelar="ghost"
			oncancelar={onCancel}
			deshabilitarCancelar={publishAction.getPending()}
			confirmar={publishAction.getPending() ? (mode === 'editar' ? 'Guardando…' : 'Publicando…') : mode === 'editar' ? 'Guardar cambios' : 'Publicar'}
			tipoConfirmar="submit"
			cargando={publishAction.getPending()}
			deshabilitado={!listo()}
			tituloConfirmar={!listo() ? 'Escribí algo o agregá una foto' : mode === 'editar' ? 'Guardar cambios' : 'Publicar'}
		/>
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

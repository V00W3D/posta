<script lang="ts">
	/**
	 * @component PostForm
	 * @description Alta/edición de postas: estado + submit; secciones en
	 *              PostFormContent (01) y PostFormStyle (02-04).
	 *              En mode editar precarga `initial` y hace PATCH.
	 *              Emite `onChange` para la preview viva y persiste el
	 *              borrador local (solo alta, con `borradorKey`).
	 *
	 * @prop {(posta: Posta) => void} onCreated - Callback al crear exitosamente.
	 * @prop {() => void} onCancel - Callback para cancelar y cerrar.
	 */

	import { createAction } from '$lib/core/async.svelte';
	import { postsApi, plantillasApi } from '$lib/features/posts/api';
	import { nuevaKey } from '$lib/features/posts/idempotencia';
	import {
		DEFAULT_RULE,
		RULES,
		STYLE_DEFAULT,
		toPostInput,
		validarVenta,
		validarPlantilla,
		type TemplateItem,
		type Post,
		type PostFormState,
		type PostBorder,
		type PostTexture,
		type PostFont,
		type PostInk,
		type ResolutionRule
	} from '$lib/domain/post';
	import { categorias } from '$lib/stores/categories.svelte';
	import { http } from '$lib/core/http';
	import { toast } from '$lib/stores/toast.svelte';
	import {
		validateTitulo,
		validateCuerpo,
		validateCoords,
		validateFoto
	} from '$lib/utils/validation';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import PostFormContent from '$lib/features/posts/PostFormContent.svelte';
	import PostFormStyle from '$lib/features/posts/PostFormStyle.svelte';
	import { onMount } from 'svelte';
	import { keyBorrador, guardarBorrador, leerBorrador, limpiarBorrador } from '$lib/features/posts/borrador';
	import {
		defaultVisibilidad,
		validarVisibilidad,
		type VisibilidadPosta
	} from '$lib/features/posts/visibility';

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
		/** Vista previa viva: se emite ante cada cambio del formulario. */
		onChange?: (vista: Post) => void;
		/** Aviso de validación fallida (la página marca el paso y enfoca). */
		onInvalid?: (mensaje: string) => void;
		/** Clave de borrador local (solo alta); sin clave no se persiste nada. */
		borradorKey?: string | null;
		/** Avisa si hay cambios sin guardar (para confirmar al salir). */
		onModified?: (sucio: boolean) => void;
		/** Último guardado del borrador (para "Borrador guardado hace…"). */
		onSaved?: (en: number) => void;
		/** Grupo fijo (UI-15): precarga el slug y lo muestra fijo en vez del input. */
		groupFixed?: string | null;
	};

	let { onCreated, onCancel, mode = 'crear', initial = null, onEdited, onChange, onInvalid, borradorKey = null, onModified, onSaved, groupFixed = null }: Props = $props();

	let category = $state('');
	let title = $state('');
	let body = $state('');
	let label = $state('');
	let photo = $state('');
	let zone = $state('');
	let lat = $state<number | null>(null);
	let lng = $state<number | null>(null);
	let regla: ResolutionRule = $state(DEFAULT_RULE);
	let groupSlug = $state('');
	let visibilidad: VisibilidadPosta = $state('publica');
	let borde: PostBorder = $state(STYLE_DEFAULT.borde);
	let intensidad: 1 | 2 | 3 = $state(STYLE_DEFAULT.intensidad);
	let textura: PostTexture = $state(STYLE_DEFAULT.textura);
	let fuente: PostFont = $state(STYLE_DEFAULT.fuente);
	let tinta: PostInk = $state(STYLE_DEFAULT.tinta);

	let flexPrecio = $state(false);
	// Template de la categoría elegida (campos extra del alta).
	let esquema: TemplateItem[] = $state([]);
	let extras: Record<string, string> = $state({});
	// Estado de verificación del punto (lo expone LocationPicker).
	// Sin punto (lat/lng null) se puede publicar: la ubicación es opcional.
	// Solo se bloquea un punto verificado como fuera del área o con error.
	let zoneStatus: 'idle' | 'loading' | 'inside' | 'outside' | 'error' = $state('idle');

	// Propósito: cargar el catálogo fuera de la fase de render; al llegar,
	// fijar la categoría initial y traer su plantilla. Todo explícito
	// (onMount + onchange del select): este formulario no usa $effect
	// para cargar datos.
	// Propósito: el botón "Guardar borrador" de la página fuerza el guardado
	// aunque no haya cambios desde el último autosave.
	const guardarYa = () => {
		if (mode !== 'crear' || !borradorKey) return;
		const snap = guardarBorrador(borradorKey, {
			categoria: category,
			titulo: title,
			cuerpo: body,
			etiqueta: label,
			foto: photo,
			zona: zone,
			groupSlug
		});
		onSaved?.(snap.guardadoEn);
	}

	onMount(() => {
		if (mode === 'editar' && initial) precargar(initial);
		else if (groupFixed && !groupSlug) groupSlug = groupFixed;
		else if (mode === 'crear' && borradorKey) {
			const b = leerBorrador(borradorKey);
			if (b && (b.titulo || b.cuerpo)) {
				category = b.categoria || category;
				title = b.titulo;
				body = b.cuerpo;
				label = b.etiqueta;
				photo = b.foto;
				zone = b.zona;
				groupSlug = b.groupSlug;
			}
		}
		window.addEventListener('posta-guardar-borrador', guardarYa);
		if (mode === 'crear') {
			http
				.get<{ visibilidad_default?: unknown }>('/me/ajustes')
				.then((a) => {
					if (visibilidad === 'publica') visibilidad = defaultVisibilidad(a);
				})
				.catch(() => {});
		}
		void categorias.load().then(() => {
			if (!category && categorias.getList().length > 0) {
				category = mode === 'editar' && initial ? initial.categoria : categorias.getList()[0].slug;
				void cargarPlantilla(category);
			} else if (category) {
				void cargarPlantilla(category);
			}
		});
		return () => window.removeEventListener('posta-guardar-borrador', guardarYa);
	});

	// Propósito: precarga el formulario con la posta a editar (extras desde items).
	const precargar = (p: Post) => {
		category = p.categoria;
		title = p.titulo;
		body = p.cuerpo ?? '';
		label = p.tag ?? '';
		photo = p.foto ?? '';
		zone = p.zone ?? '';
		lat = p.lat;
		lng = p.lng;
		regla = p.regla_resolucion;
		groupSlug = p.grupo_slug ?? '';
		visibilidad = (p.visibilidad as VisibilidadPosta) ?? 'publica';
		flexPrecio = p.flex_price ?? false;
		borde = p.estilo?.borde ?? STYLE_DEFAULT.borde;
		intensidad = p.estilo?.intensidad ?? STYLE_DEFAULT.intensidad;
		textura = p.estilo?.textura ?? STYLE_DEFAULT.textura;
		fuente = p.estilo?.fuente ?? STYLE_DEFAULT.fuente;
		tinta = p.estilo?.tinta ?? STYLE_DEFAULT.tinta;
		const ex: Record<string, string> = {};
		for (const it of p.items ?? []) {
			const d = it.data as Record<string, unknown>;
			if (typeof d['key'] === 'string' && typeof d['value'] === 'string') ex[d['key'] as string] = d['value'] as string;
			if (typeof d['key'] === 'string' && typeof d['url'] === 'string') ex[d['key'] as string] = d['url'] as string;
		}
		extras = ex;
	}

	// Propósito: vista previa viva (<100ms, derivada síncrona sin red).
	// Emite una Posta sintética con lo que el usuario lleva escrito.
	// Además persiste el borrador (solo alta) e informa suciedad.
	let primerCambio = $state(true);
	$effect(() => {
		const sucio =
			title.trim() !== '' ||
			body.trim() !== '' ||
			label.trim() !== '' ||
			photo.trim() !== '' ||
			zone.trim() !== '' ||
			groupSlug.trim() !== '' ||
			lat !== null ||
			lng !== null;
		onModified?.(sucio);
		if (!onChange && !borradorKey) return;
		const view: Post = {
			id: initial?.id ?? 'preview',
			author_id: initial?.author_id ?? '',
			author_username: initial?.author_username ?? 'vos',
			categoria: category,
			titulo: title || 'Título del papelito',
			cuerpo: body,
			tag: label || null,
			foto: photo.trim() || (extras.foto ?? '').trim() || null,
			lat,
			lng,
			zone: zone || null,
			regla_resolucion: regla,
			resolved: false,
			created_at: initial?.created_at ?? new Date().toISOString(),
			updated_at: initial?.updated_at ?? new Date().toISOString(),
			editada: false,
			expires_at: null,
			items: [],
			estilo: { borde, intensidad, textura, fuente, tinta },
			visibilidad,
			precio: (extras.precio ?? '').trim() || null,
			lugar: zone || null
		};
		if (primerCambio) {
			primerCambio = false;
		} else if (borradorKey && mode === 'crear' && sucio) {
			const snap = guardarBorrador(borradorKey, {
				categoria: category,
				titulo: title,
				cuerpo: body,
				etiqueta: label,
				foto: photo,
				zona: zone,
				groupSlug
			});
			onSaved?.(snap.guardadoEn);
		}
		onChange?.(view);
	});

	// Propósito: trae la plantilla al elegir categoría. La caché es un
	// objeto plano (no necesita reactividad: solo `esquema` se muestra).
	const templates: Record<string, TemplateItem[]> = {};
	const cargarPlantilla = async (slug: string): Promise<void> => {
		const hit = templates[slug];
		if (hit) {
			esquema = hit;
			extras = {};
			return;
		}
		esquema = [];
		extras = {};
		try {
			const pl = await plantillasApi.byCategory(slug);
			if (category !== slug) return;
			const items = pl.esquema ?? [];
			templates[slug] = items;
			esquema = items;
		} catch {
			if (category === slug) {
				esquema = [];
			}
		}
	}

	/** Opciones del select de categorías (desde el store). */
	const opcionesCategoria = $derived(categorias.getList().map((c) => ({ value: c.slug, label: c.label_es })));

	/** Opciones del select de reglas (valor + label + hint del dominio). */
	const opcionesRegla = RULES.map((r) => ({
		value: r.value,
		label: `${r.label} — ${r.hint}`
	}));

	const publishAction = createAction(
		async (state: PostFormState, key: string) => {
			if (mode === 'editar' && initial) return postsApi.editar(initial.id, toPostInput(state, esquema) as unknown as Record<string, unknown>);
			return postsApi.crear(toPostInput(state, esquema), key);
		},
		{
			fallback: 'Error inesperado al publicar',
			onDone: (post) => {
				keyIntento = null;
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
	// Clave del intento vigente: se genera al primer submit válido, se
	// conserva en reintentos del mismo intento y se renueva tras el éxito.
	let keyIntento: string | null = $state(null);

	/** Cambio de categoría desde la sección Contenido. */
	const alElegirCategoria = (v: string) => {
		category = v;
		void cargarPlantilla(v);
	}

	const falla = (mensaje: string) => {
		toast.show('error', mensaje);
		onInvalid?.(mensaje);
	}

	const publish = (event: SubmitEvent) => {
		event.preventDefault();
		// Foto de la plantilla: si el fijo está vacío, se hereda.
		const templatePhoto = (extras.foto ?? '').trim();
		if (!photo.trim() && templatePhoto) photo = templatePhoto;
		if (categorias.getList().length === 0) {
			falla('Todavía no hay categorías: reintentá en un momento');
			return;
		}
		if (!category) {
			falla('Elegí una categoría');
			return;
		}
		const invalido =
			validateTitulo(title) ??
			validateCuerpo(body) ??
			validateFoto(photo) ??
			validateCoords(lat, lng);
		if (invalido) {
			falla(invalido);
			return;
		}
		const status: PostFormState = {
			categoria: category,
			titulo: title,
			cuerpo: body,
			etiqueta: label,
			foto: photo,
			zona: zone,
			lat,
			lng,
			regla,
			grupo_slug: groupSlug.trim(),
			visibilidad,
			flexPrecio,
			extras,
			estilo: { borde, intensidad, textura, fuente, tinta }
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
		const faltaVisibilidad = validarVisibilidad(visibilidad, groupSlug);
		if (faltaVisibilidad) {
			falla(faltaVisibilidad);
			return;
		}
		// Ubicación opcional: solo un punto fuera del área o sin verificar bloquea.
		if (lat !== null && lng !== null && zoneStatus === 'outside') {
			falla(
				'Ese punto está fuera del área verificada: elegí otro o limpiá la ubicación'
			);
			return;
		}
		if (lat !== null && lng !== null && (zoneStatus === 'error' || zoneStatus === 'loading')) {
			falla(
				'Todavía no se verificó la ubicación: esperá un momento o limpiá la ubicación'
			);
			return;
		}
		// Tag/zona sin máximos en ninguna fuente: no se inventan.
		publishAction.run(status, (keyIntento ??= nuevaKey()));
	}
</script>

<form id="posta-form" onsubmit={publish}>
	<PostFormContent
		bind:category={category}
		bind:title
		bind:body={body}
		bind:label
		bind:photo={photo}
		bind:zone={zone}
		bind:groupSlug
		bind:flexPrecio
		bind:extras
		{esquema}
		{opcionesCategoria}
		onCategory={alElegirCategoria}
		{groupFixed}
	/>

	<PostFormStyle
		bind:lat
		bind:lng
		bind:zoneStatus
		bind:regla
		bind:borde
		bind:textura
		bind:fuente
		bind:tinta
		bind:intensidad
		{title}
		{opcionesRegla}
		bind:visibilidad
		tengoGrupo={(groupFixed ?? groupSlug).trim() !== ''}
	/>

	<!-- Actiones -->
	<div class="mt-6 flex justify-end gap-2 border-t border-ink-200 pt-5">
		<Button variant="secondary" onclick={onCancel} disabled={publishAction.getPending()}>Cancelar</Button>
		<Button variant="brand" type="submit" loading={publishAction.getPending()}>
			{publishAction.getPending() ? (mode === 'editar' ? 'Guardando…' : 'Publicando…') : mode === 'editar' ? 'Guardar cambios' : 'Publicar'}
		</Button>
	</div>
</form>

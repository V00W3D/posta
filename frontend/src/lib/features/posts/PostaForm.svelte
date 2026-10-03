<script lang="ts">
	/**
	 * @component PostaForm
	 * @description Alta/edición de postas: estado + submit; secciones en
	 *              PostaFormContenido (01) y PostaFormEstilo (02-04).
	 *              En modo editar precarga `inicial` y hace PATCH.
	 *              Emite `oncambio` para la preview viva y persiste el
	 *              borrador local (solo alta, con `borradorKey`).
	 *
	 * @prop {(posta: Posta) => void} oncreated - Callback al crear exitosamente.
	 * @prop {() => void} oncancel - Callback para cancelar y cerrar.
	 */

	import { createAction } from '$lib/core/async.svelte';
	import { postasApi, plantillasApi } from '$lib/features/posts/api';
	import { nuevaClave } from '$lib/features/posts/idempotencia';
	import {
		DEFAULT_RULE,
		RULES,
		STYLE_DEFAULT,
		toPostaInput,
		validarVenta,
		validarPlantilla,
		type TemplateItem,
		type Post,
		type PostaFormState,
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
	import PostaFormContenido from '$lib/features/posts/PostaFormContenido.svelte';
	import PostaFormEstilo from '$lib/features/posts/PostaFormEstilo.svelte';
	import { onMount } from 'svelte';
	import { claveBorrador, guardarBorrador, leerBorrador, limpiarBorrador } from '$lib/features/posts/borrador';
	import {
		defaultVisibilidad,
		validarVisibilidad,
		type VisibilidadPosta
	} from '$lib/features/posts/visibility';

	type Props = {
		/** Callback al crear la posta exitosamente. */
		oncreated: (posta: Post) => void;
		/** Callback para cancelar y cerrar el formulario. */
		oncancel: () => void;
		/** 'crear' publica, 'editar' hace PATCH (requiere `inicial.id`). */
		modo?: 'crear' | 'editar';
		/** Posta a editar (solo en modo editar; precarga el formulario). */
		inicial?: Post | null;
		/** Callback al guardar cambios en modo editar. */
		oneditado?: (posta: Post) => void;
		/** Vista previa viva: se emite ante cada cambio del formulario. */
		oncambio?: (vista: Post) => void;
		/** Aviso de validación fallida (la página marca el paso y enfoca). */
		oninvalido?: (mensaje: string) => void;
		/** Clave de borrador local (solo alta); sin clave no se persiste nada. */
		borradorKey?: string | null;
		/** Avisa si hay cambios sin guardar (para confirmar al salir). */
		onmodificado?: (sucio: boolean) => void;
		/** Último guardado del borrador (para "Borrador guardado hace…"). */
		onguardado?: (en: number) => void;
		/** Grupo fijo (UI-15): precarga el slug y lo muestra fijo en vez del input. */
		grupoFijo?: string | null;
	};

	let { oncreated, oncancel, modo = 'crear', inicial = null, oneditado, oncambio, oninvalido, borradorKey = null, onmodificado, onguardado, grupoFijo = null }: Props = $props();

	let categoria = $state('');
	let titulo = $state('');
	let cuerpo = $state('');
	let etiqueta = $state('');
	let foto = $state('');
	let zona = $state('');
	let lat = $state<number | null>(null);
	let lng = $state<number | null>(null);
	let regla: ResolutionRule = $state(DEFAULT_RULE);
	let grupoSlug = $state('');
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
	// fijar la categoría inicial y traer su plantilla. Todo explícito
	// (onMount + onchange del select): este formulario no usa $effect
	// para cargar datos.
	// Propósito: el botón "Guardar borrador" de la página fuerza el guardado
	// aunque no haya cambios desde el último autosave.
	const guardarYa = () => {
		if (modo !== 'crear' || !borradorKey) return;
		const snap = guardarBorrador(borradorKey, {
			categoria,
			titulo,
			cuerpo,
			etiqueta,
			foto,
			zona,
			grupoSlug
		});
		onguardado?.(snap.guardadoEn);
	}

	onMount(() => {
		if (modo === 'editar' && inicial) precargar(inicial);
		else if (grupoFijo && !grupoSlug) grupoSlug = grupoFijo;
		else if (modo === 'crear' && borradorKey) {
			const b = leerBorrador(borradorKey);
			if (b && (b.titulo || b.cuerpo)) {
				categoria = b.categoria || categoria;
				titulo = b.titulo;
				cuerpo = b.cuerpo;
				etiqueta = b.etiqueta;
				foto = b.foto;
				zona = b.zona;
				grupoSlug = b.grupoSlug;
			}
		}
		window.addEventListener('posta-guardar-borrador', guardarYa);
		if (modo === 'crear') {
			http
				.get<{ visibilidad_default?: unknown }>('/me/ajustes')
				.then((a) => {
					if (visibilidad === 'publica') visibilidad = defaultVisibilidad(a);
				})
				.catch(() => {});
		}
		void categorias.load().then(() => {
			if (!categoria && categorias.getList().length > 0) {
				categoria = modo === 'editar' && inicial ? inicial.categoria : categorias.getList()[0].slug;
				void cargarPlantilla(categoria);
			} else if (categoria) {
				void cargarPlantilla(categoria);
			}
		});
		return () => window.removeEventListener('posta-guardar-borrador', guardarYa);
	});

	// Propósito: precarga el formulario con la posta a editar (extras desde items).
	const precargar = (p: Post) => {
		categoria = p.categoria;
		titulo = p.titulo;
		cuerpo = p.cuerpo ?? '';
		etiqueta = p.tag ?? '';
		foto = p.foto ?? '';
		zona = p.zone ?? '';
		lat = p.lat;
		lng = p.lng;
		regla = p.regla_resolucion;
		grupoSlug = p.grupo_slug ?? '';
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
			titulo.trim() !== '' ||
			cuerpo.trim() !== '' ||
			etiqueta.trim() !== '' ||
			foto.trim() !== '' ||
			zona.trim() !== '' ||
			grupoSlug.trim() !== '' ||
			lat !== null ||
			lng !== null;
		onmodificado?.(sucio);
		if (!oncambio && !borradorKey) return;
		const view: Post = {
			id: inicial?.id ?? 'preview',
			author_id: inicial?.author_id ?? '',
			author_username: inicial?.author_username ?? 'vos',
			categoria,
			titulo: titulo || 'Título del papelito',
			cuerpo,
			tag: etiqueta || null,
			foto: foto.trim() || (extras.foto ?? '').trim() || null,
			lat,
			lng,
			zone: zona || null,
			regla_resolucion: regla,
			resolved: false,
			created_at: inicial?.created_at ?? new Date().toISOString(),
			updated_at: inicial?.updated_at ?? new Date().toISOString(),
			editada: false,
			expires_at: null,
			items: [],
			estilo: { borde, intensidad, textura, fuente, tinta },
			visibilidad,
			precio: (extras.precio ?? '').trim() || null,
			lugar: zona || null
		};
		if (primerCambio) {
			primerCambio = false;
		} else if (borradorKey && modo === 'crear' && sucio) {
			const snap = guardarBorrador(borradorKey, {
				categoria,
				titulo,
				cuerpo,
				etiqueta,
				foto,
				zona,
				grupoSlug
			});
			onguardado?.(snap.guardadoEn);
		}
		oncambio?.(view);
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
			const pl = await plantillasApi.porCategoria(slug);
			if (categoria !== slug) return;
			const items = pl.esquema ?? [];
			templates[slug] = items;
			esquema = items;
		} catch {
			if (categoria === slug) {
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
		async (state: PostaFormState, clave: string) => {
			if (modo === 'editar' && inicial) return postasApi.editar(inicial.id, toPostaInput(state, esquema) as unknown as Record<string, unknown>);
			return postasApi.crear(toPostaInput(state, esquema), clave);
		},
		{
			fallback: 'Error inesperado al publicar',
			onDone: (posta) => {
				claveIntento = null;
				if (modo === 'editar') {
					toast.show('success', '¡Cambios guardados!');
					oneditado?.(posta);
				} else {
					toast.show('success', '¡Posta publicada!');
					if (borradorKey) limpiarBorrador(borradorKey);
					oncreated(posta);
				}
			}
		}
	);
	// Clave del intento vigente: se genera al primer submit válido, se
	// conserva en reintentos del mismo intento y se renueva tras el éxito.
	let claveIntento: string | null = $state(null);

	/** Cambio de categoría desde la sección Contenido. */
	const alElegirCategoria = (v: string) => {
		categoria = v;
		void cargarPlantilla(v);
	}

	const falla = (mensaje: string) => {
		toast.show('error', mensaje);
		oninvalido?.(mensaje);
	}

	const publish = (event: SubmitEvent) => {
		event.preventDefault();
		// Foto de la plantilla: si el fijo está vacío, se hereda.
		const templatePhoto = (extras.foto ?? '').trim();
		if (!foto.trim() && templatePhoto) foto = templatePhoto;
		if (categorias.getList().length === 0) {
			falla('Todavía no hay categorías: reintentá en un momento');
			return;
		}
		if (!categoria) {
			falla('Elegí una categoría');
			return;
		}
		const invalido =
			validateTitulo(titulo) ??
			validateCuerpo(cuerpo) ??
			validateFoto(foto) ??
			validateCoords(lat, lng);
		if (invalido) {
			falla(invalido);
			return;
		}
		const status: PostaFormState = {
			categoria,
			titulo,
			cuerpo,
			etiqueta,
			foto,
			zona,
			lat,
			lng,
			regla,
			grupo_slug: grupoSlug.trim(),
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
		const faltaVisibilidad = validarVisibilidad(visibilidad, grupoSlug);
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
		publishAction.run(status, (claveIntento ??= nuevaClave()));
	}
</script>

<form id="posta-form" onsubmit={publish}>
	<PostaFormContenido
		bind:categoria
		bind:titulo
		bind:cuerpo
		bind:etiqueta
		bind:foto
		bind:zona
		bind:grupoSlug
		bind:flexPrecio
		bind:extras
		{esquema}
		{opcionesCategoria}
		oncategoria={alElegirCategoria}
		{grupoFijo}
	/>

	<PostaFormEstilo
		bind:lat
		bind:lng
		bind:zoneStatus
		bind:regla
		bind:borde
		bind:textura
		bind:fuente
		bind:tinta
		bind:intensidad
		{titulo}
		{opcionesRegla}
		bind:visibilidad
		tengoGrupo={(grupoFijo ?? grupoSlug).trim() !== ''}
	/>

	<!-- Acciones -->
	<div class="mt-6 flex justify-end gap-2 border-t border-ink-200 pt-5">
		<Button variant="secondary" onclick={oncancel} disabled={publishAction.getPending()}>Cancelar</Button>
		<Button variant="brand" type="submit" loading={publishAction.getPending()}>
			{publishAction.getPending() ? (modo === 'editar' ? 'Guardando…' : 'Publicando…') : modo === 'editar' ? 'Guardar cambios' : 'Publicar'}
		</Button>
	</div>
</form>

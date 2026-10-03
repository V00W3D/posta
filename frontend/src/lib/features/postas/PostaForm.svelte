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
	import { postasApi, plantillasApi } from '$lib/features/postas/api';
	import { nuevaClave } from '$lib/features/postas/idempotencia';
	import {
		REGLA_DEFAULT,
		REGLAS,
		ESTILO_DEFAULT,
		toPostaInput,
		validarVenta,
		validarPlantilla,
		type PlantillaItem,
		type Posta,
		type PostaFormState,
		type PostaBorde,
		type PostaTextura,
		type PostaFuente,
		type PostaTinta,
		type ReglaResolucion
	} from '$lib/domain/posta';
	import { categorias } from '$lib/stores/categorias.svelte';
	import { http } from '$lib/core/http';
	import { toast } from '$lib/stores/toast.svelte';
	import {
		validateTitulo,
		validateCuerpo,
		validateCoords,
		validateFoto
	} from '$lib/utils/validation';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import PostaFormContenido from '$lib/features/postas/PostaFormContenido.svelte';
	import PostaFormEstilo from '$lib/features/postas/PostaFormEstilo.svelte';
	import { onMount } from 'svelte';
	import { claveBorrador, guardarBorrador, leerBorrador, limpiarBorrador } from '$lib/features/postas/borrador';
	import {
		defaultVisibilidad,
		validarVisibilidad,
		type VisibilidadPosta
	} from '$lib/features/postas/visibilidad';

	type Props = {
		/** Callback al crear la posta exitosamente. */
		oncreated: (posta: Posta) => void;
		/** Callback para cancelar y cerrar el formulario. */
		oncancel: () => void;
		/** 'crear' publica, 'editar' hace PATCH (requiere `inicial.id`). */
		modo?: 'crear' | 'editar';
		/** Posta a editar (solo en modo editar; precarga el formulario). */
		inicial?: Posta | null;
		/** Callback al guardar cambios en modo editar. */
		oneditado?: (posta: Posta) => void;
		/** Vista previa viva: se emite ante cada cambio del formulario. */
		oncambio?: (vista: Posta) => void;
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
	let regla: ReglaResolucion = $state(REGLA_DEFAULT);
	let grupoSlug = $state('');
	let visibilidad: VisibilidadPosta = $state('publica');
	let borde: PostaBorde = $state(ESTILO_DEFAULT.borde);
	let intensidad: 1 | 2 | 3 = $state(ESTILO_DEFAULT.intensidad);
	let textura: PostaTextura = $state(ESTILO_DEFAULT.textura);
	let fuente: PostaFuente = $state(ESTILO_DEFAULT.fuente);
	let tinta: PostaTinta = $state(ESTILO_DEFAULT.tinta);

	let flexPrecio = $state(false);
	// Plantilla de la categoría elegida (campos extra del alta).
	let esquema: PlantillaItem[] = $state([]);
	let extras: Record<string, string> = $state({});
	// Estado de verificación del punto (lo expone LocationPicker).
	// Sin punto (lat/lng null) se puede publicar: la ubicación es opcional.
	// Solo se bloquea un punto verificado como fuera del área o con error.
	let zonaEstado: 'idle' | 'loading' | 'inside' | 'outside' | 'error' = $state('idle');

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
	const precargar = (p: Posta) => {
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
		borde = p.estilo?.borde ?? ESTILO_DEFAULT.borde;
		intensidad = p.estilo?.intensidad ?? ESTILO_DEFAULT.intensidad;
		textura = p.estilo?.textura ?? ESTILO_DEFAULT.textura;
		fuente = p.estilo?.fuente ?? ESTILO_DEFAULT.fuente;
		tinta = p.estilo?.tinta ?? ESTILO_DEFAULT.tinta;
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
		const vista: Posta = {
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
		oncambio?.(vista);
	});

	// Propósito: trae la plantilla al elegir categoría. La caché es un
	// objeto plano (no necesita reactividad: solo `esquema` se muestra).
	const plantillas: Record<string, PlantillaItem[]> = {};
	const cargarPlantilla = async (slug: string): Promise<void> => {
		const hit = plantillas[slug];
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
			plantillas[slug] = items;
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
	const opcionesRegla = REGLAS.map((r) => ({
		value: r.value,
		label: `${r.label} — ${r.hint}`
	}));

	const publicar = createAction(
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
		const fotoPlantilla = (extras.foto ?? '').trim();
		if (!foto.trim() && fotoPlantilla) foto = fotoPlantilla;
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
		const estado: PostaFormState = {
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
		const faltaPlantilla = validarPlantilla(estado, esquema);
		if (faltaPlantilla) {
			falla(faltaPlantilla);
			return;
		}
		const faltaVenta = validarVenta(estado);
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
		if (lat !== null && lng !== null && zonaEstado === 'outside') {
			falla(
				'Ese punto está fuera del área verificada: elegí otro o limpiá la ubicación'
			);
			return;
		}
		if (lat !== null && lng !== null && (zonaEstado === 'error' || zonaEstado === 'loading')) {
			falla(
				'Todavía no se verificó la ubicación: esperá un momento o limpiá la ubicación'
			);
			return;
		}
		// Tag/zona sin máximos en ninguna fuente: no se inventan.
		publicar.run(estado, (claveIntento ??= nuevaClave()));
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
		bind:zonaEstado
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
		<Button variant="secondary" onclick={oncancel} disabled={publicar.getPending()}>Cancelar</Button>
		<Button variant="brand" type="submit" loading={publicar.getPending()}>
			{publicar.getPending() ? (modo === 'editar' ? 'Guardando…' : 'Publicando…') : modo === 'editar' ? 'Guardar cambios' : 'Publicar'}
		</Button>
	</div>
</form>

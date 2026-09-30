<script lang="ts">
	/**
	 * @component PostaForm
	 * @description Alta de postas: estado + submit; secciones en
	 *              PostaFormContenido (01) y PostaFormEstilo (02-04).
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

	interface Props {
		/** Callback al crear la posta exitosamente. */
		oncreated: (posta: Posta) => void;
		/** Callback para cancelar y cerrar el formulario. */
		oncancel: () => void;
	}

	let { oncreated, oncancel }: Props = $props();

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
	onMount(() => {
		void categorias.load().then(() => {
			if (!categoria && categorias.list.length > 0) {
				categoria = categorias.list[0].slug;
				void cargarPlantilla(categoria);
			}
		});
	});

	// Propósito: trae la plantilla al elegir categoría. La caché es un
	// objeto plano (no necesita reactividad: solo `esquema` se muestra).
	const plantillas: Record<string, PlantillaItem[]> = {};
	async function cargarPlantilla(slug: string): Promise<void> {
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
	const opcionesCategoria = $derived(categorias.list.map((c) => ({ value: c.slug, label: c.label_es })));

	/** Opciones del select de reglas (valor + label + hint del dominio). */
	const opcionesRegla = REGLAS.map((r) => ({
		value: r.value,
		label: `${r.label} — ${r.hint}`
	}));

	const publicar = createAction(
		async (state: PostaFormState, clave: string) =>
			postasApi.crear(toPostaInput(state, esquema), clave),
		{
			ok: '¡Posta publicada!',
			fallback: 'Error inesperado al publicar',
			onDone: (posta) => {
				claveIntento = null;
				oncreated(posta);
			}
		}
	);
	// Clave del intento vigente: se genera al primer submit válido, se
	// conserva en reintentos del mismo intento y se renueva tras el éxito.
	let claveIntento: string | null = $state(null);

	/** Cambio de categoría desde la sección Contenido. */
	function alElegirCategoria(v: string) {
		categoria = v;
		void cargarPlantilla(v);
	}

	function publish(event: SubmitEvent) {
		event.preventDefault();
		// Foto de la plantilla: si el fijo está vacío, se hereda.
		const fotoPlantilla = (extras.foto ?? '').trim();
		if (!foto.trim() && fotoPlantilla) foto = fotoPlantilla;
		if (categorias.list.length === 0) {
			toast.show('error', 'Todavía no hay categorías: reintentá en un momento');
			return;
		}
		if (!categoria) {
			toast.show('error', 'Elegí una categoría');
			return;
		}
		const invalido =
			validateTitulo(titulo) ??
			validateCuerpo(cuerpo) ??
			validateFoto(foto) ??
			validateCoords(lat, lng);
		if (invalido) {
			toast.show('error', invalido);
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
			flexPrecio,
			extras,
			estilo: { borde, intensidad, textura, fuente, tinta }
		};
		const faltaPlantilla = validarPlantilla(estado, esquema);
		if (faltaPlantilla) {
			toast.show('error', faltaPlantilla);
			return;
		}
		const faltaVenta = validarVenta(estado);
		if (faltaVenta) {
			toast.show('error', faltaVenta);
			return;
		}
		// Ubicación opcional: solo un punto fuera del área o sin verificar bloquea.
		if (lat !== null && lng !== null && zonaEstado === 'outside') {
			toast.show(
				'error',
				'Ese punto está fuera del área verificada: elegí otro o limpiá la ubicación'
			);
			return;
		}
		if (lat !== null && lng !== null && (zonaEstado === 'error' || zonaEstado === 'loading')) {
			toast.show(
				'error',
				'Todavía no se verificó la ubicación: esperá un momento o limpiá la ubicación'
			);
			return;
		}
		// Tag/zona sin máximos en ninguna fuente: no se inventan.
		publicar.run(estado, (claveIntento ??= nuevaClave()));
	}
</script>

<form onsubmit={publish}>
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
	/>

	<!-- Acciones -->
	<div class="mt-6 flex justify-end gap-2 border-t border-ink-200 pt-5">
		<Button variant="secondary" onclick={oncancel} disabled={publicar.pending}>Cancelar</Button>
		<Button variant="brand" type="submit" loading={publicar.pending}>
			{publicar.pending ? 'Publicando…' : 'Publicar'}
		</Button>
	</div>
</form>

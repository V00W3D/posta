<script lang="ts">
	/**
	 * @component PostaForm
	 * @description Formulario de alta — recolecta los campos de una posta nueva
	 *              y la publica. Estado con nombres de la API, secciones con
	 *              kickers (dossier), primitives del design system,
	 *              LocationPicker y feedback vía Toast. El payload se arma con
	 *              `toPostaInput` (puro y testeable) más la plantilla de la
	 *              categoría (`GET /plantillas/:categoria`): la venta (`venta_oferta`) exige foto y zona escrita o punto (espejo del 400); los renglones
	 *              attribute/image/url/date se editan como Inputs y location
	 *              se autocompleta con el punto elegido. La ubicación es opcional:
	 *              sin punto se publica igual; con punto solo se publica si
	 *              está dentro del área (outside/error/loading lo bloquean).
	 *
	 * @prop {(posta: Posta) => void} oncreated - Callback al crear exitosamente.
	 * @prop {() => void} oncancel - Callback para cancelar y cerrar.
	 */

	import { createAction } from '$lib/core/async.svelte';
	import { postasApi, plantillasApi } from '$lib/features/postas/api';
	import { nuevaClave } from '$lib/features/postas/idempotencia';
	import {
		POSTA_LIMITS,
		MONEDAS,
		REGLA_DEFAULT,
		REGLAS,
		BORDES,
		TEXTURAS,
		FUENTES_ESTILO,
		TINTAS,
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
	import Input from '$lib/design-system/primitives/Input.svelte';
	import Select from '$lib/design-system/primitives/Select.svelte';
	import Textarea from '$lib/design-system/primitives/Textarea.svelte';
	import LocationPicker from '$lib/features/postas/LocationPicker.svelte';
	import PostaPapelPreview from '$lib/features/postas/PostaPapelPreview.svelte';
	import SubirFoto from '$lib/features/medios/SubirFoto.svelte';
	import { ChevronRight, ChevronDown } from '@lucide/svelte';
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
	let mostrarUbicacion = $state(false);
	let flexPrecio = $state(false);
	// Plantilla de la categoría elegida (campos extra del alta).
	let esquema: PlantillaItem[] = $state([]);
	/** Espejo numérico para el `{#if}`: ver nota en la plantilla. */
	let nEsquema = $state(0);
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
			nEsquema = hit.length;
			extras = {};
			return;
		}
		esquema = [];
		nEsquema = 0;
		extras = {};
		try {
			const pl = await plantillasApi.porCategoria(slug);
			if (categoria !== slug) return;
			const items = pl.esquema ?? [];
			plantillas[slug] = items;
			esquema = items;
			nEsquema = items.length;
		} catch {
			if (categoria === slug) {
				esquema = [];
				nEsquema = 0;
			}
		}
	}

	/** Opciones del select de categorías (desde el store). */
	const opcionesCategoria = $derived(
		categorias.list.map((c) => ({ value: c.slug, label: c.label_es }))
	);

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

	/** Tipo de input HTML según el kind de la plantilla. */
	function tipoCampo(kind: string): string {
		if (kind === 'date') return 'datetime-local';
		if (kind === 'url' || kind === 'image') return 'url';
		return 'text';
	}

	function publish(event: SubmitEvent) {
		event.preventDefault();
		// La plantilla puede traer su propio campo foto: si el fijo está
		// vacío, se hereda (el backend exige la columna + el item).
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
		// Se publica sin ubicación (la ubicación es opcional); solo un punto
		// verificado como fuera del área o con error de red bloquea el submit.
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
		// Límites de tag/zona: no hay fuente backend/frontend que los fije
		// (POSTA_LIMITS no los define), así que solo se exige trim/no-vacío
		// implícito vía toPostaInput; no se inventan máximos nuevos.
		publicar.run(estado, (claveIntento ??= nuevaClave()));
	}
</script>

<form onsubmit={publish}>
	<!-- Sección: Contenido -->
	<p class="type-kicker mb-3">01 — Contenido</p>

	<div class="space-y-4">
		<Select
			label="Categoría"
			bind:value={categoria}
			options={opcionesCategoria}
			required
			onchange={(e) => {
				const v = (e.currentTarget as HTMLSelectElement | null)?.value ?? '';
				if (v) {
					categoria = v;
					void cargarPlantilla(v);
				}
			}}
		/>

		<Input
			label="Título"
			bind:value={titulo}
			placeholder="Ej.: Bicicleta perdida en la plaza"
			minlength={POSTA_LIMITS.titulo.min}
			maxlength={POSTA_LIMITS.titulo.max}
			required
		/>

		<Input
			label="Publicar como (grupo, opcional)"
			bind:value={grupoSlug}
			placeholder="slug-del-grupo (vacío = a mi nombre)"
		/>

		<Textarea
			label="Cuerpo (opcional)"
			bind:value={cuerpo}
			maxlength={POSTA_LIMITS.cuerpo.max}
			rows={4}
			placeholder="Contá los detalles…"
		/>

		<div class="grid grid-cols-2 gap-3">
			<Input label="Tag (opcional)" bind:value={etiqueta} placeholder="Ej.: urgente" />
			<Input label="Zona" bind:value={zona} placeholder="Ej.: Barrio Sur" />
		</div>

		<Input
			label="Foto URL (opcional, externa o propia /medios/…)"
			bind:value={foto}
			type="text"
			inputmode="url"
			placeholder="https://… o /medios/…"
		/>
		<SubirFoto value={foto} onchange={(u) => (foto = u)} />

		{#if categoria === 'venta_oferta'}
			<label class="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-body text-ink-900">
				<input type="checkbox" bind:checked={flexPrecio} class="h-5 w-5 accent-ink-900" />
				Precio charlable
			</label>
		{/if}

		{#if nEsquema > 0}
			<!-- Campos extra de la plantilla de la categoría.
				NOTA: el each va sin key y el `{#if}` mira el espejo
				numérico: con keys o con `.length` directo el bloque
				moría en silencio (verificado). -->
			<div class="space-y-4 border-t border-ink-200 pt-4">
				<p class="type-kicker">Datos de la categoría</p>
				{#each esquema as renglon}
					{#if renglon.key === 'moneda'}
						<Select
							label={renglon.label_es}
							value={extras[renglon.key] ?? ''}
							onchange={(e) => {
								extras[renglon.key] = (e.currentTarget as HTMLSelectElement | null)?.value ?? '';
							}}
							options={MONEDAS.map((m) => ({ value: m, label: m }))}
							placeholder={renglon.hint ?? ''}
							required={renglon.required}
						/>
					{:else if renglon.kind === 'location'}
						<p class="text-sm text-ink-600">
							{renglon.label_es}{renglon.required ? ' *' : ''} — se completa con el punto elegido en Ubicación:
							abrí la sección 02 y marcá el punto.
							{#if renglon.hint}<span class="block text-xs">{renglon.hint}</span>{/if}
						</p>
					{:else}
						<Input
							label={renglon.label_es}
							value={extras[renglon.key] ?? ''}
							oninput={(e) => {
								extras[renglon.key] = (e.currentTarget as HTMLInputElement | null)?.value ?? '';
							}}
							type={tipoCampo(renglon.kind)}
							inputmode={renglon.kind === 'url' || renglon.kind === 'image' ? 'url' : undefined}
							placeholder={renglon.hint ?? ''}
							required={renglon.required}
						/>
					{/if}
				{/each}
			</div>
		{/if}
	</div>

	<!-- Sección: Ubicación (colapsable) -->
	<div class="mt-6 border-t border-ink-200 pt-4">
		<button
			type="button"
			class="type-kicker flex w-full cursor-pointer items-center gap-1.5 text-ink-900 transition-colors hover:text-brand"
			onclick={() => (mostrarUbicacion = !mostrarUbicacion)}
		>
			{#if mostrarUbicacion}
				<ChevronDown size={13} />
			{:else}
				<ChevronRight size={13} />
			{/if}
			02 — Ubicación (opcional)
		</button>

		{#if mostrarUbicacion}
			<div class="mt-3 border-l-2 border-ink-200 pl-4">
				<LocationPicker bind:lat bind:lng bind:estado={zonaEstado} />
			</div>
		{/if}
	</div>

	<!-- Sección: Resolución -->
	<div class="mt-6 border-t border-ink-200 pt-4">
		<p class="type-kicker mb-3">03 — Resolución</p>
		<Select label="Cómo se resuelve" bind:value={regla} options={opcionesRegla} />
	</div>

	<!-- Sección: Estilo del papelito -->
	<div class="mt-6 border-t border-ink-200 pt-4">
		<p class="type-kicker mb-3">04 — Estilo del papelito</p>
		<div class="grid grid-cols-2 gap-3">
			<Select
				label="Borde"
				bind:value={borde}
				options={BORDES.map((b) => ({ value: b.value, label: b.label }))}
			/>
			<Select
				label="Textura"
				bind:value={textura}
				options={TEXTURAS.map((t) => ({ value: t.value, label: t.label }))}
			/>
		</div>
		<div class="mt-3 grid grid-cols-2 gap-3">
			<Select
				label="Letra"
				bind:value={fuente}
				options={FUENTES_ESTILO.map((f) => ({ value: f.value, label: f.label }))}
			/>
			<Select
				label="Tinta"
				bind:value={tinta}
				options={TINTAS.map((t) => ({ value: t.value, label: t.label }))}
			/>
		</div>
		<div class="mt-3">
			<label class="block">
				<span class="type-kicker">Intensidad — {intensidad}</span>
				<input
					type="range"
					min="1"
					max="3"
					step="1"
					bind:value={intensidad}
					class="mt-2 w-full cursor-pointer"
					aria-label="Intensidad del borde"
				/>
			</label>
		</div>
		<PostaPapelPreview {borde} {intensidad} {textura} {fuente} {tinta} {titulo} />
	</div>

	<!-- Acciones -->
	<div class="mt-6 flex justify-end gap-2 border-t border-ink-200 pt-5">
		<Button variant="secondary" onclick={oncancel} disabled={publicar.pending}>Cancelar</Button>
		<Button variant="brand" type="submit" loading={publicar.pending}>
			{publicar.pending ? 'Publicando…' : 'Publicar'}
		</Button>
	</div>
</form>

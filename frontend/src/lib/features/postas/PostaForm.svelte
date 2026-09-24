<script lang="ts">
	/**
	 * @component PostaForm
	 * @description Formulario de alta — recolecta los campos de una posta nueva
	 *              y la publica. Estado con nombres de la API, secciones con
	 *              kickers (dossier), primitives del design system,
	 *              LocationPicker y feedback vía Toast. El payload se arma con
	 *              `toPostaInput` (puro y testeable). La ubicación es opcional:
	 *              sin punto se publica igual; con punto solo se publica si
	 *              está dentro del área (outside/error/loading lo bloquean).
	 *
	 * @prop {(posta: Posta) => void} oncreated - Callback al crear exitosamente.
	 * @prop {() => void} oncancel - Callback para cancelar y cerrar.
	 */

	import { createAction } from '$lib/core/async.svelte';
	import { postasApi } from '$lib/features/postas/api';
	import {
		POSTA_LIMITS,
		REGLA_DEFAULT,
		REGLAS,
		toPostaInput,
		type Posta,
		type PostaFormState,
		type ReglaResolucion
	} from '$lib/domain/posta';
	import { categorias } from '$lib/stores/categorias.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import { validateTitulo, validateCuerpo, validateCoords, validateFoto } from '$lib/utils/validation';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import Select from '$lib/design-system/primitives/Select.svelte';
	import Textarea from '$lib/design-system/primitives/Textarea.svelte';
	import LocationPicker from '$lib/features/postas/LocationPicker.svelte';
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
	let mostrarUbicacion = $state(false);
	// Estado de verificación del punto (lo expone LocationPicker).
	// Sin punto (lat/lng null) se puede publicar: la ubicación es opcional.
	// Solo se bloquea un punto verificado como fuera del área o con error.
	let zonaEstado: 'idle' | 'loading' | 'inside' | 'outside' | 'error' = $state('idle');

	// Propósito: cargar el catálogo fuera de la fase de render.
	onMount(() => categorias.load());

	// Sin hardcodear slug: la categoría inicial es la primera del catálogo.
	$effect(() => {
		if (!categoria && categorias.list.length > 0) {
			categoria = categorias.list[0].slug;
		}
	});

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
		async (state: PostaFormState) => postasApi.crear(toPostaInput(state)),
		{
			ok: '¡Posta publicada!',
			fallback: 'Error inesperado al publicar',
			onDone: (posta) => oncreated(posta)
		}
	);

	function publish(event: SubmitEvent) {
		event.preventDefault();
		if (categorias.list.length === 0) {
			toast.show('error', 'Todavía no hay categorías: reintentá en un momento');
			return;
		}
		if (!categoria) {
			toast.show('error', 'Elegí una categoría');
			return;
		}
		const invalido =
			validateTitulo(titulo) ?? validateCuerpo(cuerpo) ?? validateFoto(foto) ?? validateCoords(lat, lng);
		if (invalido) {
			toast.show('error', invalido);
			return;
		}
		// Se publica sin ubicación (la ubicación es opcional); solo un punto
		// verificado como fuera del área o con error de red bloquea el submit.
		if (lat !== null && lng !== null && zonaEstado === 'outside') {
			toast.show('error', 'Ese punto está fuera del área verificada: elegí otro o limpiá la ubicación');
			return;
		}
		if (lat !== null && lng !== null && (zonaEstado === 'error' || zonaEstado === 'loading')) {
			toast.show('error', 'Todavía no se verificó la ubicación: esperá un momento o limpiá la ubicación');
			return;
		}
		// Límites de tag/zona: no hay fuente backend/frontend que los fije
		// (POSTA_LIMITS no los define), así que solo se exige trim/no-vacío
		// implícito vía toPostaInput; no se inventan máximos nuevos.
		publicar.run({ categoria, titulo, cuerpo, etiqueta, foto, zona, lat, lng, regla });
	}
</script>

<form onsubmit={publish}>
	<!-- Sección: Contenido -->
	<p class="type-kicker mb-3">01 — Contenido</p>

	<div class="space-y-4">
		<Select label="Categoría" bind:value={categoria} options={opcionesCategoria} required />

		<Input
			label="Título"
			bind:value={titulo}
			placeholder="Ej.: Bicicleta perdida en la plaza"
			minlength={POSTA_LIMITS.titulo.min}
			maxlength={POSTA_LIMITS.titulo.max}
			required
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
			label="Foto URL (opcional)"
			bind:value={foto}
			type="url"
			inputmode="url"
			placeholder="https://…"
		/>
	</div>

	<!-- Sección: Ubicación (colapsable) -->
	<div class="mt-6 border-t border-ink-200 pt-4">
		<button
			type="button"
			class="flex w-full cursor-pointer items-center gap-1.5 type-kicker text-ink-900 transition-colors hover:text-brand"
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

	<!-- Acciones -->
	<div class="mt-6 flex justify-end gap-2 border-t border-ink-200 pt-5">
		<Button variant="secondary" onclick={oncancel} disabled={publicar.pending}>Cancelar</Button>
		<Button variant="brand" type="submit" loading={publicar.pending}>
			{publicar.pending ? 'Publicando…' : 'Publicar'}
		</Button>
	</div>
</form>

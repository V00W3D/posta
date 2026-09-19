<script lang="ts">
	/**
	 * @component CartelForm
	 * @description Formulario de alta — recolecta los campos de un cartel nuevo
	 *              y lo publica. Secciones con kickers (dossier), primitives
	 *              del design system, LocationPicker y feedback vía Toast.
	 *              El payload se arma con `toCartelInput` (puro y testeable).
	 *
	 * @prop {(cartel: Cartel) => void} oncreated - Callback al crear exitosamente.
	 * @prop {() => void} oncancel - Callback para cancelar y cerrar.
	 */

	import { createAction } from '$lib/core/async.svelte';
	import { cartelesApi } from '$lib/features/carteles/api';
	import {
		CARTEL_LIMITS,
		CATEGORIA_FALLBACK,
		REGLAS,
		toCartelInput,
		type Cartel,
		type CartelFormState,
		type ReglaResolucion
	} from '$lib/domain/cartel';
	import { categorias } from '$lib/stores/categorias.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import Select from '$lib/design-system/primitives/Select.svelte';
	import Textarea from '$lib/design-system/primitives/Textarea.svelte';
	import LocationPicker from '$lib/features/carteles/LocationPicker.svelte';
	import { ChevronRight, ChevronDown } from '@lucide/svelte';

	interface Props {
		/** Callback al crear el cartel exitosamente. */
		oncreated: (cartel: Cartel) => void;
		/** Callback para cancelar y cerrar el formulario. */
		oncancel: () => void;
	}

	let { oncreated, oncancel }: Props = $props();

	let category: string = $state(CATEGORIA_FALLBACK);
	let title = $state('');
	let body = $state('');
	let tag = $state('');
	let zone = $state('');
	let lat = $state<number | null>(null);
	let lng = $state<number | null>(null);
	let resolutionRule: ReglaResolucion = $state('expira');
	let showLocation = $state(false);

	categorias.load();

	/** Opciones del select de categorías (desde el store). */
	const categoryOptions = $derived(
		categorias.list.map((c) => ({ value: c.slug, label: c.label_es }))
	);

	/** Opciones del select de reglas (valor + label + hint del dominio). */
	const resolutionOptions = REGLAS.map((r) => ({
		value: r.value,
		label: `${r.label} — ${r.hint}`
	}));

	const publicar = createAction(
		async (state: CartelFormState) => cartelesApi.crear(toCartelInput(state)),
		{
			ok: '¡Cartel publicado!',
			fallback: 'Error inesperado al publicar',
			onDone: (cartel) => oncreated(cartel)
		}
	);

	function publish(event: SubmitEvent) {
		event.preventDefault();
		publicar.run({ category, title, body, tag, zone, lat, lng, resolutionRule });
	}
</script>

<form onsubmit={publish}>
	<!-- Sección: Contenido -->
	<p class="type-kicker mb-3">01 — Contenido</p>

	<div class="space-y-4">
		<Select label="Categoría" bind:value={category} options={categoryOptions} required />

		<Input
			label="Título"
			bind:value={title}
			placeholder="Ej.: Bicicleta perdida en la plaza"
			minlength={CARTEL_LIMITS.titulo.min}
			maxlength={CARTEL_LIMITS.titulo.max}
			required
		/>

		<Textarea
			label="Cuerpo (opcional)"
			bind:value={body}
			maxlength={CARTEL_LIMITS.cuerpo.max}
			rows={4}
			placeholder="Contá los detalles…"
		/>

		<div class="grid grid-cols-2 gap-3">
			<Input label="Tag (opcional)" bind:value={tag} placeholder="Ej.: urgente" />
			<Input label="Zona" bind:value={zone} placeholder="Ej.: Villa Crespo" />
		</div>
	</div>

	<!-- Sección: Ubicación (colapsable) -->
	<div class="mt-6 border-t border-ink-200 pt-4">
		<button
			type="button"
			class="flex w-full cursor-pointer items-center gap-1.5 type-kicker text-ink-900 transition-colors hover:text-brand"
			onclick={() => (showLocation = !showLocation)}
		>
			{#if showLocation}
				<ChevronDown size={13} />
			{:else}
				<ChevronRight size={13} />
			{/if}
			02 — Ubicación (opcional)
		</button>

		{#if showLocation}
			<div class="mt-3 border-l-2 border-ink-200 pl-4">
				<LocationPicker bind:lat bind:lng />
			</div>
		{/if}
	</div>

	<!-- Sección: Resolución -->
	<div class="mt-6 border-t border-ink-200 pt-4">
		<p class="type-kicker mb-3">03 — Resolución</p>
		<Select label="Cómo se resuelve" bind:value={resolutionRule} options={resolutionOptions} />
	</div>

	<!-- Acciones -->
	<div class="mt-6 flex justify-end gap-2 border-t border-ink-200 pt-5">
		<Button variant="secondary" onclick={oncancel} disabled={publicar.pending}>Cancelar</Button>
		<Button variant="brand" type="submit" loading={publicar.pending}>
			{publicar.pending ? 'Publicando…' : 'Publicar'}
		</Button>
	</div>
</form>

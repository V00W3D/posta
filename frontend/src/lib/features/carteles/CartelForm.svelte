<script lang="ts">
	/**
	 * @component CartelForm
	 * @description Formulario de alta — recolecta los campos de un cartel nuevo
	 *              y lo publica. Organizado en secciones con kickers de
	 *              versalitas (tratamiento de dossier/expediente), primitives
	 *              del design system, LocationPicker interactivo y feedback
	 *              vía Toast.
	 *
	 * @prop {() => void} oncreated - Callback cuando se crea el cartel exitosamente.
	 * @prop {() => void} oncancel - Callback para cerrar el formulario.
	 */

	import { crearCartel, REGLAS_RESOLUCION, type Cartel, type CartelInput, type ReglaResolucion } from '$lib/features/carteles/api';
	import { cargarCategorias, getCategorias } from '$lib/stores/categorias.svelte';
	import { addToast } from '$lib/stores/toast.svelte';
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

	let category: string = $state('propuesta');
	let title = $state('');
	let body = $state('');
	let tag = $state('');
	let zone = $state('');
	let lat = $state<number | null>(null);
	let lng = $state<number | null>(null);
	let resolutionRule: ReglaResolucion = $state('expira');
	let isPublishing = $state(false);
	let showLocation = $state(false);

	cargarCategorias();

	/** Opciones del select de categorías (desde el store). */
	const categoryOptions = $derived(
		getCategorias().map((c) => ({ value: c.slug, label: c.label_es }))
	);

	/** Opciones del select de reglas de resolución. */
	const resolutionOptions = [
		{ value: 'consenso', label: 'Consenso — se resuelve entre las partes' },
		{ value: 'claim', label: 'Reclamo — el primer interesado se lo lleva' },
		{ value: 'expira', label: 'Expira — se cierra automáticamente' }
	];

	async function publish(event: SubmitEvent) {
		event.preventDefault();
		if (isPublishing) return;

		isPublishing = true;

		const input: CartelInput = {
			categoria: category,
			titulo: title.trim(),
			regla_resolucion: resolutionRule
		};
		if (body.trim()) input.cuerpo = body.trim();
		if (tag.trim()) input.tag = tag.trim();
		if (zone.trim()) input.zone = zone.trim();
		if (lat !== null && lng !== null) {
			input.lat = lat;
			input.lng = lng;
		}

		try {
			const cartel = await crearCartel(input);
			addToast('success', '¡Cartel publicado!');
			oncreated(cartel);
		} catch (error) {
			addToast('error', error instanceof Error ? error.message : 'Error inesperado al publicar');
		} finally {
			isPublishing = false;
		}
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
			minlength={3}
			maxlength={120}
			required
		/>

		<label class="block">
			<span class="type-kicker mb-1.5 block">Cuerpo (opcional)</span>
			<Textarea bind:value={body} maxlength={2000} rows={4} placeholder="Contá los detalles…" />
		</label>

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
		<Button variant="secondary" onclick={oncancel} disabled={isPublishing}>Cancelar</Button>
		<Button variant="brand" type="submit" loading={isPublishing}>
			{isPublishing ? 'Publicando…' : 'Publicar'}
		</Button>
	</div>
</form>
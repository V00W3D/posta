<script lang="ts">
	/**
	 * @component CartelForm
	 * @description Formulario de alta — recolecta los campos de un cartel nuevo
	 *              y lo publica. Organizado en secciones visuales, con primitives
	 *              del design system, LocationPicker interactivo y feedback vía Toast.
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
	import LocationPicker from '$lib/features/carteles/LocationPicker.svelte';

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

	// Cargar catálogo de categorías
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

<form class="rounded-[var(--radius-lg)] border border-ink-300 bg-paper-raised p-6 shadow-md" onsubmit={publish}>
	<!-- Sección: Contenido -->
	<h2 class="mb-4 font-display text-display-sm font-semibold text-ink-900">Publicar cartel</h2>

	<div class="space-y-3">
		<Select
			label="Categoría"
			bind:value={category}
			options={categoryOptions}
			required
		/>

		<Input
			label="Título"
			bind:value={title}
			placeholder="Ej.: Bicicleta perdida en la plaza"
			minlength={3}
			maxlength={120}
			required
		/>

		<label class="block">
			<span class="mb-1 block text-body font-medium text-ink-900">Cuerpo (opcional)</span>
			<textarea
				class="w-full rounded-[var(--radius-sm)] border border-ink-300 bg-paper-raised px-3 py-2 text-body text-ink-900 placeholder:text-ink-600/50 transition-colors focus:outline-none focus:ring-2 focus:ring-brand/30"
				bind:value={body}
				maxlength={2000}
				rows={4}
				placeholder="Contá los detalles…"
			></textarea>
		</label>

		<Input
			label="Tag (opcional)"
			bind:value={tag}
			placeholder="Ej.: urgente"
		/>

		<Input
			label="Zona"
			bind:value={zone}
			placeholder="Ej.: Villa Crespo"
		/>
	</div>

	<!-- Sección: Ubicación (colapsable) -->
	<div class="mt-4">
		<button
			type="button"
			class="flex items-center gap-2 text-body font-medium text-brand hover:text-brand-ink transition-colors cursor-pointer"
			onclick={() => showLocation = !showLocation}
		>
			<span class="text-body-lg">{showLocation ? '▾' : '▸'}</span>
			Ubicación (opcional)
		</button>

		{#if showLocation}
			<div class="mt-3 pl-6 border-l-2 border-ink-300">
				<LocationPicker bind:lat bind:lng />
			</div>
		{/if}
	</div>

	<!-- Sección: Resolución -->
	<div class="mt-4">
		<Select
			label="Cómo se resuelve"
			bind:value={resolutionRule}
			options={resolutionOptions}
		/>
	</div>

	<!-- Acciones -->
	<div class="mt-6 flex justify-end gap-2">
		<Button variant="secondary" onclick={oncancel} disabled={isPublishing}>
			Cancelar
		</Button>
		<Button variant="brand" type="submit" loading={isPublishing}>
			{isPublishing ? 'Publicando…' : 'Publicar'}
		</Button>
	</div>
</form>

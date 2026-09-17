<script lang="ts">
	// TYPE: Functional
	// ROLE: Formulario de alta — recolecta los campos de un cartel nuevo y lo publica.
	// RESPONSIBILITY: Validar campos mínimos, enviar POST a /carteles y notificar al padre el resultado.
	// MAIN OPERATION: publicar() — crearCartel(input) y avisar oncreated/error.

	import { onMount } from 'svelte';
	import { crearCartel, REGLAS_RESOLUCION, type Cartel, type CartelInput, type ReglaResolucion } from '$lib/features/carteles/api';
	import { cargarCategorias, getCategorias } from '$lib/stores/categorias.svelte';

	interface Props {
		oncreated: (cartel: Cartel) => void;
		oncancel: () => void;
	}

	let { oncreated, oncancel }: Props = $props();

	let category: string = $state('propuesta');
	let title = $state('');
	let body = $state('');
	let tag = $state('');
	let zone = $state('');
	let lat = $state('');
	let lng = $state('');
	let resolutionRule: ReglaResolucion = $state('expira');
	let isPublishing = $state(false);
	let errorMessage = $state<string | null>(null);

	onMount(() => { cargarCategorias(); });

	async function publish(event: SubmitEvent) {
		event.preventDefault();
		if (isPublishing) return;

		isPublishing = true;
		errorMessage = null;

		const input: CartelInput = {
			categoria: category,
			titulo: title.trim(),
			regla_resolucion: resolutionRule
		};
		if (body.trim()) input.cuerpo = body.trim();
		if (tag.trim()) input.tag = tag.trim();
		if (zone.trim()) input.zone = zone.trim();
		// Ubicación opcional: el backend valida que el punto caiga en una zona
		// publicada (San Miguel de Tucumán) y asigna la zona automáticamente.
		if (lat.trim() !== '') input.lat = Number(lat);
		if (lng.trim() !== '') input.lng = Number(lng);

		try {
			const cartel = await crearCartel(input);
			oncreated(cartel);
		} catch (error) {
			errorMessage =
				error instanceof Error ? error.message : 'Error inesperado al publicar';
		} finally {
			isPublishing = false;
		}
	}
</script>

<form class="rounded-lg border border-gray-200 bg-white p-4 shadow-sm" onsubmit={publish}>
	<h2 class="mb-3 text-lg font-semibold text-gray-900">Publicar cartel</h2>

	<label class="mb-2 block">
		<span class="mb-1 block text-sm font-medium text-gray-700">Categoría</span>
		<select
			class="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
			bind:value={category}
			required
		>
			{#each getCategorias() as c (c.slug)}
				<option value={c.slug}>{c.label_es}</option>
			{/each}
		</select>
	</label>

	<label class="mb-2 block">
		<span class="mb-1 block text-sm font-medium text-gray-700">Título</span>
		<input
			class="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
			bind:value={title}
			minlength={3}
			maxlength={120}
			required
			placeholder="Ej.: Bicicleta perdida en la plaza"
		/>
	</label>

	<label class="mb-2 block">
		<span class="mb-1 block text-sm font-medium text-gray-700">Cuerpo (opcional)</span>
		<textarea
			class="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
			bind:value={body}
			maxlength={2000}
			rows={4}
			placeholder="Contá los detalles…"
		></textarea>
	</label>

	<label class="mb-2 block">
		<span class="mb-1 block text-sm font-medium text-gray-700">Tag (opcional)</span>
		<input
			class="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
			bind:value={tag}
			placeholder="Ej.: urgente"
		/>
	</label>

	<label class="mb-2 block">
		<span class="mb-1 block text-sm font-medium text-gray-700">Zona</span>
		<input
			class="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
			bind:value={zone}
			placeholder="Ej.: Villa Crespo"
		/>
	</label>

	<label class="mb-3 block">
		<span class="mb-1 block text-sm font-medium text-gray-700">Regla de resolución</span>
		<select class="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" bind:value={resolutionRule}>
			{#each REGLAS_RESOLUCION as regla (regla)}
				<option value={regla}>{regla}</option>
			{/each}
		</select>
	</label>

	<div class="mb-3 grid grid-cols-2 gap-2">
		<label class="block">
			<span class="mb-1 block text-sm font-medium text-gray-700">Latitud (opcional)</span>
			<input
				class="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
				bind:value={lat}
				type="number"
				step="any"
				placeholder="-26.8308"
			/>
		</label>
		<label class="block">
			<span class="mb-1 block text-sm font-medium text-gray-700">Longitud (opcional)</span>
			<input
				class="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
				bind:value={lng}
				type="number"
				step="any"
				placeholder="-65.2053"
			/>
		</label>
	</div>
	<p class="mb-3 -mt-2 text-xs text-gray-400">
		Si ponés una ubicación, tiene que estar dentro del área verificada de Posta
		(San Miguel de Tucumán); la zona se asigna sola.
	</p>

	{#if errorMessage}
		<p class="mb-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">{errorMessage}</p>
	{/if}

	<div class="flex justify-end gap-2">
		<button
			type="button"
			class="rounded-md border border-gray-300 px-4 py-2 text-sm text-gray-700"
			onclick={oncancel}
			disabled={isPublishing}
		>
			Cancelar
		</button>
		<button
			type="submit"
			class="rounded-md bg-green-700 px-4 py-2 text-sm font-medium text-white"
			disabled={isPublishing}
		>
			{isPublishing ? 'Publicando…' : 'Publicar'}
		</button>
	</div>
</form>
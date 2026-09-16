<script lang="ts">
	// TYPE: Functional
	// ROLE: Formulario de alta — recolecta los campos de un cartel nuevo y lo publica.
	// RESPONSIBILITY: Validar campos mínimos, enviar POST a /carteles y notificar al padre el resultado.
	// MAIN OPERATION: publicar() — crearCartel(input) y avisar oncreated/error.

	import {
		CATEGORIAS,
		crearCartel,
		REGLAS_RESOLUCION,
		type Cartel,
		type CartelInput,
		type Categoria,
		type ReglaResolucion
	} from '$lib/api';

	interface Props {
		oncreated: (cartel: Cartel) => void;
		oncancel: () => void;
	}

	let { oncreated, oncancel }: Props = $props();

	let category: Categoria = $state('Propuesta');
	let title = $state('');
	let body = $state('');
	let tag = $state('');
	let zone = $state('');
	let resolutionRule: ReglaResolucion = $state('expira');
	let isPublishing = $state(false);
	let errorMessage = $state<string | null>(null);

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
			{#each CATEGORIAS as categoria (categoria)}
				<option value={categoria}>{categoria}</option>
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
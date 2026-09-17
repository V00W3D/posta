<script lang="ts">
	// TYPE: Functional
	// ROLE: Cartelera principal — página de inicio que lista y crea carteles de Posta.
	// RESPONSIBILITY: Cargar carteles, filtrarlos por categoría en cliente y orquestar el alta.
	// MAIN OPERATION: loadPosters() y panel de alta con CartelForm.

	import { onMount } from 'svelte';
	import { listarCarteles, type Cartel } from '$lib/features/carteles/api';
	import { cargarCategorias, getCategorias, labelDe } from '$lib/stores/categorias.svelte';
	import CartelCard from '$lib/CartelCard.svelte';
	import CartelForm from '$lib/CartelForm.svelte';

	let posters: Cartel[] = $state([]);
	let isLoading = $state(true);
	let loadError = $state<string | null>(null);
	let selectedCategory: string = $state('Todas');
	let isFormOpen = $state(false);

	// Filtro en cliente sobre los datos ya cargados (decisión: sin re-fetch).
	let filteredPosters = $derived(
		selectedCategory === 'Todas'
			? posters
			: posters.filter((poster) => poster.categoria === selectedCategory)
	);

	onMount(() => {
		cargarCategorias();
		loadPosters();
	});

	async function loadPosters() {
		isLoading = true;
		loadError = null;
		try {
			posters = await listarCarteles();
		} catch (error) {
			loadError =
				error instanceof Error ? error.message : 'Error inesperado al cargar la cartelera';
		} finally {
			isLoading = false;
		}
	}

	function tabClass(active: boolean): string {
		const base = 'rounded-full border px-3 py-1.5 text-sm whitespace-nowrap';
		return active
			? `${base} border-green-700 bg-green-700 text-white`
			: `${base} border-gray-200 bg-white text-gray-600 hover:bg-green-50`;
	}

	function handleCreated() {
		isFormOpen = false;
		loadPosters();
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape') isFormOpen = false;
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<header class="sticky top-0 z-10 border-b border-gray-200 bg-white/90 px-4 py-3 backdrop-blur">
	<h1 class="text-xl font-bold text-green-700">Posta</h1>
	<p class="text-xs text-gray-500">Cartelera hiperlocal verificada por barrio</p>
</header>

<main class="mx-auto max-w-5xl px-4 py-4">
	<div class="mb-4 flex gap-2 overflow-x-auto pb-1">
		<button class={tabClass(selectedCategory === 'Todas')} onclick={() => (selectedCategory = 'Todas')}>
			Todas
		</button>
		{#each getCategorias() as c (c.slug)}
			<button class={tabClass(selectedCategory === c.slug)} onclick={() => (selectedCategory = c.slug)}>
				{c.label_es}
			</button>
		{/each}
	</div>

	{#if isLoading}
		<div class="flex items-center justify-center gap-2 py-16 text-gray-500">
			<span class="h-5 w-5 animate-spin rounded-full border-2 border-gray-300 border-t-green-700"></span>
			<span class="text-sm">Cargando cartelera…</span>
		</div>
	{:else if loadError}
		<div class="py-16 text-center">
			<p class="mb-3 text-sm text-red-600">{loadError}</p>
			<button
				class="rounded-md bg-green-700 px-4 py-2 text-sm font-medium text-white"
				onclick={loadPosters}
			>
				Reintentar
			</button>
		</div>
	{:else if filteredPosters.length === 0}
		<p class="py-16 text-center text-sm text-gray-500">
			Todavía no hay carteles en tu zona — ¡publicá el primero!
		</p>
	{:else}
		<div class="grid grid-cols-1 gap-4 md:grid-cols-2">
			{#each filteredPosters as poster (poster.id)}
				<CartelCard cartel={poster} onchange={loadPosters} />
			{/each}
		</div>
	{/if}
</main>

<button
	class="fixed right-6 bottom-6 z-20 flex h-14 w-14 items-center justify-center rounded-full bg-green-700 text-2xl text-white shadow-lg transition hover:bg-green-800"
	title="Publicar cartel"
	onclick={() => (isFormOpen = true)}
>
	+
</button>

{#if isFormOpen}
	<div class="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
		<div class="w-full max-w-md">
			<CartelForm oncreated={handleCreated} oncancel={() => (isFormOpen = false)} />
		</div>
	</div>
{/if}
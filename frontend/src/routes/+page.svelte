<script lang="ts">
	/**
	 * @component Page
	 * @description Cartelera principal — orquestación delgada: masthead,
	 *              filtro, columnas y modal de publicación. Los datos los
	 *              maneja `cartelera` (createResource) y las secciones viven
	 *              en sus componentes.
	 */

	import { onMount } from 'svelte';
	import { createResource } from '$lib/core/async.svelte';
	import { cartelesApi } from '$lib/features/carteles/api';
	import { categorias } from '$lib/stores/categorias.svelte';
	import { formatDateline } from '$lib/utils/format';
	import CartelCard from '$lib/features/carteles/CartelCard.svelte';
	import CartelForm from '$lib/features/carteles/CartelForm.svelte';
	import CategoryFilter from '$lib/features/carteles/CategoryFilter.svelte';
	import Masthead from '$lib/features/carteles/Masthead.svelte';
	import EmptyState from '$lib/features/carteles/EmptyState.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import Skeleton from '$lib/design-system/primitives/Skeleton.svelte';
	import { PenLine } from '@lucide/svelte';

	const cartelera = createResource(cartelesApi.listar);

	let selectedCategory: string = $state('Todas');
	let isFormOpen = $state(false);

	/** Filtro en cliente sobre los datos ya cargados (decisión: sin re-fetch). */
	let filteredPosters = $derived(
		!cartelera.data
			? []
			: selectedCategory === 'Todas'
				? cartelera.data
				: cartelera.data.filter((p) => p.categoria === selectedCategory)
	);

	/** Dateline del masthead — se calcula una sola vez al montar la página. */
	const dateline = formatDateline();

	onMount(() => {
		categorias.load();
		cartelera.load();
	});

	function handleCreated() {
		isFormOpen = false;
		cartelera.reload();
	}
</script>

<Masthead {dateline}>
	{#snippet nav()}
		<CategoryFilter selected={selectedCategory} onselect={(s) => (selectedCategory = s)} />
	{/snippet}
</Masthead>

<!-- Contenido: columnas tipo clasificados -->
<main class="mx-auto max-w-5xl px-4 py-8">
	{#if cartelera.loading}
		<!-- Skeleton loading: cards fantasma en columnas -->
		<div class="classifieds">
			{#each Array(6) as _}
				<div class="flex flex-col gap-3 border-t-2 border-ink-300 px-4 pt-3 pb-4">
					<Skeleton variant="text" width="30%" />
					<Skeleton variant="text" width="80%" height="1.2rem" />
					<Skeleton variant="rect" height="3rem" />
					<Skeleton variant="text" width="50%" />
				</div>
			{/each}
		</div>
	{:else if cartelera.error}
		<div class="py-16 text-center">
			<p class="mb-3 text-body text-danger">{cartelera.error}</p>
			<Button variant="secondary" onclick={() => cartelera.reload()}>Reintentar</Button>
		</div>
	{:else if filteredPosters.length === 0}
		<EmptyState />
	{:else}
		<div class="classifieds">
			{#each filteredPosters as poster (poster.id)}
				<CartelCard cartel={poster} onchange={() => cartelera.reload()} />
			{/each}
		</div>
	{/if}
</main>

<!-- Botón de publicar: sello, no círculo flotante genérico -->
<button
	class="fixed right-6 bottom-6 z-20 flex cursor-pointer items-center gap-2 rounded-sm bg-brand px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-brand-ink"
	onclick={() => (isFormOpen = true)}
>
	<PenLine size={16} />
	<span>Publicar</span>
</button>

<!-- Modal de publicación -->
<Modal bind:open={isFormOpen} title="Nuevo cartel" onclose={() => (isFormOpen = false)}>
	<CartelForm oncreated={handleCreated} oncancel={() => (isFormOpen = false)} />
</Modal>

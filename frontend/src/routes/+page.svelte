<script lang="ts">
	/**
	 * @component Page
	 * @description Cartelera principal — página de inicio que lista y crea
	 *              carteles de Posta. Header con identidad, filtro de categorías,
	 *              skeleton loading, y FAB para publicar.
	 */

	import { onMount } from 'svelte';
	import { listarCarteles, type Cartel } from '$lib/features/carteles/api';
	import { cargarCategorias } from '$lib/stores/categorias.svelte';
	import { getTheme, toggleTheme } from '$lib/stores/theme.svelte';
	import { addToast } from '$lib/stores/toast.svelte';
	import CartelCard from '$lib/features/carteles/CartelCard.svelte';
	import CartelForm from '$lib/features/carteles/CartelForm.svelte';
	import CategoryFilter from '$lib/features/carteles/CategoryFilter.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import Skeleton from '$lib/design-system/primitives/Skeleton.svelte';
	import { Plus, Sun, Moon } from '@lucide/svelte';

	let posters: Cartel[] = $state([]);
	let isLoading = $state(true);
	let loadError: string | null = $state(null);
	let selectedCategory: string = $state('Todas');
	let isFormOpen = $state(false);

	/** Filtro en cliente sobre los datos ya cargados (decisión: sin re-fetch). */
	let filteredPosters = $derived(
		selectedCategory === 'Todas'
			? posters
			: posters.filter((p) => p.categoria === selectedCategory)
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
			loadError = error instanceof Error ? error.message : 'Error al cargar la cartelera';
		} finally {
			isLoading = false;
		}
	}

	function handleCreated() {
		isFormOpen = false;
		loadPosters();
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') isFormOpen = false;
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<!-- Header -->
<header class="sticky top-0 z-10 border-b border-ink-300 bg-paper/90 px-4 py-3 backdrop-blur">
	<div class="mx-auto flex max-w-5xl items-center justify-between">
		<div>
			<h1 class="font-display text-display-sm font-bold text-brand">Posta</h1>
			<p class="text-caption text-ink-600">Cartelera hiperlocal verificada por barrio</p>
		</div>
		<div class="flex items-center gap-2">
			<!-- Toggle dark mode -->
			<button
				class="flex h-9 w-9 items-center justify-center rounded-[var(--radius-sm)] text-ink-600 hover:bg-brand-soft hover:text-brand transition-colors cursor-pointer"
				onclick={toggleTheme}
				aria-label={getTheme() === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
			>
				{#if getTheme() === 'dark'}
					<Sun size={18} />
				{:else}
					<Moon size={18} />
				{/if}
			</button>
			<!-- Espacio reservado para perfil/sesión (auth futuro) -->
			<div class="h-9 w-9 rounded-[var(--radius-sm)] border border-dashed border-ink-300 opacity-40" title="Próximamente: sesión de usuario"></div>
		</div>
	</div>
</header>

<!-- Filtro + contenido -->
<main class="mx-auto max-w-5xl px-4 py-4">
	<div class="mb-4">
		<CategoryFilter selected={selectedCategory} onselect={(s) => selectedCategory = s} />
	</div>

	{#if isLoading}
		<!-- Skeleton loading: cards fantasma -->
		<div class="grid grid-cols-1 gap-4 md:grid-cols-2">
			{#each Array(4) as _}
				<div class="flex flex-col gap-3 rounded-[var(--radius-md)] border border-ink-300 bg-paper-raised p-4">
					<Skeleton variant="text" width="30%" />
					<Skeleton variant="text" width="80%" height="1.2rem" />
					<Skeleton variant="rect" height="4rem" />
					<Skeleton variant="text" width="50%" />
				</div>
			{/each}
		</div>
	{:else if loadError}
		<div class="py-16 text-center">
			<p class="mb-3 text-body text-danger">{loadError}</p>
			<Button variant="secondary" onclick={loadPosters}>Reintentar</Button>
		</div>
	{:else if filteredPosters.length === 0}
		<div class="py-16 text-center">
			<p class="mb-2 font-display text-display-sm text-ink-600">Todavía no hay carteles</p>
			<p class="text-body text-ink-600">¡publicá el primero!</p>
		</div>
	{:else}
		<div class="grid grid-cols-1 gap-4 md:grid-cols-2">
			{#each filteredPosters as poster (poster.id)}
				<CartelCard cartel={poster} onchange={loadPosters} />
			{/each}
		</div>
	{/if}
</main>

<!-- FAB: publicar cartel -->
<button
	class="fixed right-6 bottom-6 z-20 flex h-14 w-14 items-center justify-center rounded-[var(--radius-md)] bg-brand text-white shadow-md transition hover:bg-brand-ink cursor-pointer"
	title="Publicar cartel"
	aria-label="Publicar cartel"
	onclick={() => isFormOpen = true}
>
	<Plus size={24} />
</button>

<!-- Modal de publicación -->
<Modal bind:open={isFormOpen} title="Nuevo cartel" onclose={() => isFormOpen = false}>
	<CartelForm oncreated={handleCreated} oncancel={() => isFormOpen = false} />
</Modal>

<script lang="ts">
	/**
	 * @component Page
	 * @description Cartelera principal — masthead editorial (nombre + fecha,
	 *              como la cabecera de un diario), navegación de secciones,
	 *              columnas tipo clasificados y botón de publicar como sello.
	 *              Deliberadamente alejada del layout "grid de cards + FAB
	 *              circular" que comparte cualquier app genérica.
	 */

	import { onMount } from 'svelte';
	import { listarCarteles, type Cartel } from '$lib/features/carteles/api';
	import { cargarCategorias } from '$lib/stores/categorias.svelte';
	import { getTheme, toggleTheme } from '$lib/stores/theme.svelte';
	import { formatDateline } from '$lib/utils/format';
	import CartelCard from '$lib/features/carteles/CartelCard.svelte';
	import CartelForm from '$lib/features/carteles/CartelForm.svelte';
	import CategoryFilter from '$lib/features/carteles/CategoryFilter.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import Skeleton from '$lib/design-system/primitives/Skeleton.svelte';
	import { PenLine, Sun, Moon } from '@lucide/svelte';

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

	/** Dateline del masthead — se calcula una sola vez al montar la página. */
	const dateline = formatDateline();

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

<!-- Masthead: cabecera editorial, no header de app -->
<header class="border-b border-ink-300 bg-paper px-4 pt-5 pb-3">
	<div class="masthead-rule mx-auto flex max-w-5xl items-end justify-between">
		<div>
			<h1 class="font-display text-4xl font-semibold tracking-tight text-ink-900">Posta</h1>
			<p class="mt-1 text-caption tracking-wide text-ink-600 capitalize">
				{dateline} · Cartelera hiperlocal verificada
			</p>
		</div>
		<div class="flex items-center gap-2 pb-1">
			<button
				class="flex h-8 w-8 cursor-pointer items-center justify-center rounded-sm text-ink-600 transition-colors hover:bg-ink-200 hover:text-ink-900"
				onclick={toggleTheme}
				aria-label={getTheme() === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
			>
				{#if getTheme() === 'dark'}
					<Sun size={16} />
				{:else}
					<Moon size={16} />
				{/if}
			</button>
			<!-- Espacio reservado para perfil/sesión (auth futuro) -->
			<div
				class="h-8 w-8 rounded-sm border border-dashed border-ink-300 opacity-40"
				title="Próximamente: sesión de usuario"
			></div>
		</div>
	</div>

	<!-- Navegación de secciones -->
	<div class="mx-auto mt-3 max-w-5xl">
		<CategoryFilter selected={selectedCategory} onselect={(s) => (selectedCategory = s)} />
	</div>
</header>

<!-- Contenido: columnas tipo clasificados -->
<main class="mx-auto max-w-5xl px-4 py-8">
	{#if isLoading}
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
	{:else if loadError}
		<div class="py-16 text-center">
			<p class="mb-3 text-body text-danger">{loadError}</p>
			<Button variant="secondary" onclick={loadPosters}>Reintentar</Button>
		</div>
	{:else if filteredPosters.length === 0}
		<!-- Estado vacío con ilustración propia (sello de diario), no texto pelado -->
		<div class="flex flex-col items-center py-20 text-center">
			<svg width="64" height="64" viewBox="0 0 64 64" fill="none" aria-hidden="true" class="mb-4 opacity-60">
				<circle cx="32" cy="32" r="29" stroke="var(--color-ink-300)" stroke-width="1" />
				<circle cx="32" cy="32" r="21" stroke="var(--color-ink-300)" stroke-width="1" stroke-dasharray="2 3" />
				<path
					d="M22 34 L29 41 L43 24"
					stroke="var(--color-brand)"
					stroke-width="2.5"
					stroke-linecap="round"
					stroke-linejoin="round"
					fill="none"
				/>
			</svg>
			<p class="mb-1 font-display text-display-sm text-ink-900">Todavía no hay carteles</p>
			<p class="text-body text-ink-600">Sé el primero en publicar algo en tu zona.</p>
		</div>
	{:else}
		<div class="classifieds">
			{#each filteredPosters as poster (poster.id)}
				<CartelCard cartel={poster} onchange={loadPosters} />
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

<script lang="ts">
	/**
	 * @component Page
	 * @description Página principal — orquestación delgada: masthead,
	 *              filtro, columnas y modal de publicación. Los datos los
	 *              maneja `postas` (createResource) y la lista visible es
	 *              la cartelera. Las secciones viven en sus componentes.
	 */

	import { onMount } from 'svelte';
	import { createResource } from '$lib/core/async.svelte';
	import { postasApi } from '$lib/features/postas/api';
	import { categorias } from '$lib/stores/categorias.svelte';
	import { fechaPortada } from '$lib/utils/format';
	import PostaCard from '$lib/features/postas/PostaCard.svelte';
	import PostaForm from '$lib/features/postas/PostaForm.svelte';
	import CategoryFilter from '$lib/features/postas/CategoryFilter.svelte';
	import Masthead from '$lib/features/postas/Masthead.svelte';
	import EmptyState from '$lib/features/postas/EmptyState.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import Skeleton from '$lib/design-system/primitives/Skeleton.svelte';
	import { PenLine } from '@lucide/svelte';

	const postas = createResource(postasApi.listar);

	let categoriaElegida: string = $state('Todas');
	let formAbierto = $state(false);

	/** La cartelera: filtro en cliente sobre datos ya cargados (sin re-fetch). */
	let cartelera = $derived(
		!postas.data
			? []
			: categoriaElegida === 'Todas'
				? postas.data
				: postas.data.filter((p) => p.categoria === categoriaElegida)
	);

	/** Fecha del masthead — una sola vez al montar. */
	const fecha = fechaPortada();

	onMount(() => {
		categorias.load();
		postas.load();
	});

	function trasCrear() {
		formAbierto = false;
		postas.reload();
	}
</script>

<Masthead {fecha}>
	{#snippet navegacion()}
		<CategoryFilter elegida={categoriaElegida} onselect={(s) => (categoriaElegida = s)} />
	{/snippet}
</Masthead>

<!-- Contenido: columnas tipo clasificados -->
<main class="mx-auto max-w-5xl px-4 py-8">
	{#if postas.loading}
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
	{:else if postas.error}
		<div class="py-16 text-center">
			<p class="mb-3 text-body text-danger">{postas.error}</p>
			<Button variant="secondary" onclick={() => postas.reload()}>Reintentar</Button>
		</div>
	{:else if cartelera.length === 0}
		<EmptyState />
	{:else}
		<div class="classifieds">
			{#each cartelera as posta (posta.id)}
				<PostaCard {posta} onchange={() => postas.reload()} />
			{/each}
		</div>
	{/if}
</main>

<!-- Botón de publicar: sello, no círculo flotante genérico -->
<button
	class="fixed right-6 bottom-6 z-20 flex cursor-pointer items-center gap-2 rounded-sm bg-brand px-4 py-2.5 text-sm font-medium text-on-brand shadow-sm transition-colors hover:bg-brand-ink"
	onclick={() => (formAbierto = true)}
>
	<PenLine size={16} />
	<span>Publicar</span>
</button>

<!-- Modal de publicación -->
<Modal bind:open={formAbierto} title="Nueva posta" onclose={() => (formAbierto = false)}>
	<PostaForm oncreated={trasCrear} oncancel={() => (formAbierto = false)} />
</Modal>

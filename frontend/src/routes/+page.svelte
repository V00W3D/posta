<script lang="ts">
	/**
	 * @component Page
	 * @description Página principal — orquestación delgada: masthead,
	 *              filtro, columnas y modal de publicación. Los datos los
	 *              maneja `postas` (createResource) y la lista visible es
	 *              la cartelera. Las secciones viven en sus componentes.
	 */

	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { createResource } from '$lib/core/async.svelte';
	import { postasApi } from '$lib/features/postas/api';
	import { categorias } from '$lib/stores/categorias.svelte';
	import { session } from '$lib/stores/session.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import { fechaPortada } from '$lib/utils/format';
	import PostaForm from '$lib/features/postas/PostaForm.svelte';
	import CategoryFilter from '$lib/features/postas/CategoryFilter.svelte';
	import Masthead from '$lib/features/postas/Masthead.svelte';
	import EmptyState from '$lib/features/postas/EmptyState.svelte';
	import TableroPapelitos from '$lib/features/postas/TableroPapelitos.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import Skeleton from '$lib/design-system/primitives/Skeleton.svelte';
	import { PenLine } from '@lucide/svelte';

	const postas = createResource(postasApi.listar);

	let categoriaElegida: string = $state('Todas');
	let formAbierto = $state(false);
	let orden: 'nuevas' | 'viejas' = $state('nuevas');
	// Posición clickeada con botón derecho en el fondo: al crear se le asigna vía PATCH.
	let posicionPendiente: { x: number; y: number } | null = $state(null);

	/**
	 * La cartelera: orden por fecha en cliente (sin re-fetch). El filtro por
	 * categoría NO recorta la lista: el tablero atenúa (fantasma) las de
	 * otras categorías en vez de esconderlas.
	 */
	let cartelera = $derived(
		(() => {
			const base = postas.data ? [...postas.data] : [];
			base.sort((a, b) =>
				orden === 'nuevas'
					? b.created_at.localeCompare(a.created_at)
					: a.created_at.localeCompare(b.created_at)
			);
			return base;
		})()
	);

	/** Etiqueta del filtro activo para el estado vacío. */
	let etiquetaFiltro = $derived(
		categoriaElegida === 'Todas' ? '' : categorias.etiquetaDe(categoriaElegida)
	);

	/** Fecha del masthead — una sola vez al montar. */
	const fecha = fechaPortada();

	onMount(() => {
		categorias.load();
		postas.load();
	});

	function trasCrear(posta: { id: string }) {
		formAbierto = false;
		// Si se publicó desde un click derecho en el fondo, se le asigna esa
		// posición (somos el autor recién creado; si el PATCH falla, queda en siembra).
		const destino = posicionPendiente;
		posicionPendiente = null;
		if (destino) {
			postasApi.mover(posta.id, destino.x, destino.y).catch(() => {
				toast.show('info', 'La posta quedó en siembra: arrastrala donde quieras');
			});
		}
		postas.reload();
	}

	// Propósito: click derecho en el fondo del paño: logueados abren el
	// modal con esa posición preseleccionada; anónimos van a /login.
	async function publicarEn(x: number, y: number) {
		if (!session.autenticado) {
			toast.show('info', 'Entrá para publicar');
			await goto('/login');
			return;
		}
		posicionPendiente = { x, y };
		formAbierto = true;
	}
	async function publicar() {
		if (!session.autenticado) {
			toast.show('info', 'Entrá para publicar');
			await goto('/login');
			return;
		}
		formAbierto = true;
	}
</script>

<svelte:head><title>Posta — Cartelera hiperlocal</title></svelte:head>

<Masthead {fecha}>
	{#snippet navegacion()}
		<CategoryFilter elegida={categoriaElegida} onselect={(s) => (categoriaElegida = s)} />
	{/snippet}
</Masthead>

<!-- Contenido: el tablero ES la página, a sangre completa -->
<main class="px-2 py-8 sm:px-3">
	{#if !postas.loading && !postas.error && postas.data}
		<div class="mb-4 flex flex-wrap items-center justify-between gap-2">
			<p class="text-caption text-ink-600" role="status">
				{cartelera.length}
				{cartelera.length === 1 ? 'posta' : 'postas'} · {orden === 'nuevas'
					? 'de más nuevo a más viejo'
					: 'de más viejo a más nuevo'}
			</p>
			<div class="flex gap-1" role="group" aria-label="Orden de las postas">
				<button
					class="cursor-pointer border-2 border-ink-900 px-3 py-1 text-micro font-bold tracking-widest uppercase {orden ===
					'nuevas'
						? 'bg-ink-900 text-paper'
						: ''}"
					aria-pressed={orden === 'nuevas'}
					onclick={() => (orden = 'nuevas')}
				>
					Nuevas primero
				</button>
				<button
					class="cursor-pointer border-2 border-ink-900 px-3 py-1 text-micro font-bold tracking-widest uppercase {orden ===
					'viejas'
						? 'bg-ink-900 text-paper'
						: ''}"
					aria-pressed={orden === 'viejas'}
					onclick={() => (orden = 'viejas')}
				>
					Viejas primero
				</button>
			</div>
		</div>
	{/if}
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
			<p class="mb-3 text-body text-danger">{postas.error?.message}</p>
			<Button variant="secondary" onclick={() => postas.reload()}>Reintentar</Button>
		</div>
	{:else if cartelera.length === 0}
		<EmptyState />
	{:else if categoriaElegida !== 'Todas' && !cartelera.some((p) => p.categoria === categoriaElegida)}
		<EmptyState
			title="Nada en {etiquetaFiltro}"
			subtitle="Todavía no hay postas en esta sección. Probá con otra o publicá la primera."
		/>
	{:else}
		<TableroPapelitos postas={cartelera} categoria={categoriaElegida} onchange={() => postas.reload()} onfondo={publicarEn} />
	{/if}
</main>

<!-- Botón de publicar: sello, no círculo flotante genérico -->
<button
	class="fixed right-6 bottom-6 z-20 flex cursor-pointer items-center gap-2 bg-brand px-4 py-2.5 text-sm font-medium text-on-brand shadow-sm transition-colors hover:bg-brand-ink"
	onclick={publicar}
>
	<PenLine size={16} />
	<span>Publicar</span>
</button>

<!-- Modal de publicación -->
<Modal bind:open={formAbierto} title="Nueva posta" onclose={() => (formAbierto = false)}>
	<PostaForm oncreated={trasCrear} oncancel={() => (formAbierto = false)} />
</Modal>

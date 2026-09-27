<script lang="ts">
	/**
	 * @component Page
	 * @description Tablero a pantalla completa: header mínimo flotante,
	 *              sellos de filtro y el paño (buscar, zoom, noche,
	 *              actividad, presencia, lista flotante). Sin masthead.
	 */

	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { createResource } from '$lib/core/async.svelte';
	import { postasApi } from '$lib/features/postas/api';
	import { categorias } from '$lib/stores/categorias.svelte';
	import { session } from '$lib/stores/session.svelte';
	import { authApi } from '$lib/features/auth/api';
	import { toast } from '$lib/stores/toast.svelte';
	import PostaForm from '$lib/features/postas/PostaForm.svelte';
	import CategoryFilter from '$lib/features/postas/CategoryFilter.svelte';
	import EmptyState from '$lib/features/postas/EmptyState.svelte';
	import TableroPapelitos from '$lib/features/postas/TableroPapelitos.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import Skeleton from '$lib/design-system/primitives/Skeleton.svelte';
	import { LogOut, PenLine } from '@lucide/svelte';

	const postas = createResource(postasApi.listar);

	let categoriaElegida: string = $state('Todas');
	let formAbierto = $state(false);
	let posicionPendiente: { x: number; y: number } | null = $state(null);

	let etiquetaFiltro = $derived(
		categoriaElegida === 'Todas' ? '' : categorias.etiquetaDe(categoriaElegida)
	);

	// Deep-link de vista compartida (?posta=ID o ?x=&y=) + modo presentación (?limpio=1).
	let postaInicial = $derived($page.url.searchParams.get('posta'));
	let xInicial = $derived.by(() => {
		const raw = $page.url.searchParams.get('x');
		if (raw == null || raw.trim() === '') return null;
		const v = Number(raw);
		return Number.isFinite(v) ? v : null;
	});
	let yInicial = $derived.by(() => {
		const raw = $page.url.searchParams.get('y');
		if (raw == null || raw.trim() === '') return null;
		const v = Number(raw);
		return Number.isFinite(v) ? v : null;
	});
	let limpio = $derived($page.url.searchParams.get('limpio') === '1');

	onMount(() => {
		categorias.load();
		postas.load();
		const cat = $page.url.searchParams.get('cat');
		if (cat && cat.trim() !== '') categoriaElegida = cat;
	});

	// Filtro compartible: ?cat= refleja la categoría ('Todas' lo quita).
	$effect(() => {
		const url = new URL($page.url);
		if (categoriaElegida === 'Todas') url.searchParams.delete('cat');
		else url.searchParams.set('cat', categoriaElegida);
		const actual = $page.url.search + $page.url.hash;
		const proximo = url.search + url.hash;
		if (actual !== proximo) goto(proximo || '/tablero', { replaceState: true, noScroll: true });
	});

	function trasCrear(posta: { id: string }) {
		formAbierto = false;
		const destino = posicionPendiente;
		posicionPendiente = null;
		if (destino) {
			postasApi.mover(posta.id, destino.x, destino.y).catch(() => {
				toast.show('info', 'La posta quedó en siembra: arrastrala donde quieras');
			});
		}
		postas.reload();
	}

	// Propósito: click derecho en el fondo: logueados abren el modal con
	// esa posición; anónimos van a /login.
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
	async function salir() {
		try {
			await authApi.logout();
		} catch {
			// Sin red igual se sale local.
		}
		session.logout();
		toast.show('info', 'Sesión cerrada');
		await goto('/tablero');
	}
</script>

<svelte:head><title>Tablero — Posta</title></svelte:head>

<!-- Columna flex a viewport: header fijo arriba, paño flex-1 sin scroll de página -->
<div class="flex h-dvh flex-col overflow-hidden">
	<header
		class="fixed inset-x-0 top-0 z-40 flex shrink-0 flex-wrap items-center gap-2 border-b border-ink-300 bg-paper/95 px-3 py-2 backdrop-blur"
	>
		<a href="/" class="shrink-0 font-display text-xl font-black tracking-tight text-ink-900"
			>Posta</a
		>
		<div class="hidden min-w-0 flex-1 overflow-x-auto sm:block">
			<CategoryFilter elegida={categoriaElegida} onselect={(s) => (categoriaElegida = s)} />
		</div>
		<details class="min-w-0 flex-1 sm:hidden">
			<summary class="cursor-pointer text-body underline">Secciones</summary>
			<div class="overflow-x-auto py-1">
				<CategoryFilter elegida={categoriaElegida} onselect={(s) => (categoriaElegida = s)} />
			</div>
		</details>
		<div class="flex shrink-0 items-center gap-2">
			{#if session.autenticado}
				<Button variant="brand" size="sm" onclick={publicar}>
					<PenLine size={14} />
					<span>Publicar</span>
				</Button>
				<Button variant="ghost" size="sm" onclick={salir} aria-label="Cerrar sesión">
					<LogOut size={14} />
					<span>Salir</span>
				</Button>
			{:else}
				<Button variant="secondary" size="sm" onclick={() => goto('/register')}>Registrarse</Button>
				<Button variant="brand" size="sm" onclick={() => goto('/login')}>Entrar</Button>
			{/if}
		</div>
	</header>

	<!-- Paño a pantalla completa: flex-1 min-h-0 para llenar sin scroll de página;
     pt reserva aire bajo la toolbar fija (el paño sigue full, la toolbar flota) -->
	<main class="flex min-h-0 flex-1 flex-col px-2 pt-16 pb-3 sm:px-3">
		{#if postas.loading}
			<div class="flex flex-col gap-3" aria-busy="true">
				<Skeleton variant="rect" height="70dvh" />
				<Skeleton variant="text" width="30%" />
			</div>
		{:else if postas.error}
			<div class="py-16 text-center">
				<p class="mb-3 text-body text-danger">{postas.error?.message}</p>
				<Button variant="secondary" onclick={() => postas.reload()}>Reintentar</Button>
			</div>
		{:else if !postas.data || postas.data.length === 0}
			<EmptyState />
		{:else if categoriaElegida !== 'Todas' && !postas.data.some((p) => p.categoria === categoriaElegida)}
			<EmptyState
				title="Nada en {etiquetaFiltro}"
				subtitle="Todavía no hay postas en esta sección. Probá con otra o publicá la primera."
			/>
		{:else}
			<TableroPapelitos
				postas={postas.data}
				categoria={categoriaElegida}
				{postaInicial}
				{xInicial}
				{yInicial}
				{limpio}
				onchange={() => postas.reload()}
				onfondo={publicarEn}
			/>
		{/if}
	</main>

	<Modal bind:open={formAbierto} title="Nueva posta" onclose={() => (formAbierto = false)}>
		<PostaForm oncreated={trasCrear} oncancel={() => (formAbierto = false)} />
	</Modal>
	<!-- Botón Publicar flotante: abre el mismo modal, no tapa la lista (va arriba) -->
	{#if session.autenticado}
		<button
			type="button"
			class="fixed right-3 bottom-24 z-40 flex cursor-pointer items-center gap-1 rounded-full border-2 border-ink-900 bg-brand px-4 py-2 text-body font-black text-paper shadow-md"
			aria-label="Publicar una posta"
			onclick={publicar}
		>
			<PenLine size={16} aria-hidden="true" />
			<span>Publicar</span>
		</button>
	{/if}
</div>

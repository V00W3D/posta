<script lang="ts">
	/**
	 * @component Page
	 * @description Tablero a pantalla completa sin header: solo el paño y un
	 *              botón flotante que abre el menú (publicar, filtrar, sesión).
	 */

	import { onMount, tick } from 'svelte';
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
	import { LogOut, Menu, PenLine, X } from '@lucide/svelte';

	const postas = createResource(postasApi.listar);

	let categoriaElegida: string = $state('Todas');
	let formAbierto = $state(false);
	let menuAbierto = $state(false);
	let posicionPendiente: { x: number; y: number } | null = $state(null);
	let botonMenu: HTMLButtonElement | null = $state(null);
	let primerItem: HTMLElement | null = $state(null);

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
		cerrarMenu();
		formAbierto = true;
	}
	async function salir() {
		try {
			await authApi.logout();
		} catch {
			// Sin red igual se sale local.
		}
		session.logout();
		cerrarMenu();
		toast.show('info', 'Sesión cerrada');
		await goto('/tablero');
	}

	// Propósito: el menú flotante concentra publicar, filtrar y sesión en un
	// solo punto; el foco va al primer ítem al abrir y vuelve al botón al cerrar.
	async function alternarMenu() {
		menuAbierto = !menuAbierto;
		if (menuAbierto) {
			await tick();
			primerItem?.focus();
		}
	}
	function cerrarMenu() {
		if (!menuAbierto) return;
		menuAbierto = false;
		botonMenu?.focus();
	}
	function alElegirCategoria(slug: string) {
		categoriaElegida = slug;
		cerrarMenu();
	}
	function alTeclado(e: KeyboardEvent) {
		if (e.key === 'Escape' && menuAbierto && !formAbierto) cerrarMenu();
	}
</script>

<svelte:head><title>Tablero — Posta</title></svelte:head>
<svelte:window onkeydown={alTeclado} />

<!-- Paño a pantalla completa: sin header, sin scroll de página -->
<div class="flex h-dvh flex-col overflow-hidden">
	<main class="flex min-h-0 flex-1 flex-col px-2 pt-3 pb-3 sm:px-3">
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

	<!-- Único botón flotante: abre el menú compacto (publicar, filtrar, sesión) -->
	{#if menuAbierto}
		<button
			type="button"
			class="fixed inset-0 z-40 cursor-default bg-transparent"
			aria-hidden="true"
			tabindex="-1"
			onclick={() => cerrarMenu()}
		></button>
	{/if}
	<div class="fixed right-3 bottom-3 z-50 flex flex-col items-end gap-2">
		{#if menuAbierto}
			<div
				role="menu"
				aria-label="Opciones del tablero"
				class="w-64 rounded-xl border border-ink-300 bg-paper p-2 shadow-lg"
			>
				<button
					type="button"
					bind:this={primerItem}
					role="menuitem"
					class="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-body font-bold text-ink-900 hover:bg-ink-100"
					onclick={publicar}
				>
					<PenLine size={16} aria-hidden="true" />
					<span>Publicar</span>
				</button>
				<p class="px-3 pt-2 pb-1 text-micro font-bold tracking-widest text-ink-600 uppercase">
					Filtrar
				</p>
				<div role="group" aria-label="Filtrar por categoría" class="px-1 pb-1">
					<CategoryFilter elegida={categoriaElegida} onselect={alElegirCategoria} />
				</div>
				<p class="px-3 pt-2 pb-1 text-micro font-bold tracking-widest text-ink-600 uppercase">
					Sesión
				</p>
				{#if session.autenticado}
					<p class="px-3 pb-1 text-body text-ink-600">
						Hola, {session.username || 'vecino'}
					</p>
					<button
						type="button"
						role="menuitem"
						class="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-body text-ink-900 hover:bg-ink-100"
						onclick={salir}
					>
						<LogOut size={16} aria-hidden="true" />
						<span>Salir</span>
					</button>
				{:else}
					<button
						type="button"
						role="menuitem"
						class="block w-full cursor-pointer rounded-lg px-3 py-2 text-left text-body font-bold text-ink-900 hover:bg-ink-100"
						onclick={() => goto('/login')}
					>
						Entrar
					</button>
					<button
						type="button"
						role="menuitem"
						class="block w-full cursor-pointer rounded-lg px-3 py-2 text-left text-body text-ink-900 hover:bg-ink-100"
						onclick={() => goto('/register')}
					>
						Registrarse
					</button>
				{/if}
			</div>
		{/if}
		<button
			type="button"
			bind:this={botonMenu}
			class="flex h-14 w-14 cursor-pointer items-center justify-center rounded-full border-2 border-ink-900 bg-brand text-paper shadow-md"
			aria-label={menuAbierto ? 'Cerrar opciones' : 'Abrir opciones'}
			aria-haspopup="menu"
			aria-expanded={menuAbierto}
			onclick={alternarMenu}
		>
			{#if menuAbierto}
				<X size={24} aria-hidden="true" />
			{:else}
				<Menu size={24} aria-hidden="true" />
			{/if}
		</button>
	</div>
</div>

<script lang="ts">
	/**
	 * @component Page
	 * @description World: ciudad de terrenos difuminada de fondo + feed clásico
	 *              encima. "Explorar mapa" quita el blur y deja navegar la
	 *              ciudad (solo lectura; click en terreno filtra el feed por
	 *              autor). Publicar vive en el feed y la posta cae en el
	 *              terreno propio. El menú de sesión permite renombrar el
	 *              terreno (PATCH /cuenta/terreno, 3–30).
	 */
	import { onMount, tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { createResource, createAction } from '$lib/core/async.svelte';
	import { worldApi, type Parcela } from '$lib/features/world/api';
	import { session } from '$lib/stores/session.svelte';
	import { authApi } from '$lib/features/auth/api';
	import { toast } from '$lib/stores/toast.svelte';
	import CiudadFondo from '$lib/features/world/CiudadFondo.svelte';
	import FeedCard from '$lib/features/world/FeedCard.svelte';
	import PostaForm from '$lib/features/postas/PostaForm.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import Skeleton from '$lib/design-system/primitives/Skeleton.svelte';
	import { Compass, LogOut, Menu, PenLine, X } from '@lucide/svelte';
	import type { Posta } from '$lib/domain/posta';

	const LIMITE = 20;
	const ciudad = createResource(worldApi.plots);

	let feed: Posta[] = $state([]);
	let cargando = $state(true);
	let trayendoMas = $state(false);
	let hayMas = $state(true);
	let errorFeed: string | null = $state(null);
	let explorando = $state(false);
	let filtroAutor: string | null = $state(null);
	let formAbierto = $state(false);
	let menuAbierto = $state(false);
	let terrenoAbierto = $state(false);
	let terrenoNombre = $state('');
	let botonMenu: HTMLButtonElement | null = $state(null);
	let primerItem: HTMLElement | null = $state(null);

	// Propósito: trae un lote del feed global y lo acumula; hay más mientras
	// el lote venga lleno (el backend no devuelve total en el body).
	async function cargarFeed(desdeCero = false) {
		const offset = desdeCero ? 0 : feed.length;
		if (desdeCero) {
			cargando = true;
			errorFeed = null;
		} else trayendoMas = true;
		try {
			const lote = await worldApi.feed(LIMITE, offset);
			feed = desdeCero ? lote : [...feed, ...lote];
			hayMas = lote.length === LIMITE;
		} catch (e) {
			errorFeed = e instanceof Error ? e.message : 'No se pudo cargar el feed';
		} finally {
			cargando = false;
			trayendoMas = false;
		}
	}

	const renombrar = createAction((nombre: string) => worldApi.renombrarTerreno(nombre.trim()), {
		ok: 'Terreno renombrado',
		fallback: 'No se pudo renombrar el terreno',
		onDone: (r) => {
			terrenoNombre = r.terreno_nombre;
			terrenoAbierto = false;
			ciudad.reload();
		}
	});

	onMount(() => {
		ciudad.load();
		void cargarFeed(true);
	});

	// Propósito: el feed visible respeta el filtro por autor del mapa.
	let visibles = $derived(
		filtroAutor ? feed.filter((p) => p.author_username === filtroAutor) : feed
	);
	let terrenoDe = $derived.by(() => {
		const mapa = new Map<string, string>();
		for (const p of ciudad.data ?? []) mapa.set(p.username, p.terreno_nombre);
		return mapa;
	});
	let miTerreno = $derived.by(() => {
		if (!session.username) return null;
		return terrenoDe.get(session.username) ?? null;
	});

	function trasCrear() {
		formAbierto = false;
		toast.show('success', '¡Posta publicada en tu terreno!');
		void cargarFeed(true);
		ciudad.reload();
	}

	function elegirTerreno(username: string) {
		filtroAutor = filtroAutor === username ? null : username;
	}

	function abrirTerreno() {
		if (!session.autenticado) {
			toast.show('info', 'Entrá para nombrar tu terreno');
			void goto('/login');
			return;
		}
		terrenoNombre = miTerreno ?? '';
		cerrarMenu();
		terrenoAbierto = true;
	}

	function guardarTerreno(e: SubmitEvent) {
		e.preventDefault();
		const v = terrenoNombre.trim();
		if (v.length < 3 || v.length > 30) {
			toast.show('error', 'El nombre va de 3 a 30 caracteres');
			return;
		}
		renombrar.run(v);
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
	}

	// Propósito: el menú flotante concentra publicar, terreno y sesión; el
	// foco va al primer ítem al abrir y vuelve al botón al cerrar.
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
	function alTeclado(e: KeyboardEvent) {
		if (e.key === 'Escape' && menuAbierto && !formAbierto && !terrenoAbierto) cerrarMenu();
	}

	let tituloFiltro = $derived(
		filtroAutor ? `Postas de ${filtroAutor}` : 'Lo último del barrio'
	);
</script>

<svelte:head><title>World — Posta</title></svelte:head>
<svelte:window onkeydown={alTeclado} />

<div class="relative flex h-dvh flex-col overflow-hidden">
	<!-- Ciudad de fondo: difuminada bajo el feed, explorable sin blur -->
	<div class="absolute inset-0" aria-hidden={explorando ? undefined : 'true'}>
		{#if ciudad.data}
			<CiudadFondo
				parcelas={ciudad.data as Parcela[]}
				explorable={explorando}
				seleccion={filtroAutor}
				onterreno={elegirTerreno}
			/>
		{/if}
	</div>

	<main
		class="flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-3 py-4 {explorando
			? 'pointer-events-none absolute inset-y-0 right-0 z-10 w-full max-w-md items-stretch bg-paper/90 shadow-lg'
			: 'relative z-10'}"
	>
		<div class="w-full {explorando ? 'pointer-events-auto max-w-md' : 'max-w-xl'}">
			<div class="mb-3 flex items-center justify-between gap-2">
				<h1 class="font-display text-2xl font-black text-ink-900">World</h1>
				<Button variant={explorando ? 'brand' : 'secondary'} size="sm" onclick={() => (explorando = !explorando)}>
					<Compass size={15} aria-hidden="true" />
					<span>{explorando ? 'Volver al feed' : 'Explorar mapa'}</span>
				</Button>
			</div>

			{#if filtroAutor}
				<div class="mb-3 flex items-center justify-between rounded-xl border border-brand bg-paper px-3 py-2">
					<p class="text-body text-ink-900">
						Mirando el terreno de <strong>{filtroAutor}</strong>
					</p>
					<button
						type="button"
						class="cursor-pointer text-caption font-bold underline hover:text-brand"
						onclick={() => (filtroAutor = null)}
					>
						Quitar filtro
					</button>
				</div>
			{/if}

			{#if explorando}
				<p class="rounded-xl border border-ink-300 bg-paper/95 p-4 text-body text-ink-700">
					Estás recorriendo la ciudad. Tocá un terreno para ver sus postas en el feed.
				</p>
				{#if filtroAutor}
					<div class="mt-3 flex flex-col gap-3">
						<h2 class="font-display text-lg font-bold text-ink-900">{tituloFiltro}</h2>
						{#each visibles as p (p.id)}
							<FeedCard posta={p} terreno={terrenoDe.get(p.author_username) ?? null} onresolver={() => cargarFeed(true)} />
						{:else}
							<p class="rounded-xl bg-paper/95 p-4 text-body text-ink-600">
								{filtroAutor} todavía no publicó postas.
							</p>
						{/each}
						<Button variant="secondary" onclick={() => { explorando = false; }}>Volver al feed</Button>
					</div>
				{/if}
			{:else}
				<div class="mb-3 rounded-xl border border-ink-300 bg-paper/95 p-3">
					{#if session.autenticado}
						<p class="text-body text-ink-700">
							Publicás en <strong>{miTerreno ?? 'tu terreno'}</strong> como {session.username}.
						</p>
					{:else}
						<p class="text-body text-ink-700">Entrá para publicar en tu terreno.</p>
					{/if}
					<div class="mt-2">
						<Button variant="brand" onclick={publicar}>
							<PenLine size={15} aria-hidden="true" />
							<span>Publicar</span>
						</Button>
					</div>
				</div>

				<h2 class="mb-2 font-display text-lg font-bold text-ink-900">{tituloFiltro}</h2>
				{#if cargando}
					<div class="flex flex-col gap-3" aria-busy="true">
						<Skeleton variant="rect" height="120px" />
						<Skeleton variant="rect" height="120px" />
						<Skeleton variant="text" width="30%" />
					</div>
				{:else if errorFeed}
					<div class="rounded-xl bg-paper/95 py-10 text-center">
						<p class="mb-3 text-body text-danger">{errorFeed}</p>
						<Button variant="secondary" onclick={() => cargarFeed(true)}>Reintentar</Button>
					</div>
				{:else if visibles.length === 0}
					<p class="rounded-xl bg-paper/95 p-6 text-center text-body text-ink-600">
						Todavía no hay postas por acá. ¡Publicá la primera!
					</p>
				{:else}
					<div class="flex flex-col gap-3">
						{#each visibles as p (p.id)}
							<FeedCard posta={p} terreno={terrenoDe.get(p.author_username) ?? null} onresolver={() => cargarFeed(true)} />
						{/each}
						{#if hayMas && !filtroAutor}
							<Button variant="secondary" loading={trayendoMas} onclick={() => cargarFeed(false)}>
								{trayendoMas ? 'Trayendo…' : 'Ver más'}
							</Button>
						{/if}
					</div>
				{/if}
			{/if}
		</div>
	</main>

	<Modal bind:open={formAbierto} title="Nueva posta en tu terreno" onclose={() => (formAbierto = false)}>
		<PostaForm oncreated={trasCrear} oncancel={() => (formAbierto = false)} />
	</Modal>

	<Modal bind:open={terrenoAbierto} title="Nombrar mi terreno" onclose={() => (terrenoAbierto = false)}>
		<form onsubmit={guardarTerreno} class="space-y-4">
			<Input
				label="Nombre del terreno (3 a 30 caracteres)"
				bind:value={terrenoNombre}
				minlength={3}
				maxlength={30}
				required
				placeholder="Ej.: La esquina de Doña Rosa"
			/>
			<div class="flex justify-end gap-2">
				<Button variant="secondary" onclick={() => (terrenoAbierto = false)} disabled={renombrar.pending}>
					Cancelar
				</Button>
				<Button variant="brand" type="submit" loading={renombrar.pending}>
					{renombrar.pending ? 'Guardando…' : 'Guardar'}
				</Button>
			</div>
		</form>
	</Modal>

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
				aria-label="Opciones del world"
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
				<button
					type="button"
					role="menuitem"
					class="block w-full cursor-pointer rounded-lg px-3 py-2 text-left text-body text-ink-900 hover:bg-ink-100"
					onclick={abrirTerreno}
				>
					Nombrar mi terreno
				</button>
				<p class="px-3 pt-2 pb-1 text-micro font-bold tracking-widest text-ink-600 uppercase">
					Sesión
				</p>
				{#if session.autenticado}
					<p class="px-3 pb-1 text-body text-ink-600">Hola, {session.username || 'vecino'}</p>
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

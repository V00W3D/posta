<script lang="ts">
	/**
	 * @component Page
	 * @description Feed clásico: la ciudad deriva sola de fondo en loop
	 *              infinito (blur, sin interacción) y el feed va encima.
	 *              Publicar cae en el terreno propio. Explorar vive en /mapa.
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { createResource, createAction } from '$lib/core/async.svelte';
	import { worldApi, type Parcela } from '$lib/features/world/api';
	import { session } from '$lib/stores/session.svelte';
	import { authApi } from '$lib/features/auth/api';
	import { toast } from '$lib/stores/toast.svelte';
	import FeedCard from '$lib/features/world/FeedCard.svelte';
	import MisDatos from '$lib/features/world/MisDatos.svelte';
	import NavFlotante from '$lib/features/world/NavFlotante.svelte';
	import PostaForm from '$lib/features/postas/PostaForm.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import Skeleton from '$lib/design-system/primitives/Skeleton.svelte';
	import { MapPin, PenLine } from '@lucide/svelte';
	import type { Posta } from '$lib/domain/posta';

	const LIMITE = 20;
	const ciudad = createResource(worldApi.plots);

	let feed: Posta[] = $state([]);
	let cargando = $state(true);
	let trayendoMas = $state(false);
	let hayMas = $state(true);
	let errorFeed: string | null = $state(null);
	let formAbierto = $state(false);
	let terrenoAbierto = $state(false);
	let terrenoNombre = $state('');
	let datosAbiertos = $state(false);
	let centinela: HTMLDivElement | null = $state(null);
	let scroller: HTMLElement | null = $state(null);
	// Propósito: parallax Steam: el fondo baja a 0.3× del scroll (transform
	// barato en el wrapper, no toca el loop de deriva del canvas).
	// Qué falla si: se recalcula por scroll sin throttle y jankea.
	// Efecto: factor 0.3, desactivado con reduced-motion.
	let fondoY = $state(0);
	let parallaxFrame = 0;
	function alScroll() {
		if (parallaxFrame) return;
		parallaxFrame = requestAnimationFrame(() => {
			parallaxFrame = 0;
			const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
			fondoY = reduce ? 0 : (scroller?.scrollTop ?? 0) * 0.3;
		});
	}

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

	let observador: IntersectionObserver | null = null;

	onMount(() => {
		ciudad.load();
		void cargarFeed(true);
		observador = new IntersectionObserver(
			(entradas) => {
				if (entradas[0]?.isIntersecting && hayMas && !cargando && !trayendoMas && !errorFeed) {
					void cargarFeed(false);
				}
			},
			{ rootMargin: '320px' }
		);
		if (centinela) observador.observe(centinela);
		return () => observador?.disconnect();
	});

	$effect(() => {
		if (centinela && observador) observador.observe(centinela);
	});

	let terrenoDe = $derived.by(() => {
		const mapa = new Map<string, string>();
		for (const p of ciudad.data ?? []) mapa.set(p.username, p.terreno_nombre);
		return mapa;
	});
	let parcelaDe = $derived.by(() => {
		const mapa = new Map<string, string>();
		for (const p of ciudad.data ?? []) mapa.set(p.username, `${p.plot.x},${p.plot.y}`);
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

	function abrirTerreno() {
		if (!session.autenticado) {
			void goto('/login');
			return;
		}
		terrenoNombre = miTerreno ?? '';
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
	}
</script>

<svelte:head><title>Feed — Posta</title></svelte:head>

<div class="relative flex h-dvh flex-col overflow-hidden">
	<!-- Fondo ambiente: UNA caja en loop infinito (tile repetido + animación
	en background-position, sin canvas ni datos: escala a 1M de users). -->
	<div class="fondo-cubos absolute inset-0" aria-hidden="true" style={`transform: translateY(${fondoY}px)`}>
	</div>

	<NavFlotante vista="feed" />

	<main bind:this={scroller} onscroll={alScroll} class="relative z-10 flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-3 pt-20 pb-4">
		<div class="anim-entrada w-[95%] rounded-none border border-ink-300 bg-paper p-4 shadow-lg sm:w-[80%] sm:max-w-5xl">
			{#if session.autenticado}
				<div class="mb-3 flex flex-wrap items-center justify-between gap-2">
					<p class="text-caption text-ink-700">Hola, <strong>{session.username}</strong></p>
					<div class="flex items-center gap-3">
						<button
							type="button"
							class="cursor-pointer text-caption underline hover:text-brand"
							onclick={() => {
								if (!session.autenticado) void goto('/login');
								else datosAbiertos = true;
							}}
						>
							Mis datos
						</button>
						<button
							type="button"
							class="cursor-pointer text-caption underline hover:text-brand"
							onclick={salir}
						>
							Salir
						</button>
					</div>
				</div>
			{/if}

			<button
				type="button"
				class="flex w-full cursor-pointer items-center gap-3 rounded-none border border-ink-300 bg-paper-raised p-4 text-left hover:border-brand"
				onclick={publicar}
				aria-label="Publicar una posta"
			>
				<span
					aria-hidden="true"
					class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink-900 font-display text-lg font-black text-white"
				>
					{session.autenticado ? (session.username ?? '?').slice(0, 1).toUpperCase() : '?'}
				</span>
				<span class="text-body text-ink-600">¿Qué contás hoy?</span>
			</button>
			{#if session.autenticado}
				<div class="mb-3 mt-3 rounded-none border border-ink-300 bg-paper-raised p-4">
					<p class="text-body text-ink-700">
						Publicás en <strong>{miTerreno ?? 'tu terreno'}</strong> como {session.username}.
						<button
							type="button"
							class="cursor-pointer text-caption underline hover:text-brand"
							onclick={abrirTerreno}
						>
							Renombrar terreno
						</button>
					</p>
				</div>
			{/if}

			<h2 class="mb-2 mt-8 px-1 font-display text-lg font-bold text-ink-900">Lo último</h2>
			{#if cargando}
				<div class="flex flex-col gap-3" aria-busy="true">
					<Skeleton variant="rect" height="120px" />
					<Skeleton variant="rect" height="120px" />
					<Skeleton variant="text" width="30%" />
				</div>
			{:else if errorFeed}
				<div class="rounded-none border border-ink-300 bg-paper-raised py-10 text-center">
					<p class="mb-3 text-body text-danger">{errorFeed}</p>
					<Button variant="secondary" onclick={() => cargarFeed(true)}>Reintentar</Button>
				</div>
			{:else if feed.length === 0}
				<div class="rounded-none border border-dashed border-ink-300 bg-paper-raised p-8 text-center">
					<MapPin size={28} aria-hidden="true" class="mx-auto mb-2 text-brand" />
					<p class="font-display text-lg font-bold text-ink-900">Todavía no hay nada por acá</p>
					<p class="mx-auto mt-1 max-w-sm text-body text-ink-600">
						Cuando la gente publique, lo vas a ver en tu feed. Si querés, arrancá vos con la
						primera.
					</p>
					<div class="mt-4 flex justify-center">
						<Button variant="brand" onclick={publicar}>
							<PenLine size={15} aria-hidden="true" />
							<span>Publicar la primera posta</span>
						</Button>
					</div>
				</div>
			{:else}
				<div class="flex flex-col divide-y divide-ink-200">
					{#each feed as p (p.id)}
						<div class="py-3 first:pt-0 last:pb-0">
							<FeedCard posta={p} terreno={terrenoDe.get(p.author_username) ?? null} parcela={parcelaDe.get(p.author_username) ?? null} onresolver={() => cargarFeed(true)} />
						</div>
					{/each}
				</div>
					{#if hayMas}
						<div bind:this={centinela} class="pt-2 text-center">
							<button
								type="button"
								class="min-h-[44px] cursor-pointer px-4 py-3 text-body font-semibold text-ink-600 underline underline-offset-4 hover:text-brand"
								onclick={() => cargarFeed(false)}
								disabled={trayendoMas}
							>
								{trayendoMas ? 'Trayendo…' : 'Ver más'}
							</button>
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

	<MisDatos open={datosAbiertos} onclose={() => (datosAbiertos = false)} onguardado={() => ciudad.reload()} />
</div>

<style>
	.anim-entrada {
		animation: entrada-feed 180ms ease-out;
	}
	@keyframes entrada-feed {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}
	/* Fondo: UNA caja iso como tile repetido, en loop por background-position.
	 * Sin canvas ni datos: escala a cualquier cantidad de users. El período
	 * del loop es exactamente el tamaño del tile (96×48), sin saltos. */
	.fondo-cubos {
		background-color: #e8eef2;
		background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='96' height='48' viewBox='0 0 96 48'%3E%3Cpolygon points='48,4 92,26 48,48 4,26' fill='%23f5f1ea' stroke='%234a6079' stroke-width='1.5'/%3E%3C/svg%3E");
		animation: deriva-fondo 24s linear infinite;
	}
	@keyframes deriva-fondo {
		from {
			background-position: 0 0;
		}
		to {
			background-position: 96px 48px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.anim-entrada {
			animation: none;
		}
		.fondo-cubos {
			animation: none;
		}
	}
</style>

<script lang="ts">
	/**
	 * @component Page
	 * @description Feed clásico sobre fondo sólido: publicar cae en el
	 *              perfil propio. Explorar vive en /mapa.
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { createResource } from '$lib/core/async.svelte';
	import { worldApi } from '$lib/features/world/api';
	import { session } from '$lib/stores/session.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import FeedCard from '$lib/features/world/FeedCard.svelte';
	import MisDatos from '$lib/features/world/MisDatos.svelte';
	import TiendaCard from '$lib/features/world/TiendaCard.svelte';
	import PostaForm from '$lib/features/postas/PostaForm.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import Skeleton from '$lib/design-system/primitives/Skeleton.svelte';
	import { LayoutList, MapPin, PenLine, Tag } from '@lucide/svelte';
	import type { Posta } from '$lib/domain/posta';

	const LIMITE = 20;
	const TIENDA_CATS = ['venta_oferta', 'servicio'];
	const ciudad = createResource(worldApi.plots);

	let feed: Posta[] = $state([]);
	let cargando = $state(true);
	let trayendoMas = $state(false);
	let hayMas = $state(true);
	let errorFeed: string | null = $state(null);
	let formAbierto = $state(false);
	let datosAbiertos = $state(false);
	let centinela: HTMLDivElement | null = $state(null);

	// Propósito: ?q=&zona=&categoria=&autor=&orden= filtran en el backend
	// (buscarPostas); ?vista=tienda muestra la grilla compacta; al cambiar
	// cualquiera se recarga el feed desde cero.
	let zona = $derived(page.url.searchParams.get('zona')?.trim() || '');
	let texto = $derived(page.url.searchParams.get('q')?.trim() || '');
	let categoria = $derived(page.url.searchParams.get('categoria')?.trim() || '');
	let orden = $derived(
		page.url.searchParams.get('orden') === 'vencen-pronto'
			? ('vencen-pronto' as const)
			: ('nuevas' as const)
	);
	let vista = $derived(page.url.searchParams.get('vista') === 'tienda' ? 'tienda' : 'todos');
	// SOC-04: ?origen=siguiendo filtra a seguidos + grupos miembro (buscarPostas).
	// Compone con la vista Todos/Tienda: filtra dentro de la vista actual.
	let origen = $derived(page.url.searchParams.get('origen') === 'siguiendo' ? 'siguiendo' : 'todo');
	let hayFiltros = $derived(!!(zona || texto || categoria));
	$effect(() => {
		void zona;
		void texto;
		void categoria;
		void orden;
		void vista;
		void origen;
		void cargarFeed(true);
	});

	// Propósito: cambia filtros/orden preservando el resto y recargando desde cero.
	function irFeed(parche: Record<string, string | undefined>) {
		const q = new URLSearchParams(page.url.searchParams.toString());
		for (const [k, v] of Object.entries(parche)) {
			if (v) q.set(k, v);
			else q.delete(k);
		}
		const qs = q.toString();
		void goto(qs ? `/feed?${qs}` : '/feed');
	}

	// Propósito: cambia de vista preservando filtros y orden.
	function irVista(v: 'todos' | 'tienda') {
		irFeed({ vista: v === 'tienda' ? 'tienda' : undefined });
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
			const limite = vista === 'tienda' ? 50 : LIMITE;
			const cats = vista === 'tienda' ? TIENDA_CATS.join(',') : categoria || undefined;
			const lote = await worldApi.feed(limite, offset, {
				...(zona ? { zona } : {}),
				...(cats ? { categoria: cats } : {}),
				...(texto ? { q: texto } : {}),
				...(origen === 'siguiendo' ? { origen: 'siguiendo' as const } : {}),
				orden
			});
			feed = desdeCero ? lote : [...feed, ...lote];
			hayMas = vista === 'tienda' ? lote.length === 50 : lote.length === LIMITE;
		} catch (e) {
			errorFeed = e instanceof Error ? e.message : 'No se pudo cargar el feed';
		} finally {
			cargando = false;
			trayendoMas = false;
		}
	}

	let observador: IntersectionObserver | null = null;

	onMount(() => {
		ciudad.load();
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

	function trasCrear() {
		formAbierto = false;
		toast.show('success', '¡Posta publicada!');
		void cargarFeed(true);
		ciudad.reload();
	}

	// Propósito: tras guardar/desguardar se refleja el toggle sin perder
	// el scroll (flip local del item afectado).
	function trasGuardar(id: string) {
		feed = feed.map((p) =>
			p.id === id
				? {
						...p,
						guardada: !p.guardada,
						n_guardados: Math.max(0, (p.n_guardados ?? 0) + (p.guardada ? -1 : 1))
					}
				: p
		);
	}

	async function publicar() {
		if (!session.autenticado) {
			await goto('/login');
			return;
		}
		formAbierto = true;
	}

	// DIS-02: el botón Publicar del Shell llega como /feed?publicar=1.
	$effect(() => {
		if (page.url.searchParams.get('publicar') === '1' && session.autenticado) {
			formAbierto = true;
		}
	});

	function cerrarForm() {
		formAbierto = false;
		irFeed({ publicar: undefined });
	}

</script>

<svelte:head><title>Feed — Posta</title></svelte:head>

<div class="relative flex h-dvh flex-col overflow-hidden bg-ink-200">

	<div class="flex min-h-0 flex-1 flex-col items-center pt-4 pb-4">
		<div class="anim-entrada w-[95%] rounded-none border-2 border-ink-700 bg-paper p-4 sm:w-[80%] sm:max-w-5xl">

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

			<h2 class="mb-2 mt-8 px-1 font-display text-lg font-bold text-ink-900">Lo último</h2>
			<form
				class="mb-2 flex flex-wrap items-end gap-2 px-1"
				role="search"
				aria-label="Filtros del feed"
				onsubmit={(e) => {
					e.preventDefault();
					const datos = new FormData(e.currentTarget);
					irFeed({
						q: String(datos.get('q') ?? '').trim() || undefined,
						categoria: String(datos.get('categoria') ?? '').trim() || undefined,
						orden: String(datos.get('orden') ?? 'nuevas')
					});
				}}
			>
				<label class="flex min-w-40 flex-1 flex-col gap-1 text-body font-bold text-ink-900">
					Buscar
					<input
						type="search"
						name="q"
						value={texto}
						placeholder="Título o cuerpo…"
						class="min-h-[44px] border border-ink-300 bg-paper-raised px-3 font-normal"
					/>
				</label>
				<label class="flex flex-col gap-1 text-body font-bold text-ink-900">
					Categoría
					<input
						type="text"
						name="categoria"
						value={categoria}
						placeholder="slug…"
						class="min-h-[44px] w-32 border border-ink-300 bg-paper-raised px-3 font-normal"
					/>
				</label>
				<label class="flex flex-col gap-1 text-body font-bold text-ink-900">
					Orden
					<select name="orden" value={orden} class="min-h-[44px] border border-ink-300 bg-paper-raised px-3 font-normal">
						<option value="nuevas">Más nuevas</option>
						<option value="vencen-pronto">Vencen pronto</option>
					</select>
				</label>
				<Button variant="secondary" type="submit">Filtrar</Button>
				{#if hayFiltros}
					<Button variant="ghost" type="button" onclick={() => goto('/feed')}>Quitar filtros</Button>
				{/if}
			</form>
			<nav aria-label="Origen del feed" class="mb-2 px-1">
			<div role="tablist" aria-label="Origen del feed" class="flex gap-2">
				<button
					type="button"
					role="tab"
					aria-selected={origen === 'todo' ? 'true' : 'false'}
					aria-label="Ver todo"
					class="flex min-h-[44px] cursor-pointer items-center gap-2 border px-3 text-body font-bold {origen === 'todo'
						? 'border-ink-900 bg-ink-900 text-white'
						: 'border-ink-300 bg-paper-raised text-ink-900 hover:border-brand'}"
					onclick={() => irFeed({ origen: undefined })}
				>
					<span>Todo</span>
				</button>
				<button
					type="button"
					role="tab"
					aria-selected={origen === 'siguiendo' ? 'true' : 'false'}
					aria-label="Ver seguidos"
					class="flex min-h-[44px] cursor-pointer items-center gap-2 border px-3 text-body font-bold {origen === 'siguiendo'
						? 'border-ink-900 bg-ink-900 text-white'
						: 'border-ink-300 bg-paper-raised text-ink-900 hover:border-brand'}"
					onclick={() => irFeed({ origen: 'siguiendo' })}
				>
					<span>Siguiendo</span>
				</button>
			</div>
		</nav>
		<nav aria-label="Vistas del feed" class="sticky top-0 z-10 -mx-4 mb-2 bg-paper px-4 py-2">
				<div role="tablist" aria-label="Vistas del feed" class="flex gap-2">
					<button
						type="button"
						role="tab"
						aria-selected={vista === 'todos' ? 'true' : 'false'}
						aria-current={vista === 'todos' ? 'page' : undefined}
						aria-label="Ver todos"
						class="flex min-h-[44px] cursor-pointer items-center gap-2 border px-3 text-body font-bold {vista === 'todos'
							? 'border-ink-900 bg-ink-900 text-white'
							: 'border-ink-300 bg-paper-raised text-ink-900 hover:border-brand'}"
						onclick={() => irVista('todos')}
					>
						<LayoutList size={16} aria-hidden="true" />
						<span>Todos</span>
					</button>
					<button
						type="button"
						role="tab"
						aria-selected={vista === 'tienda' ? 'true' : 'false'}
						aria-current={vista === 'tienda' ? 'page' : undefined}
						aria-label="Ver tienda"
						class="flex min-h-[44px] cursor-pointer items-center gap-2 border px-3 text-body font-bold {vista === 'tienda'
							? 'border-ink-900 bg-ink-900 text-white'
							: 'border-ink-300 bg-paper-raised text-ink-900 hover:border-brand'}"
						onclick={() => irVista('tienda')}
					>
						<Tag size={16} aria-hidden="true" />
						<span>Tienda</span>
					</button>
				</div>
			</nav>
			{#if zona}
				<p class="mb-2 px-1">
					<button
						type="button"
						class="min-h-[44px] cursor-pointer rounded-none border border-ink-300 bg-paper-raised px-3 text-body font-bold text-ink-900 hover:border-brand"
						aria-label={`Limpiar filtro de zona ${zona}`}
						onclick={() => goto('/feed')}
					>
						Zona: {zona} ✕
					</button>
				</p>
			{/if}
			{#if origen === 'siguiendo' && !session.autenticado && !cargando}
			<div class="rounded-none border border-dashed border-ink-300 bg-paper-raised p-8 text-center">
				<p class="font-display text-lg font-bold text-ink-900">Entrá para ver lo de tu gente</p>
				<p class="mx-auto mt-1 max-w-sm text-body text-ink-600">
					El feed Siguiendo muestra las postas de las personas, empresas y grupos que seguís.
				</p>
				<div class="mt-4 flex justify-center gap-2">
					<Button variant="brand" onclick={() => goto('/login?redirect=/feed?origen=siguiendo')}>Iniciar sesión</Button>
				</div>
			</div>
		{:else if cargando}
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
					<p class="font-display text-lg font-bold text-ink-900">
						{hayFiltros ? 'Nada con esos filtros' : origen === 'siguiendo' ? 'Todavía no seguís a nadie' : 'Todavía no hay nada por acá'}
					</p>
					<p class="mx-auto mt-1 max-w-sm text-body text-ink-600">
						{hayFiltros
							? 'Probá quitar filtros o buscar otra palabra para ver más postas.'
							: origen === 'siguiendo'
								? 'Recorré el mapa, abrí una caja que te guste y seguila para ver sus postas acá.'
								: 'Cuando la gente publique, lo vas a ver en tu feed. Si querés, arrancá vos con la primera.'}
					</p>
					<div class="mt-4 flex justify-center gap-2">
						{#if origen === 'siguiendo' && !hayFiltros}
							<Button variant="secondary" onclick={() => goto('/mapa')}>Explorar el mapa</Button>
						{/if}
						{#if hayFiltros}
							<Button variant="secondary" onclick={() => goto('/feed')}>Quitar filtros</Button>
						{/if}
						<Button variant="brand" onclick={publicar}>
							<PenLine size={15} aria-hidden="true" />
							<span>Publicar la primera posta</span>
						</Button>
					</div>
				</div>
			{:else}
				{#if vista === 'tienda'}
					<div
						role="tabpanel"
						aria-label="Tienda"
						class="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6"
					>
						{#each feed as p (p.id)}
							<TiendaCard posta={p} />
						{/each}
					</div>
				{:else}
				<div class="flex flex-col divide-y divide-ink-200">
					{#each feed as p (p.id)}
						<div class="py-3 first:pt-0 last:pb-0">
							<FeedCard posta={p} onresolver={() => cargarFeed(true)} onguardar={() => trasGuardar(p.id)} />
						</div>
					{/each}
				</div>
				{/if}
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
	</div>
	<Modal bind:open={formAbierto} title="Nueva posta" onclose={cerrarForm}>
		<PostaForm oncreated={trasCrear} oncancel={cerrarForm} />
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
	@media (prefers-reduced-motion: reduce) {
		.anim-entrada {
			animation: none;
		}
	}
</style>

<script lang="ts">
	/**
	 * @component PostaDetailPage
	 * @description Detalle de una posta: título, cuerpo completo, metadatos y
	 *              mapa embebido (reutiliza leaflet.ts con carga diferida).
	 *              No hay endpoint GET /postas/:id en el backend: se lista la
	 *              cartelera y se busca por id en cliente. SPA estática con
	 *              fallback a index.html: esta ruta dinámica se resuelve en el
	 *              cliente, no se prerenderiza.
	 */
	import { onMount, onDestroy, tick } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { createResource } from '$lib/core/async.svelte';
	import { postasApi } from '$lib/features/postas/api';
	import { categorias } from '$lib/stores/categorias.svelte';
	import { cargarLeaflet, iconoMarcador } from '$lib/features/mapa/leaflet';
	import { formatoFechaSeguro, fechaPortada } from '$lib/utils/format';
	import Masthead from '$lib/features/postas/Masthead.svelte';
	import Badge from '$lib/design-system/primitives/Badge.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Skeleton from '$lib/design-system/primitives/Skeleton.svelte';
	import { MapPin } from '@lucide/svelte';

	const postas = createResource(postasApi.listar);

	/** Id de la URL; la posta sale de la cartelera (sin endpoint propio). */
	let id = $derived(page.params.id ?? '');
	let posta = $derived(postas.data?.find((p) => p.id === id));
	let accent = $derived(posta ? categorias.acentoDe(posta.categoria) : 'var(--color-brand)');

	let mapaEl: HTMLDivElement | null = $state(null);
	let mapa: { remove: () => void } | null = null;

	const fecha = fechaPortada();

	onMount(() => {
		categorias.load();
		postas.load().then(() => void montarMapa());
	});

	// Propósito: si el id cambia sin remontar (navegación cliente), recarga
	// datos y remonta el mapa con cleanup del anterior.
	$effect(() => {
		const actual = id;
		if (!actual) return;
		mapa?.remove();
		mapa = null;
		void postas.load().then(() => void montarMapa());
	});

	onDestroy(() => mapa?.remove());

	// Propósito: monta un mapa simple centrado en la posta (solo si tiene coords).
	async function montarMapa() {
		await tick();
		const p = postas.data?.find((x) => x.id === id);
		if (!p || p.lat === null || p.lng === null || !mapaEl) return;
		const L = await cargarLeaflet();
		const m = L.map(mapaEl, { center: [p.lat, p.lng], zoom: 15, scrollWheelZoom: false });
		L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
			maxZoom: 19,
			attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
		}).addTo(m);
		L.marker([p.lat, p.lng], { icon: iconoMarcador(L, 'idle') }).addTo(m);
		mapa = m;
	}
</script>

<svelte:head><title>{posta ? `${posta.titulo} — Posta` : 'Posta — Posta'}</title></svelte:head>

<Masthead {fecha} />

<main class="mx-auto max-w-3xl px-4 py-8">
	<Button variant="ghost" size="sm" onclick={() => goto('/')}>← Volver a la cartelera</Button>

	{#if postas.loading}
		<div class="mt-6 flex flex-col gap-3">
			<Skeleton variant="text" width="30%" />
			<Skeleton variant="text" width="80%" height="1.5rem" />
			<Skeleton variant="rect" height="6rem" />
		</div>
	{:else if postas.error}
		<div class="py-16 text-center">
			<p class="mb-3 text-body text-danger">{postas.error?.message}</p>
			<Button variant="secondary" onclick={() => postas.reload()}>Reintentar</Button>
		</div>
	{:else if !posta}
		<div class="py-16 text-center">
			<p class="mb-1 font-display text-display-sm text-ink-900">Esa posta no existe</p>
			<p class="mb-4 text-body text-ink-600">Capaz se borró o el enlace está mal.</p>
			<Button variant="secondary" onclick={() => goto('/')}>Volver a la cartelera</Button>
		</div>
	{:else}
		<article class="mt-6 border border-ink-200 bg-paper-raised px-6 pt-6 pb-5" style="border-top: 2px solid {accent}; border-radius: var(--radius-xs);">
			<div class="mb-3 flex items-center gap-2">
				<Badge color={accent}>{categorias.etiquetaDe(posta.categoria)}</Badge>
				{#if posta.resolved}
					<Badge color="var(--color-success)">Resuelta</Badge>
				{/if}
			</div>
			<h1 class="font-display text-3xl font-semibold text-ink-900">{posta.titulo}</h1>
			{#if posta.cuerpo}
				<p class="mt-3 text-body leading-relaxed whitespace-pre-wrap text-ink-700">{posta.cuerpo}</p>
			{/if}
			<footer class="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-ink-200 pt-3 text-caption text-ink-600">
				<span>{posta.author_username}</span>
				<span>·</span>
				<span>{posta.zone ?? 'Sin zona'}</span>
				<span>·</span>
				<time datetime={posta.created_at}>{formatoFechaSeguro(posta.created_at)}</time>
			</footer>
		</article>

		{#if posta.lat !== null && posta.lng !== null}
			<section class="mt-4" aria-label="Ubicación de la posta">
				<div bind:this={mapaEl} class="h-64 w-full border border-ink-200"></div>
				<a
					class="mt-2 inline-flex items-center gap-1 text-caption text-ink-600 hover:text-ink-900"
					href="https://www.google.com/maps/search/?api=1&query={posta.lat},{posta.lng}"
					target="_blank"
					rel="noopener noreferrer"
				>
					<MapPin size={13} />
					<span>abrir en mapa externo</span>
				</a>
			</section>
		{/if}
	{/if}
</main>

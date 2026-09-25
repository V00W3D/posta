<script lang="ts">
	/**
	 * @component Page
	 * @description Tablero libre: papelitos arrastrables sobre un paño con
	 *              scroll horizontal. Lee /postas, ubica en abanico las que no
	 *              traen posición y persiste al soltar (throttle 500 ms).
	 *              Alternativa lista con link a / para accesibilidad.
	 */

	import { onMount } from 'svelte';
	import { createResource } from '$lib/core/async.svelte';
	import { postasApi } from '$lib/features/postas/api';
	import { anchoPano, posicionInicial } from '$lib/features/postas/tablero';
	import { categorias } from '$lib/stores/categorias.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import PostaFlip from '$lib/features/postas/PostaFlip.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';

	const postas = createResource(postasApi.listar);
	let pos = $state(new Map<string, { x: number; y: number }>());
	let ultimoEnvio = 0;
	let pendientes = new Map<string, { x: number; y: number }>();
	let ancho = $derived(anchoPano((postas.data ?? []).length));

	onMount(() => {
		categorias.load();
		postas.load().then(() => sembrar());
	});

	/** Siembra posiciones en abanico para las que llegan con NULL. */
	function sembrar() {
		const m = new Map(pos);
		(postas.data ?? []).forEach((p, i) => {
			if (!m.has(p.id)) {
				m.set(p.id, p.pos_x != null && p.pos_y != null ? { x: p.pos_x, y: p.pos_y } : posicionInicial(i));
			}
		});
		pos = m;
	}

	/** Rueda vertical → scroll lateral (con Shift ya lo hace el navegador). */
	function ruedaHorizontal(nodo: HTMLElement): { destroy(): void } {
		const girar = (e: WheelEvent) => {
			if (e.shiftKey || e.deltaY === 0) return;
			const max = nodo.scrollWidth - nodo.clientWidth;
			if (max <= 0) return;
			const antes = nodo.scrollLeft;
			nodo.scrollLeft += e.deltaY;
			if (nodo.scrollLeft !== antes) e.preventDefault();
		};
		nodo.addEventListener('wheel', girar, { passive: false });
		return { destroy: () => nodo.removeEventListener('wheel', girar) };
	}

	/** Persiste al soltar, con throttle de 500 ms y cola del último. */
	async function mover(id: string, x: number, y: number) {
		pos = new Map(pos).set(id, { x, y });
		pendientes.set(id, { x, y });
		const ahora = Date.now();
		if (ahora - ultimoEnvio < 500) return;
		ultimoEnvio = ahora;
		const lote = new Map(pendientes);
		pendientes.clear();
		for (const [pid, p] of lote) {
			try {
				await postasApi.mover(pid, p.x, p.y);
			} catch {
				toast.show('error', 'No se pudo guardar la posición');
			}
		}
	}
</script>

<svelte:head><title>Tablero — Posta</title></svelte:head>

<header class="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 pt-6">
	<h1 class="font-display text-xl font-semibold">Tablero libre</h1>
	<nav class="flex gap-2" aria-label="Vistas">
		<a href="/" class="text-caption underline hover:text-brand">Ver como lista</a>
	</nav>
</header>

<main class="mx-auto max-w-5xl px-4 py-4">
	{#if postas.loading}
		<p class="text-body text-ink-600" role="status">Cargando tablero…</p>
	{:else if postas.error}
		<div class="py-16 text-center">
			<p class="mb-3 text-body text-danger">{postas.error?.message}</p>
			<Button variant="secondary" onclick={() => postas.reload().then(() => sembrar())}>Reintentar</Button>
		</div>
	{:else}
		<div
			class="relative overflow-x-auto border border-ink-200"
			style="min-height: 780px"
			aria-label="Tablero de papelitos arrastrables"
			use:ruedaHorizontal
		>
			<div class="relative" style="min-height: 780px; min-width: {ancho}px">
				{#each postas.data ?? [] as p, i (p.id)}
					<PostaFlip
						posta={p}
						x={pos.get(p.id)?.x ?? posicionInicial(i).x}
						y={pos.get(p.id)?.y ?? posicionInicial(i).y}
						onmover={mover}
						onchange={() => postas.reload().then(() => sembrar())}
					/>
				{/each}
			</div>
		</div>
		<!-- Alternativa lista accesible -->
		<section aria-label="Alternativa en lista" class="mt-6">
			<h2 class="text-body font-semibold">Todas en lista</h2>
			<ul class="mt-2 list-disc pl-5">
				{#each postas.data ?? [] as p (p.id)}
					<li><a href="/postas/{p.id}" class="underline hover:text-brand">{p.titulo}</a></li>
				{/each}
			</ul>
		</section>
	{/if}
</main>

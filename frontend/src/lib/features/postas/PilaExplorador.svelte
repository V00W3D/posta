<script lang="ts">
	/**
	 * @component PilaExplorador
	 * @description Panel lateral fijo del explorador de pila: header con conteo,
	 *              buscador, orden segmentado y mini-fichas; el click abre un
	 *              Modal + PostaDetalles propio con retorno de foco al disparador.
	 */
	import type { Posta } from '$lib/domain/posta';
	import { ordenarExplorador, type OrdenPila } from '$lib/features/postas/tablero';
	import { papelDeCategoria } from '$lib/features/postas/papel';
	import { categorias } from '$lib/stores/categorias.svelte';
	import { haceRelativo } from '$lib/utils/format';
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import { Pin, RotateCw, X } from '@lucide/svelte';
	import PostaDetalles from '$lib/features/postas/PostaDetalles.svelte';
	import ZonaBadge from '$lib/features/postas/ZonaBadge.svelte';

	interface Props {
		postas: Posta[];
		onclose: () => void;
		onchange?: () => void;
		onciclar?: () => void;
	}

	let { postas, onclose, onchange, onciclar }: Props = $props();

	let busqueda = $state('');
	let orden: OrdenPila = $state('recientes');
	let detalle: Posta | null = $state(null);
	let detalleAbierto = $state(false);
	let disparador: HTMLElement | null = $state(null);
	let panelRef: HTMLElement | null = $state(null);

	const ORDENES: { id: OrdenPila; etiqueta: string }[] = [
		{ id: 'recientes', etiqueta: 'Recientes' },
		{ id: 'antiguas', etiqueta: 'Antiguas' },
		{ id: 'categoria', etiqueta: 'Categoría' },
		{ id: 'az', etiqueta: 'A–Z' }
	];

	let fichas = $derived(
		ordenarExplorador(
			postas.map((p) => ({
				id: p.id,
				titulo: p.titulo,
				autor: p.author_username ?? 'Alguien',
				creada: p.created_at,
				categoria: p.categoria
			})),
			orden
		).filter((f) => {
			const q = busqueda.trim().toLowerCase();
			if (!q) return true;
			return (
				f.titulo.toLowerCase().includes(q) ||
				f.autor.toLowerCase().includes(q) ||
				categorias.etiquetaDe(f.categoria).toLowerCase().includes(q)
			);
		})
	);

	function postaDe(id: string): Posta | undefined {
		return postas.find((p) => p.id === id);
	}

	// Propósito: abre el detalle propio reusando Modal + PostaDetalles;
	// guarda el disparador para devolverle el foco al cerrar.
	function abrir(id: string, e: MouseEvent | KeyboardEvent) {
		disparador = e.currentTarget as HTMLElement | null;
		detalle = postaDe(id) ?? null;
		detalleAbierto = detalle !== null;
	}

	function cerrarDetalle() {
		detalleAbierto = false;
		detalle = null;
		disparador?.focus?.();
		disparador = null;
	}

	function teclaPanel(e: KeyboardEvent) {
		if (e.key === 'Escape' && !detalleAbierto) onclose();
	}

	$effect(() => {
		panelRef?.focus?.();
	});
</script>

<svelte:window onkeydown={teclaPanel} />

<aside
	bind:this={panelRef}
	aria-label="Explorador de la pila, {postas.length} postas"
	tabindex="-1"
	class="explorador panel-feria absolute top-0 right-0 bottom-0 z-40 flex w-72 max-w-full flex-col border-l-2 border-ink-900 bg-paper shadow-lg"
>
	<header class="flex items-center justify-between gap-2 border-b border-ink-300 px-3 py-2">
		<h2 class="text-body font-black text-ink-900">
			<Pin size={15} class="mr-1 inline-block align-middle" aria-hidden="true" />
			{postas.length} postas
		</h2>
		<div class="flex gap-1">
			{#if onciclar}
				<button
					type="button"
					class="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center border border-ink-900 px-2 py-0.5 text-caption font-bold"
					aria-label="Traer la siguiente de la pila al frente"
					title="Rota la pila: la siguiente pasa arriba"
					onclick={onciclar}
				>
					<RotateCw size={15} aria-hidden="true" />
				</button>
			{/if}
			<button
				type="button"
				class="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center border border-ink-900 px-2 py-0.5 text-caption font-bold"
				aria-label="Cerrar el explorador de la pila"
				onclick={onclose}
			>
				<X size={15} aria-hidden="true" />
			</button>
		</div>
	</header>
	<div class="border-b border-ink-300 px-3 py-2">
		<label class="sr-only" for="buscar-pila">Buscar en la pila</label>
		<input
			id="buscar-pila"
			type="search"
			bind:value={busqueda}
			placeholder="Buscar en la pila…"
			class="w-full border border-ink-900 bg-paper px-2 py-1 text-caption text-ink-900 placeholder:text-ink-600"
		/>
		<div role="group" aria-label="Orden de la pila" class="mt-2 flex flex-wrap gap-1">
			{#each ORDENES as o (o.id)}
				<button
					type="button"
					class="cursor-pointer border px-2 py-0.5 text-caption font-bold"
					class:border-ink-900={orden !== o.id}
					class:bg-brand={orden === o.id}
					class:text-paper={orden === o.id}
					aria-pressed={orden === o.id}
					onclick={() => (orden = o.id)}
				>
					{o.etiqueta}
				</button>
			{/each}
		</div>
	</div>
	<ul class="min-h-0 flex-1 overflow-auto px-2 py-2" aria-label="Postas de la pila">
		{#if fichas.length === 0}
			<li class="px-2 py-4 text-caption text-ink-600">Nada coincide, probá con otra búsqueda.</li>
		{/if}
		{#each fichas as f (f.id)}
			{@const p = postaDe(f.id)}
			<li class="mb-1">
				<button
					type="button"
					class="w-full cursor-pointer border-l-4 bg-paper-raised px-2 py-1.5 text-left shadow-sm hover:bg-ink-200"
					style="border-color: {papelDeCategoria(f.categoria).cinta};"
					aria-label="Abrir {f.titulo} de {f.autor}"
					onclick={(e) => abrir(f.id, e)}
				>
					<span class="block truncate text-body font-bold text-ink-900">{f.titulo}</span>
					<span class="mt-0.5 block text-caption text-ink-600">
						{f.autor} · {haceRelativo(f.creada)} · {categorias.etiquetaDe(f.categoria)}
					</span>
				</button>
			</li>
		{/each}
	</ul>
</aside>

{#if detalle}
	<Modal bind:open={detalleAbierto} title={detalle.titulo} onclose={cerrarDetalle}>
		{#if detalle.cuerpo}
			<p class="mt-2 text-body leading-relaxed whitespace-pre-wrap text-ink-700">
				{detalle.cuerpo}
			</p>
		{/if}
		<p class="mt-2 flex items-center gap-1 text-caption text-ink-600">
			<ZonaBadge zone={detalle.zone} />
			<span>· {detalle.author_username || 'Alguien'} · {haceRelativo(detalle.created_at)}</span>
		</p>
		<PostaDetalles items={detalle.items ?? []} />
		<div class="mt-4">
			<a href="/postas/{detalle.id}" class="inline-block text-caption underline hover:text-brand">
				ver detalle
			</a>
		</div>
	</Modal>
{/if}

<style>
	.panel-feria {
		border: 2px solid var(--color-ink-900);
		background: var(--color-paper);
		box-shadow: var(--shadow-md);
	}
	.explorador {
		animation: entrar var(--duration-base) var(--ease-out);
	}
	@media (prefers-reduced-motion: reduce) {
		.explorador {
			animation: none;
		}
	}
	@keyframes entrar {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}
</style>

<!--
TYPE: Functional
ROLE: Panel lateral de filtros del feed (UI-07).
RESPONSIBILITY: Buscar por texto y filtrar por propiedad; todo vive en la URL.
MAIN OPERATION: Ninguna propia; emite onSearch/onCanal/onClear y el padre navega.
-->
<script lang="ts">
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import type { Canal, FeedQuery } from './filtros';

	type Props = {
		query: FeedQuery;
		nActive: number;
		onSearch: (q: string | undefined) => void;
		onCanal: (canal: Canal | null) => void;
		onClear: () => void;
		onClose: () => void;
	};

	let { query, nActive, onSearch, onCanal, onClear, onClose }: Props = $props();

	// Propósito: borrador local; se aplica con Buscar o Enter, no por tecla.
	let draft = $state(query.q);
	$effect(() => {
		draft = query.q;
	});

	const CANALES: { id: Canal | null; label: string; detail: string }[] = [
		{ id: null, label: 'Todos', detail: 'Todo el muro sin recortes' },
		{ id: 'global', label: 'Global', detail: 'Charla del barrio' },
		{ id: 'mercado', label: 'Mercado', detail: 'Compra, venta y servicios' },
		{ id: 'eventos', label: 'Eventos', detail: 'Salidas y encuentros' },
		{ id: 'ayuda', label: 'Ayuda', detail: 'Favores y manos' },
		{ id: 'alertas', label: 'Alertas', detail: 'Lo que pasa en el barrio' },
		{ id: 'sistema', label: 'Sistema', detail: 'Avisos de la red' }
	];

	const applySearch = (e: SubmitEvent) => {
		e.preventDefault();
		const q = draft.trim();
		onSearch(q ? q : undefined);
	};
</script>

<aside
	aria-label="Filtros del feed"
	class="filtros-dock w-full shrink-0 border-2 border-ink-700 bg-paper-raised"
>
	<div class="flex min-h-[var(--h-header)] items-center gap-3 border-b-2 border-ink-700 px-4 py-3">
		<span class="inline-flex h-9 w-9 items-center justify-center bg-brand text-white" aria-hidden="true">
			<Icon name="SlidersHorizontal" />
		</span>
		<h2 class="font-display text-base font-bold text-ink-900">
			Filtros{#if nActive > 0}<span
					class="ml-2 inline-flex min-h-[24px] min-w-[24px] items-center justify-center bg-brand px-1 text-caption font-bold text-white"
					>{nActive}</span
				>{/if}
		</h2>
		<button
			type="button"
			onclick={onClose}
			aria-label="Cerrar filtros"
			class="ml-auto inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-ink-600 hover:bg-ink-200 hover:text-ink-900"
		>
			<Icon name="X" />
		</button>
	</div>
	<form onsubmit={applySearch} class="border-b border-ink-300 px-4 py-4">
		<label for="filtro-q" class="text-caption font-bold tracking-wide text-ink-600 uppercase"
			>Buscar en el feed</label
		>
		<div class="mt-2 flex gap-2">
			<input
				id="filtro-q"
				type="search"
				bind:value={draft}
				placeholder="Palabras…"
				class="min-h-[44px] min-w-0 flex-1 rounded-none border-2 border-ink-300 bg-paper px-3 py-1 text-body text-ink-900 placeholder:text-ink-500 focus:border-brand focus:outline-none"
			/>
			<button
				type="submit"
				class="inline-flex min-h-[44px] items-center bg-brand px-4 font-semibold text-white hover:brightness-110"
			>
				Buscar
			</button>
		</div>
	</form>
	<fieldset class="px-4 py-4">
		<legend class="text-caption font-bold tracking-wide text-ink-600 uppercase">Canal</legend>
		<div class="mt-2 flex flex-col gap-2">
			{#each CANALES as p (p.label)}
				{@const active = query.canal === p.id}
				<label
					class="flex min-h-[44px] cursor-pointer items-center gap-3 border-2 px-3 py-2 transition-colors {active
						? 'border-brand bg-brand/10'
						: 'border-ink-300 bg-paper hover:border-ink-700'}"
				>
					<input
						type="radio"
						name="filtro-canal"
						class="sr-only"
						checked={active}
						onchange={() => onCanal(p.id)}
					/>
					<span
						aria-hidden="true"
						class="inline-flex h-4 w-4 shrink-0 items-center justify-center border-2 {active
							? 'border-brand bg-brand text-white'
							: 'border-ink-500 text-transparent'} text-caption font-bold"
						>{#if active}<Icon name="Check" />{/if}</span
					>
					<span class="min-w-0">
						<span class="block text-body font-semibold text-ink-900">{p.label}</span>
						<span class="block truncate text-caption text-ink-600">{p.detail}</span>
					</span>
				</label>
			{/each}
		</div>
	</fieldset>
	{#if nActive > 0}
		<div class="border-t border-ink-300 px-4 py-4">
			<button
				type="button"
				onclick={onClear}
				class="inline-flex min-h-[44px] w-full items-center justify-center gap-2 border-2 border-ink-700 bg-ink-900 px-4 font-semibold text-white hover:brightness-125"
			>
				Quitar filtros
			</button>
		</div>
	{/if}
</aside>

<style>
	/* Muelle derecho: en escritorio el panel sale del flujo y se pega a
	   la pared derecha del viewport, a toda altura bajo el encabezado,
	   con su propio desplazamiento. El padre compensa con margen. */
	@media (min-width: 1024px) {
		.filtros-dock {
			position: fixed;
			top: var(--h-header);
			right: 0;
			bottom: 0;
			width: 300px;
			z-index: var(--z-flotante);
			overflow-y: auto;
			border-top: 0;
			border-right: 0;
			border-bottom: 0;
		}
	}
</style>

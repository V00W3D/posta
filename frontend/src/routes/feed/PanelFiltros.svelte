<!--
TYPE: Functional
ROLE: Panel lateral de filtros del feed (UI-07).
RESPONSIBILITY: Buscar por texto y filtrar por propiedad; todo vive en la URL.
MAIN OPERATION: Ninguna propia; emite onSearch/onProp/onClear y el padre navega.
-->
<script lang="ts">
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import type { FeedQuery, Property } from './filtros';

	type Props = {
		query: FeedQuery;
		nActive: number;
		onSearch: (q: string | undefined) => void;
		onProp: (prop: Property | null) => void;
		onClear: () => void;
		onClose: () => void;
	};

	let { query, nActive, onSearch, onProp, onClear, onClose }: Props = $props();

	// Propósito: borrador local; se aplica con Buscar o Enter, no por tecla.
	let draft = $state(query.q);
	$effect(() => {
		draft = query.q;
	});

	const PROPS: { id: Property | null; label: string }[] = [
		{ id: null, label: 'Todas' },
		{ id: 'mercado', label: 'Mercado' },
		{ id: 'ayuda', label: 'Ayuda' },
		{ id: 'aviso', label: 'Avisos' },
		{ id: 'dialogo', label: 'Diálogo' }
	];

	const applySearch = (e: SubmitEvent) => {
		e.preventDefault();
		const q = draft.trim();
		onSearch(q ? q : undefined);
	};
</script>

<aside
	aria-label="Filtros del feed"
	class="w-full shrink-0 rounded-none border-2 border-ink-700 bg-paper p-4 lg:sticky lg:top-4 lg:w-[300px]"
>
	<div class="flex items-center justify-between gap-2">
		<h2 class="font-display text-base font-bold text-ink-900">
			Filtros{#if nActive > 0} ({nActive}){/if}
		</h2>
		<button
			type="button"
			onclick={onClose}
			aria-label="Cerrar filtros"
			class="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-ink-600 hover:text-ink-900"
		>
			<Icon name="X" />
		</button>
	</div>
	<form onsubmit={applySearch} class="mt-3">
		<label for="filtro-q" class="text-body font-semibold text-ink-700">Buscar</label>
		<div class="mt-1 flex gap-2">
			<input
				id="filtro-q"
				type="search"
				bind:value={draft}
				placeholder="Palabras…"
				class="min-h-[44px] min-w-0 flex-1 rounded-none border-2 border-ink-300 bg-paper px-2 py-1 text-body text-ink-900"
			/>
			<Button variant="brand" type="submit">Buscar</Button>
		</div>
	</form>
	<fieldset class="mt-4">
		<legend class="text-body font-semibold text-ink-700">Propiedad</legend>
		<div class="mt-1 flex flex-col">
			{#each PROPS as p (p.label)}
				<label class="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-body text-ink-800">
					<input
						type="radio"
						name="filtro-prop"
						checked={query.prop === p.id}
						onchange={() => onProp(p.id)}
						class="h-4 w-4 accent-[var(--color-brand)]"
					/>
					{p.label}
				</label>
			{/each}
		</div>
	</fieldset>
	{#if nActive > 0}
		<Button variant="secondary" onclick={onClear} class="mt-3">Quitar filtros</Button>
	{/if}
</aside>

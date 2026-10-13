<!--
TYPE: Functional
ROLE: Panel lateral de filtros del feed (UI-07).
RESPONSIBILITY: Borrador local de los filtros del canal activo; cada canal
  tiene su propio conjunto. Se aplica con un solo botón.
MAIN OPERATION: Ninguna propia; emite onPatch y el padre navega.
-->
<script lang="ts">
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import {CONTENT_OPTIONS, OPERACIONES, type FeedQuery} from '$lib/features/posts/receipt';
	import { PAISES, PROVINCIAS_AR } from '$lib/places/zonas';

	type Props = {
		query: FeedQuery;
		nActive: number;
		onPatch: (parche: Record<string, string | undefined>) => void;
		onClear: () => void;
		onClose: () => void;
	};

	let { query, nActive, onPatch, onClear, onClose }: Props = $props();

	// Propósito: borrador local; se aplica con Aplicar, no por tecla.
	// Se inicializa vacío y el $effect.pre lo sincroniza antes de pintar.
	let draftQ = $state('');
	let draftAuthor = $state('');
	let draftGroup = $state('');
	let draftSince = $state('');
	let draftUntil = $state('');
	let draftContent: string[] = $state([]);
	let draftPriceMin = $state('');
	let draftPriceMax = $state('');
	let draftDeal = $state('');
	let draftPlace = $state('');
	$effect.pre(() => {
		draftQ = query.q;
		draftAuthor = query.author;
		draftGroup = query.group;
		draftSince = query.since;
		draftUntil = query.until;
		draftContent = [...query.con];
		draftPriceMin = query.precioMin;
		draftPriceMax = query.precioMax;
		draftDeal = query.operacion;
		draftPlace = query.lugar;
	});

	const sinArroba = (v: string) => v.trim().replace(/^@+/, '');

	const apply = (e: SubmitEvent) => {
		e.preventDefault();
		onClose();
		onPatch({
			q: draftQ.trim() || undefined,
			autor: sinArroba(draftAuthor) || undefined,
			grupo: sinArroba(draftGroup) || undefined,
			desde: draftSince || undefined,
			hasta: draftUntil || undefined,
			foto: undefined,
			con: draftContent.length > 0 ? draftContent.join(',') : undefined,
			precio_min: draftPriceMin.trim() || undefined,
			precio_max: draftPriceMax.trim() || undefined,
			operacion: draftDeal || undefined,
			lugar: draftPlace.trim() || undefined
		});
	};

	const inputCls =
		'min-h-[44px] w-full rounded-none border-2 border-ink-300 bg-paper px-3 py-1 text-body text-ink-900 placeholder:text-ink-500 focus:border-brand focus:outline-none';
	const labelCls = 'text-caption font-bold tracking-wide text-ink-600 uppercase';
	const activeChannel = $derived(query.canal);
</script>

<aside
	aria-label="Filtros del feed"
	class="filtros-dock w-full shrink-0 border-2 border-ink-700 bg-paper-raised"
>
	<div class="flex min-h-[var(--h-header)] items-center gap-3 border-b-2 border-ink-700 px-4 py-3">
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
	<form onsubmit={apply} class="px-4 py-4">
		<div>
			<label for="filtro-q" class={labelCls}>Palabras</label>
			<input
				id="filtro-q"
				type="search"
				bind:value={draftQ}
				placeholder="Palabras…"
				class="mt-2 {inputCls}"
			/>
		</div>
		{#if activeChannel === 'mercado'}
			<fieldset class="mt-4">
				<legend class={labelCls}>Operación</legend>
				<div class="mt-2 flex flex-col gap-2">
					{#each [{ id: '', label: 'Todas' }, ...OPERACIONES.map((op) => ({ id: op, label: op[0]!.toUpperCase() + op.slice(1) }))] as op (op.label)}
						{@const active = draftDeal === op.id}
						<label
							class="flex min-h-[44px] cursor-pointer items-center gap-3 border-2 px-3 focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-brand {active
								? 'border-brand bg-brand/10 font-semibold'
								: 'border-ink-300 bg-paper'}"
						>
							<input
								type="radio"
								name="filtro-operacion"
								class="sr-only"
								checked={active}
								onchange={() => (draftDeal = op.id)}
							/>
							{op.label}
						</label>
					{/each}
				</div>
			</fieldset>
			<fieldset class="mt-4">
				<legend class={labelCls}>Precio</legend>
				<div class="mt-2 flex items-center gap-2">
					<label class="min-w-0 flex-1">
						<span class="sr-only">Precio mínimo</span>
						<input
							type="number"
							min="0"
							inputmode="decimal"
							bind:value={draftPriceMin}
							placeholder="Mín"
							class={inputCls}
						/>
					</label>
					<span aria-hidden="true" class="text-ink-600">–</span>
					<label class="min-w-0 flex-1">
						<span class="sr-only">Precio máximo</span>
						<input
							type="number"
							min="0"
							inputmode="decimal"
							bind:value={draftPriceMax}
							placeholder="Máx"
							class={inputCls}
						/>
					</label>
				</div>
			</fieldset>
			<div class="mt-4">
				<label for="filtro-zona" class={labelCls}>Zona</label>
				<input
					id="filtro-zona"
					type="text"
					bind:value={draftPlace}
					placeholder="País o provincia…"
					autocomplete="off"
					list="zonas-filtro"
					class="mt-2 {inputCls}"
				/>
				<datalist id="zonas-filtro">
					{#each PAISES as p (p.nombre)}
						<option value={p.nombre}></option>
					{/each}
					{#each PROVINCIAS_AR as p (p)}
						<option value={p}></option>
					{/each}
				</datalist>
			</div>
			<div class="mt-4">
				<label for="filtro-autor" class={labelCls}>De la persona</label>
				<input
					id="filtro-autor"
					type="text"
					bind:value={draftAuthor}
					placeholder="@usuario"
					autocomplete="off"
					class="mt-2 {inputCls}"
				/>
			</div>
		{:else if activeChannel === 'eventos' || activeChannel === 'alertas'}
			<div class="mt-4">
				<label for="filtro-lugar" class={labelCls}>Lugar</label>
				<input
					id="filtro-lugar"
					type="text"
					bind:value={draftPlace}
					placeholder="¿Dónde?"
					autocomplete="off"
					class="mt-2 {inputCls}"
				/>
			</div>
			{#if activeChannel === 'eventos'}
				<div class="mt-4">
					<label for="filtro-grupo" class={labelCls}>Del grupo</label>
					<input
						id="filtro-grupo"
						type="text"
						bind:value={draftGroup}
						placeholder="@slug-del-grupo"
						autocomplete="off"
						class="mt-2 {inputCls}"
					/>
				</div>
			{/if}
			<fieldset class="mt-4">
				<legend class={labelCls}>Fecha</legend>
				<div class="mt-2 flex gap-2">
					<label class="min-w-0 flex-1">
						<span class="sr-only">Desde</span>
						<input type="date" bind:value={draftSince} max={draftUntil || undefined} class={inputCls} />
					</label>
					<label class="min-w-0 flex-1">
						<span class="sr-only">Hasta</span>
						<input type="date" bind:value={draftUntil} min={draftSince || undefined} class={inputCls} />
					</label>
				</div>
			</fieldset>
		{:else if activeChannel === 'ayuda'}
			<div class="mt-4">
				<label for="filtro-autor" class={labelCls}>De la persona</label>
				<input
					id="filtro-autor"
					type="text"
					bind:value={draftAuthor}
					placeholder="@usuario"
					autocomplete="off"
					class="mt-2 {inputCls}"
				/>
			</div>
			<fieldset class="mt-4">
				<legend class={labelCls}>Contenido</legend>
				<div class="mt-2 flex flex-wrap gap-2">
					{#each CONTENT_OPTIONS as c (c.id)}
						{@const on = draftContent.includes(c.id)}
						<label class="flex min-h-[44px] cursor-pointer items-center gap-2 border-2 px-3 {on ? 'border-brand bg-brand/10 font-semibold' : 'border-ink-300 bg-paper'}">
							<input type="checkbox" class="h-5 w-5 accent-[var(--color-brand)]" checked={on} onchange={() => (draftContent = on ? draftContent.filter((t) => t !== c.id) : [...draftContent, c.id])} />
							<span class="text-body text-ink-900">{c.label}</span>
						</label>
					{/each}
				</div>
			</fieldset>
		{:else if activeChannel !== 'sistema'}
			<div class="mt-4">
				<label for="filtro-autor" class={labelCls}>De la persona</label>
				<input
					id="filtro-autor"
					type="text"
					bind:value={draftAuthor}
					placeholder="@usuario"
					autocomplete="off"
					class="mt-2 {inputCls}"
				/>
			</div>
			<div class="mt-4">
				<label for="filtro-grupo" class={labelCls}>Del grupo</label>
				<input
					id="filtro-grupo"
					type="text"
					bind:value={draftGroup}
					placeholder="@slug-del-grupo"
					autocomplete="off"
					class="mt-2 {inputCls}"
				/>
			</div>
			<fieldset class="mt-4">
				<legend class={labelCls}>Fecha</legend>
				<div class="mt-2 flex gap-2">
					<label class="min-w-0 flex-1">
						<span class="sr-only">Desde</span>
						<input type="date" bind:value={draftSince} max={draftUntil || undefined} class={inputCls} />
					</label>
					<label class="min-w-0 flex-1">
						<span class="sr-only">Hasta</span>
						<input type="date" bind:value={draftUntil} min={draftSince || undefined} class={inputCls} />
					</label>
				</div>
			</fieldset>
			<fieldset class="mt-4">
				<legend class={labelCls}>Contenido</legend>
				<div class="mt-2 flex flex-wrap gap-2">
					{#each CONTENT_OPTIONS as c (c.id)}
						{@const on = draftContent.includes(c.id)}
						<label class="flex min-h-[44px] cursor-pointer items-center gap-2 border-2 px-3 {on ? 'border-brand bg-brand/10 font-semibold' : 'border-ink-300 bg-paper'}">
							<input type="checkbox" class="h-5 w-5 accent-[var(--color-brand)]" checked={on} onchange={() => (draftContent = on ? draftContent.filter((t) => t !== c.id) : [...draftContent, c.id])} />
							<span class="text-body text-ink-900">{c.label}</span>
						</label>
					{/each}
				</div>
			</fieldset>
		{/if}
		<button
			type="submit"
			class="mt-4 inline-flex min-h-[44px] w-full items-center justify-center bg-brand px-4 font-semibold text-white hover:brightness-110"
		>
			Aplicar
		</button>
	</form>
	{#if nActive > 0}
		<div class="border-t border-ink-300 px-4 py-4">
			<button
				type="button"
				onclick={onClear}
				class="inline-flex min-h-[44px] w-full items-center justify-center gap-2 border-2 border-ink-300 bg-transparent px-4 font-semibold text-ink-700 hover:border-ink-700 hover:text-ink-900"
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

<script lang="ts">
	import { caida } from '$lib/voz/mensajes';
	/**
	 * @component FiltroMapa
	 * @description Filtro SOLO del mapa: selector de clave (GET /mapa/claves)
	 *              + chips de valores con conteo (GET /mapa/valores). No toca
	 *              el feed; al elegir valor el padre reagrupa la ciudad.
	 * @prop {(clave: string|null, valor: string|null) => void} onfiltro - Avisa el par elegido o null al limpiar.
	 */
	import { createResource } from '$lib/core/async.svelte';
	import { worldApi } from '$lib/features/world/api';

	type Props = {
		onfiltro?: (clave: string | null, valor: string | null) => void;
	};

	let { onfiltro }: Props = $props();

	const claves = createResource(worldApi.clavesMapa);
	let claveElegida: string | null = $state(null);
	let valorElegido: string | null = $state(null);
	let valores: Array<{ valor: string; terrenos: number }> = $state([]);
	let trayendoValores = $state(false);
	let errorValores: string | null = $state(null);

	// Propósito: trae conteos de valores solo cuando hay clave elegida.
	// Falla si: la clave se limpia a mitad del fetch (se ignora el lote).
	const elegirClave = async (clave: string | null) => {
		claveElegida = clave;
		valorElegido = null;
		valores = [];
		errorValores = null;
		onfiltro?.(null, null);
		if (!clave) return;
		trayendoValores = true;
		try {
			const lote = await worldApi.valoresMapa(clave);
			if (claveElegida === clave) valores = lote;
		} catch (e) {
			if (claveElegida === clave) errorValores = e instanceof Error ? e.message : caida('cargar');
		} finally {
			if (claveElegida === clave) trayendoValores = false;
		}
	}

	const elegirValor = (valor: string) => {
		valorElegido = valorElegido === valor ? null : valor;
		onfiltro?.(claveElegida, valorElegido);
	}

	const limpiar = () => {
		claveElegida = null;
		valorElegido = null;
		valores = [];
		onfiltro?.(null, null);
	}

	$effect(() => {
		claves.load();
	});
</script>

<section aria-label="Filtro del mapa" class="rounded-md border border-ink-300 bg-paper-raised p-3">
	<h2 class="font-display text-base font-bold text-ink-900">Filtro del mapa</h2>
	<p class="text-caption text-ink-600">Solo reordena la ciudad, no el feed.</p>
	{#if claves.getLoading()}
		<p class="mt-2 text-body text-ink-600" aria-busy="true">Trayendo claves…</p>
	{:else if claves.getError()}
		<p class="mt-2 text-body text-danger">{claves.getError()}</p>
	{:else if ((claves.getData() ?? []).length === 0)}
		<p class="mt-2 text-body text-ink-600">Nadie publicó datos visibles todavía.</p>
	{:else}
		<label class="mt-2 block text-caption font-bold text-ink-700" for="filtro-clave">Dato a buscar</label>
		<select
			id="filtro-clave"
			class="mt-1 min-h-[44px] w-full rounded-md border border-ink-300 bg-paper px-3 py-2 text-body text-ink-900"
			value={claveElegida ?? ''}
			onchange={(e) => elegirClave((e.currentTarget as HTMLSelectElement).value || null)}
		>
			<option value="">Elegí un dato…</option>
			{#each claves.getData() ?? [] as c (c.clave)}
				<option value={c.clave}>{c.clave} · {c.terrenos}</option>
			{/each}
		</select>
	{/if}
	{#if claveElegida}
		{#if trayendoValores}
			<p class="mt-2 text-body text-ink-600" aria-busy="true">Trayendo valores…</p>
		{:else if errorValores}
			<p class="mt-2 text-body text-danger">{errorValores}</p>
		{:else}
			<div class="mt-2 flex flex-wrap gap-2" role="group" aria-label="Valores de {claveElegida}">
				{#each valores as v (v.valor)}
					<button
						type="button"
						aria-pressed={valorElegido === v.valor}
						class="min-h-[44px] cursor-pointer rounded-full border px-3 py-2 text-body font-semibold {valorElegido === v.valor
							? 'border-brand bg-brand text-paper'
							: 'border-ink-300 bg-paper text-ink-700 hover:border-brand'}"
						onclick={() => elegirValor(v.valor)}
					>
						{v.valor} · {v.terrenos}
					</button>
				{:else}
					<p class="text-body text-ink-600">Esa clave no tiene valores visibles.</p>
				{/each}
			</div>
			<button
				type="button"
				class="mt-2 cursor-pointer text-caption font-bold underline hover:text-brand"
				onclick={limpiar}
			>
				Limpiar filtro del mapa
			</button>
		{/if}
	{/if}
</section>

<!--
TYPE: Functional
ROLE: Panel de resultados del mapa (UI-06 CI): 320px, Mapa|Lista, colapsable.
RESPONSIBILITY: Listar resultados y avisar hover/selección; sin fetch propio.
-->
<script lang="ts">
	/**
	 * @component PanelResultados
	 * @description Panel flotante de 320 px con conmutador Mapa|Lista, tarjetas
	 * mini, hover que resalta la caja, colapso «‹» y estado sin resultados.
	 */
	interface Resultado {
		ocupante: string;
		n_coincidencias: number;
		titulo: string | null;
		contexto: string | null;
		foto_url: string | null;
	}
	interface Props {
		total: number;
		nCajas: number;
		resultados: Resultado[];
		modo: 'mapa' | 'lista';
		colapsado: boolean;
		cajaResaltada: string | null;
		onmodo: (m: 'mapa' | 'lista') => void;
		oncolapsar: (v: boolean) => void;
		onhover: (ocupante: string | null) => void;
		onelegir: (ocupante: string) => void;
		onquitarFiltros: () => void;
	}
	let { total, nCajas, resultados, modo, colapsado, cajaResaltada, onmodo, oncolapsar, onhover, onelegir, onquitarFiltros }: Props = $props();
	import Icono from '$lib/design-system/primitives/Icono.svelte';
</script>

{#if colapsado}
	<button type="button" aria-label="Abrir panel de resultados" class="pointer-events-auto z-mapa-overlay cursor-pointer rounded-r-lg border border-ink-300 bg-paper-raised px-1.5 py-3 font-bold shadow-md" onclick={() => oncolapsar(false)}><Icono nombre="ChevronRight" /></button>
{:else}
	<section aria-label="Resultados de la búsqueda" class="pointer-events-auto z-mapa-overlay flex max-h-[60dvh] w-80 flex-col rounded-xl border border-ink-300 bg-paper-raised shadow-xl">
		<div class="flex items-center justify-between gap-2 border-b border-ink-300 px-3 py-2">
			<h2 class="text-body font-bold">{total === 1 ? '1 resultado' : `${total} resultados`} · {nCajas} {nCajas === 1 ? 'caja' : 'cajas'}</h2>
			<button type="button" aria-label="Colapsar panel de resultados" class="cursor-pointer rounded px-1.5 font-bold" onclick={() => oncolapsar(true)}><Icono nombre="ChevronLeft" /></button>
		</div>
		<div class="flex gap-1 px-3 pt-2" role="group" aria-label="Modo de resultados">
			<button type="button" aria-pressed={modo === 'mapa'} class="cursor-pointer rounded px-2 py-1 text-caption font-bold {modo === 'mapa' ? 'bg-brand text-white' : 'text-ink-700'}" onclick={() => onmodo('mapa')}>Mapa</button>
			<button type="button" aria-pressed={modo === 'lista'} class="cursor-pointer rounded px-2 py-1 text-caption font-bold {modo === 'lista' ? 'bg-brand text-white' : 'text-ink-700'}" onclick={() => onmodo('lista')}>Lista</button>
		</div>
		{#if resultados.length === 0}
			<div class="flex flex-col items-center gap-2 px-4 py-6 text-center" role="status">
				<p aria-hidden="true" class="text-4xl"><Icono nombre="Map" tamano={24} /></p>
				<p class="text-body">No encontramos nada con eso. Probá con otra palabra o quitá filtros.</p>
				<button type="button" class="cursor-pointer rounded-md bg-brand px-3 py-1.5 text-body font-bold text-white" onclick={onquitarFiltros}>Quitar filtros</button>
			</div>
		{:else}
			<ul class="flex-1 overflow-y-auto p-2">
				{#each resultados as r (r.ocupante)}
					<li>
						<button
							type="button"
							class="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left {cajaResaltada === r.ocupante ? 'bg-brand-soft' : 'hover:bg-paper'}"
							onmouseenter={() => onhover(r.ocupante)}
							onmouseleave={() => onhover(null)}
							onfocus={() => onhover(r.ocupante)}
							onblur={() => onhover(null)}
							onclick={() => onelegir(r.ocupante)}
						>
							{#if r.foto_url}
								<img src={r.foto_url} alt="" class="h-8 w-8 rounded-full object-cover" loading="lazy" />
							{:else}
								<span aria-hidden="true" class="flex h-8 w-8 items-center justify-center rounded-full bg-paper text-body"><Icono nombre="User" /></span>
							{/if}
							<span class="min-w-0 flex-1">
								<span class="block truncate font-bold">{r.ocupante}</span>
								{#if r.titulo}<span class="block truncate text-caption">{r.titulo}</span>{/if}
								{#if r.contexto}<span class="block truncate text-caption text-ink-700">{r.contexto}</span>{/if}
							</span>
							<span class="shrink-0 text-caption font-bold text-ink-700">{r.n_coincidencias}</span>
						</button>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
{/if}

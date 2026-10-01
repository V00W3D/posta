<!--
TYPE: Functional
ROLE: Columna de resultados del mapa (UI-11 CI): 320 px en flujo.
RESPONSIBILITY: Listar filas de 56 px y avisar hover/selección; sin fetch propio.
-->
<script lang="ts">
	/**
	 * @component PanelResultados
	 * @description Columna de 320 px: cabecera «N resultados» con X para
	 * cerrar; filas de 56 px con avatar de 32 px, nombre, @usuario y
	 * contexto. Hover levanta el cubo; clic vuela y selecciona.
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
		resultados: Resultado[];
		cajaResaltada: string | null;
		sinResultados: boolean;
		onhover: (ocupante: string | null) => void;
		onelegir: (ocupante: string) => void;
		oncerrar: () => void;
	}
	let { total, resultados, cajaResaltada, sinResultados, onhover, onelegir, oncerrar }: Props = $props();
	import Icono from '$lib/design-system/primitives/Icono.svelte';
	import { VACIOS } from '$lib/voz/mensajes';
</script>

<section aria-label="Resultados de la búsqueda" class="w-80 border-r border-ink-300 bg-paper-raised">
	<div class="flex items-center justify-between gap-2 px-3 py-2">
		<h2 class="text-body font-semibold">{total === 1 ? '1 resultado' : `${total} resultados`}</h2>
		<button type="button" aria-label="Quitar búsqueda" title="Quitar búsqueda" class="cursor-pointer rounded px-1.5" onclick={oncerrar}><Icono nombre="X" /></button>
	</div>
	{#if sinResultados}
		<div class="flex flex-col items-center gap-2 px-4 py-6 text-center" role="status">
			<p class="text-body font-bold">{VACIOS.mapa.titulo}</p>
			<p class="text-body">{VACIOS.mapa.texto}</p>
			<button type="button" class="cursor-pointer rounded-md bg-brand px-3 py-1.5 text-body font-bold text-white" onclick={oncerrar}>Quitar búsqueda</button>
		</div>
	{:else}
		<ul class="overflow-y-auto">
			{#each resultados as r (r.ocupante)}
				<li>
					<button
						type="button"
						class="flex h-14 w-full cursor-pointer items-center gap-2 px-3 text-left {cajaResaltada === r.ocupante ? 'bg-brand-soft' : ''}"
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
							<span class="block truncate text-caption">@{r.ocupante}{r.contexto ? ` · ${r.contexto}` : ''}</span>
						</span>
					</button>
				</li>
			{/each}
		</ul>
	{/if}
</section>

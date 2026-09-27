<script lang="ts">
	/**
	 * @component CiudadFondo
	 * @description Ciudad de terrenos vista desde arriba: grilla de parcelas
	 *              con nombre del dueño, calles y manzanas legibles incluso
	 *              difuminada. En modo `difuminada` lleva blur leve y no es
	 *              interactiva; en modo `explorable` se navega con scroll y
	 *              el click en un terreno avisa al padre para filtrar el
	 *              feed por ese autor.
	 *
	 * @prop {Parcela[]} parcelas - Terrenos de GET /world/plots.
	 * @prop {boolean} explorable - Sin blur e interactiva.
	 * @prop {string|null} seleccion - Username filtrado, para resaltar.
	 * @prop {(username: string) => void} onterreno - Click en un terreno.
	 */
	import type { Parcela } from '$lib/features/world/api';

	interface Props {
		parcelas: Parcela[];
		explorable?: boolean;
		seleccion?: string | null;
		onterreno?: (username: string) => void;
	}

	let { parcelas, explorable = false, seleccion = null, onterreno }: Props = $props();

	const COLUMNAS = 32;
	// Propósito: grilla compacta pero legible; se limita a 160 parcelas
	// para no saturar el DOM (la ciudad crece por filas).
	let visibles = $derived(parcelas.slice(0, 160));
</script>

<div
	class="ciudad-fondo h-full w-full overflow-auto p-6 {explorable
		? ''
		: 'pointer-events-none blur-[2.5px] saturate-[1.15]'}"
	aria-hidden={explorable ? undefined : 'true'}
>
	<div
		class="mx-auto grid max-w-6xl gap-1.5"
		style="grid-template-columns: repeat({COLUMNAS}, minmax(0, 1fr));"
	>
		{#each visibles as p (p.username)}
			{#if explorable}
				<button
					type="button"
					onclick={() => onterreno?.(p.username)}
					title={`${p.terreno_nombre} — de ${p.username} (${p.n_postas} postas)`}
					aria-label={`Ver postas de ${p.username} en ${p.terreno_nombre}`}
					aria-pressed={seleccion === p.username}
					class="group flex min-h-14 cursor-pointer flex-col justify-between rounded-[4px] border p-1.5 text-left transition-colors {seleccion ===
					p.username
						? 'border-brand bg-brand/25'
						: 'border-ink-900/60 bg-amber-100/85 shadow-sm hover:border-brand hover:bg-amber-50'}"
				>
					<span class="truncate text-[10px] leading-tight font-bold text-ink-900"
						>{p.terreno_nombre}</span
					>
					<span class="truncate text-[9px] leading-tight font-semibold text-ink-700"
						>{p.username} · {p.n_postas}</span
					>
				</button>
			{:else}
				<div
					class="flex min-h-14 flex-col justify-between rounded-[4px] border border-ink-900/60 bg-amber-100/85 p-1.5 shadow-sm"
				>
					<span class="truncate text-[10px] leading-tight font-bold text-ink-900"
						>{p.terreno_nombre}</span
					>
					<span class="truncate text-[9px] leading-tight font-semibold text-ink-700"
						>{p.username} · {p.n_postas}</span
					>
				</div>
			{/if}
		{/each}
	</div>
	{#if parcelas.length === 0}
		<p class="py-16 text-center text-caption font-semibold text-ink-700">
			La ciudad recién se está trazando: los terrenos aparecen solos al registrarse.
		</p>
	{/if}
</div>

<style>
	.ciudad-fondo {
		background:
			repeating-linear-gradient(0deg, transparent 0 30px, rgb(23 23 26 / 0.22) 30px 33px),
			repeating-linear-gradient(90deg, transparent 0 30px, rgb(23 23 26 / 0.22) 30px 33px),
			linear-gradient(160deg, var(--color-paper) 0%, rgb(252 238 205 / 1) 55%, rgb(233 220 188 / 1) 100%);
	}
</style>

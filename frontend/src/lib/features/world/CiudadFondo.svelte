<script lang="ts">
	/**
	 * @component CiudadFondo
	 * @description Ciudad de terrenos vista desde arriba: grilla de parcelas
	 *              con nombre del dueño, estilo sobrio tipo plots. En modo
	 *              `difuminada` lleva blur y no es interactiva; en modo
	 *              `explorable` se navega con scroll y el click en un terreno
	 *              avisa al padre para filtrar el feed por ese autor.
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
	class="ciudad-fondo h-full w-full overflow-auto p-6 {explorable ? '' : 'pointer-events-none blur-[7px] saturate-[.8]'}"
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
						? 'border-brand bg-brand/20'
						: 'border-ink-900/40 bg-ink-200/70 hover:border-brand hover:bg-ink-200'}"
				>
					<span class="truncate text-[10px] leading-tight font-bold text-ink-900"
						>{p.terreno_nombre}</span
					>
					<span class="truncate text-[9px] leading-tight text-ink-600"
						>{p.username} · {p.n_postas}</span
					>
				</button>
			{:else}
				<div
					class="flex min-h-14 flex-col justify-between rounded-[4px] border border-ink-900/40 bg-ink-200/70 p-1.5"
				>
					<span class="truncate text-[10px] leading-tight font-bold text-ink-900"
						>{p.terreno_nombre}</span
					>
					<span class="truncate text-[9px] leading-tight text-ink-600"
						>{p.username} · {p.n_postas}</span
					>
				</div>
			{/if}
		{/each}
	</div>
	{#if parcelas.length === 0}
		<p class="py-16 text-center text-caption text-ink-600">Todavía no hay terrenos en la ciudad.</p>
	{/if}
</div>

<style>
	.ciudad-fondo {
		background:
			repeating-linear-gradient(0deg, transparent 0 34px, rgb(23 23 26 / 0.06) 34px 35px),
			repeating-linear-gradient(90deg, transparent 0 34px, rgb(23 23 26 / 0.06) 34px 35px),
			var(--color-paper);
	}
</style>

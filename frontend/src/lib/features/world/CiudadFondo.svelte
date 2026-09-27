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
		: 'pointer-events-none blur-[1.5px] brightness-[1.02] saturate-[0.6]'}"
	aria-hidden={explorable ? undefined : 'true'}
>
	<div
		class="mx-auto grid max-w-6xl gap-[3px]"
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
					class="group flex min-h-14 min-h-[44px] cursor-pointer flex-col justify-between rounded-xs border p-1.5 text-left transition-colors duration-fast {seleccion ===
					p.username
						? 'border-brand bg-brand-soft'
						: 'border-ink-300 bg-paper-raised hover:border-ink-600'}"
				>
					<span class="truncate text-micro leading-tight font-semibold text-ink-900"
						>{p.terreno_nombre}</span
					>
					<span class="truncate text-micro leading-tight font-normal text-ink-600"
						>{p.username} · {p.n_postas}</span
					>
				</button>
			{:else}
				<div
					class="flex min-h-14 flex-col justify-between rounded-xs border border-ink-300 bg-paper-raised p-1.5"
				>
					<span class="truncate text-micro leading-tight font-semibold text-ink-900"
						>{p.terreno_nombre}</span
					>
					<span class="truncate text-micro leading-tight font-normal text-ink-600"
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
	/* Ciudad sobria: manzanas en grises cálidos, calles blancas finas.
	 * Paleta contenida: paper / ink-200 / ink-300 + acento brand solo
	 * en selección (la clase la pone el botón, no el fondo). */
	.ciudad-fondo {
		background:
			repeating-linear-gradient(0deg, transparent 0 30px, rgb(255 255 255 / 1) 30px 32px),
			repeating-linear-gradient(90deg, transparent 0 30px, rgb(255 255 255 / 1) 30px 32px),
			linear-gradient(160deg, var(--color-ink-200) 0%, var(--color-paper) 60%, var(--color-ink-200) 100%);
	}
</style>

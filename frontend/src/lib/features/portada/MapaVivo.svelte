<!--
TYPE: Functional
ROLE: Mapa vivo decorativo de la portada (UI-01)
RESPONSIBILITY: 12 cajas públicas con paneo de 8px/s, solo hover
MAIN OPERATION: Renderiza la tira de cajas y la anima salvo reduced-motion
-->
<script lang="ts">
	/**
	 * @component MapaVivo
	 * @description Mapa real en vivo sin arrastre: 12 cajas públicas con
	 *              paneo automático de 8 px/s (detenido con reduced-motion).
	 *              Si falla la carga muestra la ilustración ciudad vacía.
	 *
	 * @prop {Array<{ username: string }>} cajas - Parcelas públicas a dibujar.
	 * @prop {boolean} fallo - true si la carga del mapa falló.
	 */
	import { onMount } from 'svelte';
	import IlustracionVacio from '$lib/design-system/primitives/IlustracionVacio.svelte';

	interface Props {
		cajas: Array<{ username: string }>;
		fallo?: boolean;
	}

	let { cajas, fallo = false }: Props = $props();

	let tira: HTMLElement | null = $state(null);

	// Propósito: paneo de 8px/s con rebote; si falla, tira quieta.
	onMount(() => {
		if (!tira) return;
		let movido = 0;
		let dir = 1;
		let id = 0;
		let reducido = false;
		try {
			reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		} catch {
			reducido = true;
		}
		if (reducido || cajas.length === 0) return;
		let previo = performance.now();
		const tope = Math.max(0, tira.scrollWidth - tira.clientWidth);
		const paso = (ahora: number) => {
			const dt = Math.min(0.1, (ahora - previo) / 1000);
			previo = ahora;
			movido += dir * 8 * dt;
			if (movido >= tope) {
				movido = tope;
				dir = -1;
			} else if (movido <= 0) {
				movido = 0;
				dir = 1;
			}
			if (tira) tira.scrollLeft = movido;
			id = requestAnimationFrame(paso);
		};
		id = requestAnimationFrame(paso);
		return () => cancelAnimationFrame(id);
	});
</script>

{#if fallo}
	<div class="flex h-full min-h-60 flex-col items-center justify-center gap-2 bg-paper p-6 text-center">
		<IlustracionVacio nombre="ciudad" />
		<p class="text-caption text-ink-600">La ciudad no cargó por ahora; lo demás sigue andando.</p>
	</div>
{:else}
	<div
		bind:this={tira}
		class="flex h-full min-h-60 items-center gap-3 overflow-hidden bg-paper p-6"
		aria-label="Mapa vivo de la ciudad"
	>
		{#each cajas as caja (caja.username)}
			<div
				title="@{caja.username}"
				class="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-md bg-paper-raised shadow-md"
			>
				<span class="font-display text-display-sm text-ink-900" aria-hidden="true">
					{caja.username.slice(0, 2).toUpperCase()}
				</span>
				<span class="max-w-16 truncate text-micro text-ink-600">@{caja.username}</span>
			</div>
		{/each}
	</div>
{/if}

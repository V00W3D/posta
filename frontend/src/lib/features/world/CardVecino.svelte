<script lang="ts">
/**
 * @component CardVecino
 * @description Card chica del user: avatar con inicial, terreno,
 *              inicial, terreno, atributos visibles, conteo de postas y
 *              acción para filtrar el feed por autor.
 *
 * @prop {Parcela} parcela - Terreno seleccionado (dueño, nombre, postas).
 * @prop {Array<{clave:string;valor:string}>} atributos - Datos visibles.
 * @prop {() => void} oncerrar - Cierra con X/Escape/click afuera.
 * @prop {(username: string) => void} onverpostas - Filtra el feed por autor.
 */
import { onMount } from 'svelte';
import { goto } from '$app/navigation';
import type { Parcela } from '$lib/features/world/api';

interface Props {
	parcela: Parcela;
	atributos?: Array<{ clave: string; valor: string }>;
	onverpostas?: (username: string) => void;
	oncerrar?: () => void;
}

let { parcela, atributos = [], onverpostas, oncerrar }: Props = $props();

let inicial = $derived(parcela.username.trim().charAt(0).toUpperCase() || 'V');
let btnCerrar: HTMLButtonElement | undefined = $state();

// Propósito: al abrir, el foco cae en el botón cerrar para teclado.
// Si falla, el foco queda donde estaba pero la card sigue operable.
onMount(() => btnCerrar?.focus());
</script>

<div
	class="vecino-card pointer-events-auto absolute top-3 left-3 z-20 w-64 rounded-xl border border-ink-300 bg-paper-raised p-3 shadow-lg"
	role="dialog"
	aria-label={`Terreno de ${parcela.username}`}
>
	<div class="flex items-start justify-between gap-2">
		<div class="flex items-center gap-2">
			<span
				class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand font-display text-lg font-black text-white"
				aria-hidden="true"
			>
				{inicial}
			</span>
			<div class="min-w-0">
				<p class="truncate text-body font-bold text-ink-900">{parcela.username}</p>
				<p class="truncate text-caption text-ink-700">{parcela.terreno_nombre}</p>
			</div>
		</div>
		<button
			bind:this={btnCerrar}
			type="button"
			class="cursor-pointer rounded px-2 py-1 text-body font-bold text-ink-700 hover:text-brand"
			aria-label="Cerrar tarjeta"
			onclick={() => oncerrar?.()}
		>
			✕
		</button>
	</div>
	{#if atributos.length > 0}
		<ul class="mt-2 flex flex-wrap gap-1" aria-label="Datos visibles">
			{#each atributos as a (a.clave)}
				<li class="rounded-full border border-ink-300 bg-paper px-2 py-0.5 text-caption text-ink-700">
					{a.clave}: {a.valor}
				</li>
			{/each}
		</ul>
	{/if}
	<p class="mt-2 text-caption text-ink-700">
		{parcela.n_postas === 1 ? '1 posta publicada' : `${parcela.n_postas} postas publicadas`}
	</p>
	<button
		type="button"
		class="mt-2 w-full cursor-pointer rounded-md bg-brand px-3 py-2 text-body font-bold text-white hover:brightness-110"
		onclick={() => onverpostas?.(parcela.username)}
	>
		Ver sus postas
	</button>
	<button
		type="button"
		class="mt-2 w-full cursor-pointer rounded-md border border-ink-300 bg-paper px-3 py-2 text-body font-bold text-ink-900 hover:text-brand"
		onclick={() => goto(`/user/${parcela.username}`)}
	>
		Visitar su casa
	</button>
</div>

<style>
	@media (prefers-reduced-motion: reduce) {
		.vecino-card {
			transition: none !important;
		}
	}
</style>

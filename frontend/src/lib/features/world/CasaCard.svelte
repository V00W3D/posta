<script lang="ts">
/**
 * @component CasaCard
 * @description Card del perfil en la esquina superior izquierda: avatar con
 *              foto si hay (si no inicial), username, atributos visibles
 *              como chips, conteo de postas y "Ver" (/user/:username).
 *
 * @prop {Parcela} parcela - Perfil seleccionado (user, foto, postas).
 * @prop {Array<{clave:string;valor:string}>} atributos - Datos visibles.
 * @prop {() => void} oncerrar - Cierra con X/Escape/click afuera.
 */
import { onMount } from 'svelte';
import { goto } from '$app/navigation';
import type { Parcela } from '$lib/features/world/api';
import { urlSegura } from '$lib/utils/format';

interface Props {
	parcela: Parcela;
	atributos?: Array<{ clave: string; valor: string }>;
	oncerrar?: () => void;
}

let { parcela, atributos = [], oncerrar }: Props = $props();

let inicial = $derived(parcela.username.trim().charAt(0).toUpperCase() || 'V');
let foto = $derived(urlSegura(parcela.foto_url ?? null));
let btnCerrar: HTMLButtonElement | undefined = $state();

// Propósito: al abrir, el foco cae en el botón cerrar para teclado.
// Si falla, el foco queda donde estaba pero la card sigue operable.
onMount(() => btnCerrar?.focus());
</script>

<div
	class="casa-card pointer-events-auto absolute top-3 left-3 z-20 w-64 rounded-xl border border-ink-300 bg-paper-raised p-3 shadow-lg max-sm:top-auto max-sm:right-3 max-sm:bottom-3 max-sm:left-3 max-sm:w-auto"
	role="dialog"
	aria-label={`Perfil de ${parcela.username}`}
>
	<div class="flex items-start justify-between gap-2">
		<div class="flex items-center gap-2">
			{#if foto}
				<img
					src={foto}
					alt={`Foto de ${parcela.username}`}
					class="h-10 w-10 shrink-0 rounded-full border border-ink-300 object-cover"
					loading="lazy"
				/>
			{:else}
				<span
					class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand font-display text-lg font-black text-white"
					aria-hidden="true"
				>
					{inicial}
				</span>
			{/if}
			<div class="min-w-0">
				<p class="truncate text-body font-bold text-ink-900">{parcela.username}</p>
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
	<div class="mt-2 flex gap-2">
		<button
			type="button"
			class="flex-1 cursor-pointer rounded-md bg-brand px-3 py-2 text-body font-bold text-white hover:brightness-110"
			onclick={() => goto(`/user/${parcela.username}`)}
		>
			Ver
		</button>
	</div>
</div>

<style>
	@media (prefers-reduced-motion: reduce) {
		.casa-card {
			transition: none !important;
		}
	}
</style>

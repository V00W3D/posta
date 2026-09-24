<script lang="ts">
/**
 * @component AuthCard
 * @description Tarjeta centrada de autenticación: kicker, título, bajada,
 *              ícono opcional, contenido y pie con links. Evita duplicar
 *              el layout entre login/register/recovery.
 */

import type { Snippet } from 'svelte';
import type { Component } from 'svelte';

interface Props {
	/** Versalitas sobre el título (ej.: "Posta — Tu cuenta"). */
	kicker?: string;
	/** Título principal de la tarjeta. */
	titulo: string;
	/** Bajada bajo el título. */
	bajada?: string;
	/** Ícono Lucide opcional sobre el kicker. */
	icono?: Component<{ size?: number | string; class?: string }>;
	/** Contenido principal (form). */
	children: Snippet;
	/** Pie con links (debajo de la tarjeta). */
	footer?: Snippet;
}

let { kicker = 'Posta — Tu cuenta', titulo, bajada, icono: Icono, children, footer }: Props = $props();
</script>

<main class="mx-auto w-full max-w-2xl px-4 py-8">
	<section
		class="border border-ink-300 bg-paper-raised px-5 py-6 text-center"
		aria-label={titulo}
	>
		{#if Icono}
			<p class="mb-3 flex justify-center text-brand">
				<Icono size={18} />
			</p>
		{/if}
		<p class="type-kicker mb-1.5 text-center">{kicker}</p>
		<h1 class="mb-1.5 text-center font-display text-xl">{titulo}</h1>
		{#if bajada}
			<p class="mb-6 text-center text-caption text-ink-600">{bajada}</p>
		{/if}
		<div class="text-left">
			{@render children()}
		</div>
	</section>
	{#if footer}
		<div class="mt-6 text-center text-body">
			{@render footer()}
		</div>
	{/if}
</main>

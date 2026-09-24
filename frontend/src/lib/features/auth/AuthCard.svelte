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

<main class="mx-auto w-full max-w-md px-4 py-12">
	<section
		class="border border-ink-300 bg-paper-raised px-6 py-8 shadow-md sm:px-8"
		aria-label={titulo}
	>
		{#if Icono}
			<p class="mb-4 flex h-11 w-11 items-center justify-center border border-ink-300 text-brand">
				<Icono size={20} />
			</p>
		{/if}
		<p class="type-kicker mb-2">{kicker}</p>
		<h1 class="mb-2 font-display text-3xl">{titulo}</h1>
		{#if bajada}
			<p class="mb-6 text-body text-ink-600">{bajada}</p>
		{/if}
		{@render children()}
	</section>
	{#if footer}
		<div class="mt-6 text-body">
			{@render footer()}
		</div>
	{/if}
</main>

<!--
TYPE: Functional
ROLE: Página estática de mantenimiento
RESPONSIBILITY: Avisar que la ciudad vuelve en un rato sin pedir nada
MAIN OPERATION: Renderiza el aviso fijo sin red ni estado remoto
-->
<script lang="ts">
	/**
	 * @component Mantenimiento
	 * @description Pantalla estática de mantenimiento: sin red ni estado.
	 */
	import IlustracionVacio from '$lib/design-system/primitives/IlustracionVacio.svelte';
	import { TEXTO_MANTENIMIENTO } from '$lib/features/errores/clasificar';

	let titular: HTMLElement | null = $state(null);

	// Propósito: anunciar el aviso al lector de pantalla al cargar.
	$effect(() => {
		queueMicrotask(() => titular?.focus());
	});
</script>

<svelte:head>
	<title>Mantenimiento — Posta</title>
</svelte:head>

<main class="mx-auto flex max-w-xl flex-col items-center px-6 py-16 text-center">
	<IlustracionVacio nombre="papelitos" />
	<h1
		bind:this={titular}
		tabindex="-1"
		class="font-display text-display-lg mt-4 font-bold text-ink-900 outline-none"
	>
		{TEXTO_MANTENIMIENTO.titular}
	</h1>
	<p class="mt-3 text-body text-ink-600">{TEXTO_MANTENIMIENTO.texto}</p>
</main>

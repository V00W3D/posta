<!--
TYPE: Functional
ROLE: Pantalla única de recurso no disponible (UI-32)
RESPONSIBILITY: Titular + texto + Ir al mapa / Ir al feed idénticos
MAIN OPERATION: Muestra el papelito ya no clavado con foco al titular
-->
<script lang="ts">
	/**
	 * @component ResourceUnavailable
	 * @description Pantalla única UI-32: inexistente, privado, borrado y
	 *              bloqueado se ven idénticos (sin oráculo). Foco al titular
	 *              para que el lector de pantalla anuncie el aviso al cargar.
	 */
	import IlustracionVacio from '$lib/design-system/primitives/IlustracionVacio.svelte';
	import { TEXT_UNAVAILABLE } from '$lib/features/errores/clasificar';

	let titular: HTMLElement | null = $state(null);

	// Propósito: el lector de pantalla anuncia el aviso al cargar.
	// Falla si: el h1 no existe aún; efecto: queda sin anuncio inicial.
	$effect(() => {
		// Espera al próximo tick para que el h1 ya esté montado.
		queueMicrotask(() => titular?.focus());
	});
</script>

<div class="mx-auto flex max-w-xl flex-col items-center px-6 py-16 text-center">
	<IlustracionVacio name="papelitos" />
	<h1
		bind:this={titular}
		tabindex="-1"
		class="font-display text-display-lg mt-4 font-bold text-ink-900 outline-none"
	>
		{TEXT_UNAVAILABLE.titular}
	</h1>
	<p class="mt-3 text-body text-ink-600">{TEXT_UNAVAILABLE.texto}</p>
	<div class="mt-8 flex flex-wrap justify-center gap-3">
		<a
			href="/mapa"
			class="inline-flex items-center justify-center rounded-md bg-brand px-5 py-2.5 font-bold text-white shadow-sm"
			>Ir al mapa</a
		>
		<a
			href="/feed"
			class="inline-flex items-center justify-center rounded-md border border-ink-300 bg-paper-raised px-5 py-2.5 font-medium text-ink-900"
			>Ir al feed</a
		>
	</div>
</div>

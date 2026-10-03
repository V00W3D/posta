<!--
TYPE: Functional
ROLE: Pantalla de error única de la app
RESPONSIBILITY: 404/privado/borrado/bloqueado idénticos y 500/503 sin trazas
MAIN OPERATION: Clasifica el status y muestra el papelito o el error propio
-->
<script lang="ts">
	/**
	 * @component Error
	 * @description Pantalla de error única: inexistente, privado, borrado y
	 *              bloqueado se ven idénticos (sin oráculo); 500/503 muestra
	 *              Reintentar y el request_id en micro. Foco al titular.
	 */
	import { page } from '$app/state';
	import IlustracionVacio from '$lib/design-system/primitives/IlustracionVacio.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import {
		clasificarError,
		extraerRequestId,
		TEXTO_NO_DISPONIBLE,
		TEXTO_SERVIDOR
	} from '$lib/features/errores/clasificar';

	const estado = $derived(page.status);
	const categoria = $derived(clasificarError(estado));
	const requestId = $derived(extraerRequestId((page.error as { message?: unknown } | null)?.message));

	let titular: HTMLElement | null = $state(null);

	// Propósito: el lector de pantalla anuncia el error al cargar.
	// Falla si: el h1 no existe aún; efecto: queda sin anuncio inicial.
	$effect(() => {
		void categoria;
		// Espera al próximo tick para que el h1 ya esté montado.
		queueMicrotask(() => titular?.focus());
	});

	const reintentar = (): void => {
		try {
			window.location.reload();
		} catch {
			// Sin location no hay reintento posible.
		}
	}
</script>

<svelte:head>
	<title>{categoria === 'no-disponible' ? '404' : estado} — Posta</title>
</svelte:head>

<main class="mx-auto flex max-w-xl flex-col items-center px-6 py-16 text-center">
	<IlustracionVacio nombre="papelitos" />
	{#if categoria === 'no-disponible'}
		<h1
			bind:this={titular}
			tabindex="-1"
			class="font-display text-display-lg mt-4 font-bold text-ink-900 outline-none"
		>
			{TEXTO_NO_DISPONIBLE.titular}
		</h1>
		<p class="mt-3 text-body text-ink-600">{TEXTO_NO_DISPONIBLE.texto}</p>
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
	{:else}
		<h1
			bind:this={titular}
			tabindex="-1"
			class="font-display text-display-lg mt-4 font-bold text-ink-900 outline-none"
		>
			{TEXTO_SERVIDOR.titular}
		</h1>
		<p class="mt-3 text-body text-ink-600">{TEXTO_SERVIDOR.texto}</p>
		<div class="mt-8 flex flex-wrap justify-center gap-3">
			<Button variant="brand" onclick={reintentar}>Reintentar</Button>
			<a
				href="/feed"
				class="inline-flex items-center justify-center rounded-md border border-ink-300 bg-paper-raised px-5 py-2.5 font-medium text-ink-900"
				>Ir al feed</a
			>
		</div>
		{#if requestId}
			<p class="mt-4 text-micro text-ink-600 tabular-nums">Código: {requestId}</p>
		{/if}
	{/if}
</main>

<!--
TYPE: Functional
ROLE: Pantalla de error única de la app
RESPONSIBILITY: 404/privado/borrado/bloqueado idénticos y 500/503 sin trazas
MAIN OPERATION: Clasifica el status y muestra el posta o el error propio
-->
<script lang="ts">
	/**
	 * @component Error
	 * @description Pantalla de error única: inexistente, privado, borrado y
	 * bloqueado se ven idénticos (sin oráculo); 500/503 muestra
	 * Reintentar y el request_id en micro. Foco al titular.
	 */
	import { page } from '$app/state';
	import IlustracionVacio from '$lib/design-system/primitives/IlustracionVacio.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import ResourceUnavailable from '$lib/features/errores/ResourceUnavailable.svelte';
	import {
		classifyError,
		extractRequestId,
		TEXT_SERVER,
		TEXT_NOT_FOUND
	} from '$lib/features/errores/logic';

	const status = $derived(page.status);
	const category = $derived(classifyError(status));
	// Sin ruta matcheada la dirección no existe: no es un recurso (sin oráculo
	// intacto para postas/perfiles/grupos) sino una página inexistente.
	const sinRuta = $derived(page.route.id === null);
	const requestId = $derived(extractRequestId((page.error as { message?: unknown } | null)?.message));

	let titular: HTMLElement | null = $state(null);

	// Propósito: el lector de pantalla anuncia el error al cargar.
	// Falla si: el h1 no existe aún; efecto: queda sin anuncio inicial.
	$effect(() => {
		if (category !== 'servidor' && !sinRuta) return;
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
	<title>{category === 'no-disponible' ? '404' : status} — Posta</title>
</svelte:head>

<div class="mx-auto flex max-w-xl flex-col items-center px-6 py-16 text-center">
	<IlustracionVacio name="postas" />
	{#if category === 'no-disponible' && sinRuta}
		<h1
			bind:this={titular}
			tabindex="-1"
			class="font-display text-display-lg mt-4 font-bold text-ink-900 outline-none"
		>
			{TEXT_NOT_FOUND.titular}
		</h1>
		<p class="mt-3 text-body text-ink-600">{TEXT_NOT_FOUND.texto}</p>
		<div class="mt-8 flex flex-wrap justify-center gap-3">
			<a
				href="/feed"
				class="round-md inline-flex items-center justify-center bg-brand px-4 py-2 font-bold text-white shadow-sm"
				>Ir al feed</a
			>
		</div>
	{:else if category === 'no-disponible'}
		<ResourceUnavailable />
	{:else}
		<h1
			bind:this={titular}
			tabindex="-1"
			class="font-display text-display-lg mt-4 font-bold text-ink-900 outline-none"
		>
			{TEXT_SERVER.titular}
		</h1>
		<p class="mt-3 text-body text-ink-600">{TEXT_SERVER.texto}</p>
		<div class="mt-8 flex flex-wrap justify-center gap-3">
			<Button variant="brand" onclick={reintentar}>Reintentar</Button>
			<a
				href="/feed"
				class="round-md inline-flex items-center justify-center border border-ink-300 bg-paper-raised px-4 py-2 font-medium text-ink-900"
				>Ir al feed</a
			>
		</div>
		{#if requestId}
			<p class="mt-4 text-micro text-ink-600 tabular-nums">Código: {requestId}</p>
		{/if}
	{/if}
</div>

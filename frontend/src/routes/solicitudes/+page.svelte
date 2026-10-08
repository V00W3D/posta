<script lang="ts">
	/**
	 * @component SolicitudesPage
	 * @description Solicitudes de seguimiento a pantalla completa: Aceptar y
	 * Rechazar actualizan el contador sin recargar.
	 */
	import { goto } from '$app/navigation';
	import ListaSolicitudes from '$lib/features/world/ListaSolicitudes.svelte';
	import { session } from '$lib/stores/session.svelte';

	let total = $state(0);

	// Propósito: esperar a session.iniciar() del layout; el onMount sin
	// espera redirigía incluso con sesión válida en recarga directa.
	let sessionReady = $state(false);
	$effect(() => {
		if (!session.getCargando() && !sessionReady) {
			sessionReady = true;
			if (!session.getAutenticado()) void goto('/login?redirect=/solicitudes');
		}
	});
</script>

<svelte:head><title>Solicitudes — Posta</title></svelte:head>

<main class="mx-auto w-full max-w-xl px-3 py-4">
	<h1 class="font-display text-xl font-bold text-ink-900">
		SOLICITUDES{#if total > 0} ({total}){/if}
	</h1>
	<div class="mt-3">
		<ListaSolicitudes onconteo={(n) => (total = n)} />
	</div>
	<p class="mt-3">
		<a href="/feed" class="text-body underline hover:text-brand">Volver al feed</a>
	</p>
</main>

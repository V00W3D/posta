<script lang="ts">
	/**
	 * @component SolicitudesPage
	 * @description Solicitudes de seguimiento a pantalla completa: Aceptar y
	 * Rechazar actualizan el contador sin recargar.
	 */
	import { goto } from '$app/navigation';
	import ListaSolicitudes from '$lib/features/mundo/ListaSolicitudes.svelte';
	import { onSessionSettled, session } from '$lib/stores.svelte';

	let total = $state(0);

	// Propósito: esperar a session.refresh() del layout; el onMount sin
	// espera redirigía incluso con sesión válida en recarga directa.
	let gate = $state({ done: false });
	$effect(() => {
		onSessionSettled(gate, () => {
			if (!session.isAuthenticated()) void goto('/ingresar?redirect=/solicitudes');
		});
	});
</script>

<svelte:head><title>Solicitudes — Posta</title></svelte:head>

<div class="mx-auto w-full max-w-xl px-3 py-4">
	<h1 class="font-display text-xl font-bold text-ink-900">
		SOLICITUDES{#if total > 0} ({total}){/if}
	</h1>
	<div class="mt-3">
		<ListaSolicitudes onconteo={(n) => (total = n)} />
	</div>
	<p class="mt-3">
		<a href="/inicio" class="text-body underline hover:text-brand">Volver al feed</a>
	</p>
</div>

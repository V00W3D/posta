<script lang="ts">
	/**
	 * @component Page
	 * @description Compatibilidad: la lista vive en /ajustes/bloqueados;
	 *   esta ruta redirige ahí para no romper enlaces viejos.
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';

	onMount(() => {
		void goto('/ajustes/bloqueados', { replaceState: true });
	});
</script>

<svelte:head><title>Bloqueados y silenciados — Posta</title></svelte:head>

<main class="mx-auto max-w-3xl px-4 py-6">
	<p class="text-body text-ink-700">
		Los bloqueos viven ahora en ajustes. <a class="underline" href="/ajustes/bloqueados">Ir a Bloqueados</a>
	</p>
</main>

<script lang="ts">
	/**
	 * @component Page
	 * @description Compatibilidad: la cuenta vive en /ajustes/datos;
	 *   esta ruta redirige ahí para no romper enlaces viejos.
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';

	onMount(() => {
		void goto('/ajustes/datos', { replaceState: true });
	});
</script>

<svelte:head><title>Mi cuenta — Posta</title></svelte:head>

<main class="mx-auto max-w-3xl px-4 py-6">
	<p class="text-body text-ink-700">
		Tu cuenta vive ahora en ajustes. <a class="underline" href="/ajustes/datos">Ir a Mis datos</a>
	</p>
</main>

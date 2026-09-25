<script lang="ts">
	/**
	 * @component Page
	 * @description La cartelera vive en `/`: esta ruta solo redirige ahí
	 *              para no duplicar el tablero.
	 */

	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';

	onMount(() => {
		goto('/', { replaceState: true });
	});
</script>

<svelte:head><title>Tablero — Posta</title></svelte:head>

<p class="mx-auto max-w-5xl px-4 py-8 text-body text-ink-600">
	El tablero ahora vive en la <a href="/" class="underline hover:text-brand">cartelera</a>.
</p>

<script lang="ts">
	/**
	 * @component Page
	 * @description Redirección legacy: el tablón libre murió con las postas
	 *              borradas; el world es la cartelera vigente.
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';

	onMount(() => {
		void goto('/world', { replaceState: true });
	});
</script>

<svelte:head>
	<title>Tablero — Posta</title>
	<meta http-equiv="refresh" content="0;url=/world" />
</svelte:head>

<main class="mx-auto max-w-xl px-4 py-16 text-center">
	<p class="text-body text-ink-600">
		El tablón se mudó al <a href="/world" class="font-bold underline hover:text-brand">world</a>…
	</p>
</main>

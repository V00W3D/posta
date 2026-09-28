<script lang="ts">
	/**
	 * @component Page
	 * @description Raíz: sin landing, la app arranca en el feed.
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';

	onMount(() => {
		void goto('/feed', { replaceState: true });
	});
</script>

<svelte:head>
	<title>Posta</title>
	<meta http-equiv="refresh" content="0;url=/feed" />
</svelte:head>

<main class="mx-auto max-w-xl px-4 py-16 text-center">
	<p class="text-body text-ink-600">
		Entrando al <a href="/feed" class="font-bold underline hover:text-brand">feed</a>…
	</p>
</main>

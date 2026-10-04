<script lang="ts">
	/**
	 * @component TerminosPage
	 * @description Redirige al PDF; con ?pendiente=1 muestra la aceptación.
	 */
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import DocLegal from '$lib/features/legales/DocLegal.svelte';
	import { destinoSeguro } from '$lib/features/auth/login';

	const pending = page.url.searchParams.get('pendiente') === '1';
	onMount(() => {
		if (!pending) window.location.replace('/terminos.pdf');
	});
</script>

<svelte:head><title>Términos de uso — Posta</title></svelte:head>

{#if pending}
	<DocLegal
		key="terminos"
		pendiente={true}
		destino={destinoSeguro(page.url.searchParams.get('redirect'))}
	/>
{:else}
	<p class="p-8 text-body"><a href="/terminos.pdf">Abrir los Términos de uso (PDF)</a></p>
{/if}

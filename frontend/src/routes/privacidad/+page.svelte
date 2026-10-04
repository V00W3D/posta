<script lang="ts">
	/**
	 * @component PrivacidadPage
	 * @description Redirige al PDF de la Política de privacidad.
	 */
	import { onMount } from 'svelte';

	onMount(() => {
		window.location.replace('/privacidad.pdf');
	});
</script>

<svelte:head><title>Política de privacidad — Posta</title></svelte:head>

<p class="p-8 text-body"><a href="/privacidad.pdf">Abrir la Política de privacidad (PDF)</a></p>

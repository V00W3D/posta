<script lang="ts">
	/**
	 * @component TerminosPage
	 * @description Página pública de Términos de uso; con ?pendiente=1 ofrece aceptar.
	 */
	import { page } from '$app/state';
	import DocLegal from '$lib/features/legales/DocLegal.svelte';
	import { destinoSeguro } from '$lib/features/auth/login';
</script>

<svelte:head><title>Términos de uso — Posta</title></svelte:head>

<DocLegal
	clave="terminos"
	pendiente={page.url.searchParams.get('pendiente') === '1'}
	destino={destinoSeguro(page.url.searchParams.get('redirect'))}
/>

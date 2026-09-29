<script lang="ts">
	/**
	 * @component PrivacidadPage
	 * @description Página pública de la Política de privacidad (solo lectura).
	 */
	import DocLegal from '$lib/features/legales/DocLegal.svelte';
</script>

<svelte:head><title>Política de privacidad — Posta</title></svelte:head>

<DocLegal clave="privacidad" />

<script lang="ts">
	/**
	 * @component NormasPage
	 * @description Página pública de las Normas de la comunidad (solo lectura).
	 */
	import DocLegal from '$lib/features/legales/DocLegal.svelte';
</script>

<svelte:head><title>Normas de la comunidad — Posta</title></svelte:head>

<DocLegal clave="normas" />

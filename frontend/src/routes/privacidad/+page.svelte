<script lang="ts">
	/**
	 * @component PrivacidadPage
	 * @description Redirige al PDF de la Política de privacidad.
	 */
	import { onMount } from 'svelte';
	import IlustracionVacio from '$lib/design-system/primitives/IlustracionVacio.svelte';

	onMount(() => {
		window.location.replace('/privacidad.pdf');
	});
</script>

<svelte:head><title>Política de privacidad — Posta</title></svelte:head>

<main class="mx-auto flex max-w-xl flex-col items-center px-6 py-16 text-center">
	<IlustracionVacio name="postas" />
	<h1 class="font-display text-display-lg mt-4 font-bold text-ink-900">Política de privacidad</h1>
	<p class="mt-3 text-body text-ink-600">El documento se abre en PDF. Si no se abrió solo, tocalo acá:</p>
	<a
		href="/privacidad.pdf"
		class="mt-6 inline-flex h-10 items-center justify-center gap-2 bg-brand px-4 font-bold text-white shadow-sm transition-all hover:bg-brand-hover active:translate-y-[1px]"
	>
		Abrir la Política de privacidad (PDF)
	</a>
</main>

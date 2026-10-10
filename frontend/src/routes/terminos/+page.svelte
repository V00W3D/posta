<script lang="ts">
	/**
	 * @component TerminosPage
	 * @description Redirige al PDF; con ?pendiente=1 muestra la aceptación.
	 */
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import DocLegal from '$lib/features/legales/DocLegal.svelte';
	import IlustracionVacio from '$lib/design-system/primitives/IlustracionVacio.svelte';
	import { destinoSeguro } from '$lib/features/auth/logic';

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
	<main class="mx-auto flex max-w-xl flex-col items-center px-6 py-16 text-center">
		<IlustracionVacio name="postas" />
		<h1 class="font-display text-display-lg mt-4 font-bold text-ink-900">Términos de uso</h1>
		<p class="mt-3 text-body text-ink-600">El documento se abre en PDF. Si no se abrió solo, tocalo acá:</p>
		<a
			href="/terminos.pdf"
			class="mt-6 inline-flex h-10 items-center justify-center gap-2 bg-brand px-4 font-bold text-white shadow-sm transition-all hover:bg-brand-hover active:translate-y-[1px]"
		>
			Abrir los Términos de uso (PDF)
		</a>
	</main>
{/if}

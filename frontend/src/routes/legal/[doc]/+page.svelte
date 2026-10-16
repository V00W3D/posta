<script lang="ts">
	/**
	 * @component LegalPage
	 * @description Documentos legales (LEG-01): /legal/terminos|privacidad|normas.
	 *              Sin ?pendiente=1 redirige al PDF; con pendiente muestra la aceptación.
	 *              Solo términos tiene flujo de aceptación.
	 */
	import { onMount } from 'svelte';
	import { error } from '@sveltejs/kit';
	import { page } from '$app/state';
	import DocLegal from '$lib/features/legales/DocLegal.svelte';
	import IlustracionVacio from '$lib/design-system/primitives/IlustracionVacio.svelte';
	import { destinoSeguro } from '$lib/features/auth/logic';

	const DOCS = {
		terminos: { title: 'Términos de uso', article: 'los', pdf: '/terminos.pdf', conAceptacion: true },
		privacidad: { title: 'Política de privacidad', article: 'la', pdf: '/privacidad.pdf', conAceptacion: false },
		normas: { title: 'Normas de la comunidad', article: 'las', pdf: '/normas.pdf', conAceptacion: false }
	} as const;
	type DocKey = keyof typeof DOCS;

	const raw = page.params.doc ?? '';
	if (!(raw in DOCS)) error(404, 'Documento inexistente');
	const key = raw as DocKey;
	const doc = $derived(DOCS[key]);
	const pending = $derived(page.url.searchParams.get('pendiente') === '1' && doc.conAceptacion);
	onMount(() => {
		if (!pending) window.location.replace(doc.pdf);
	});
</script>

<svelte:head><title>{doc.title} — Posta</title></svelte:head>

{#if pending}
	<DocLegal
		key={key}
		pendiente={true}
		destino={destinoSeguro(page.url.searchParams.get('redirect'))}
	/>
{:else}
	<div class="mx-auto flex max-w-xl flex-col items-center px-6 py-16 text-center">
		<IlustracionVacio name="postas" />
		<h1 class="font-display text-display-lg mt-4 font-bold text-ink-900">{doc.title}</h1>
		<p class="mt-3 text-body text-ink-600">El documento se abre en PDF. Si no se abrió solo, tocalo acá:</p>
		<a
			href={doc.pdf}
			class="round-md mt-6 inline-flex min-h-[44px] items-center justify-center gap-2 bg-brand px-4 font-bold text-white shadow-sm transition-all hover:bg-brand-hover active:translate-y-[1px]"
		>
			Abrir {doc.article} {doc.title} (PDF)
		</a>
	</div>
{/if}

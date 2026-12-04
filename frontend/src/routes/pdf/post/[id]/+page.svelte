<!--
TYPE: Functional
ROLE: Hoja imprimible de una posta (la usa el PDF del backend vía Chromium).
RESPONSIBILITY: Detalle público con el render real y bandera de lista.
MAIN OPERATION: carga el detalle y marca body[data-pdf-lista] al terminar.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import DocRender from '$lib/features/postas/DocRender.svelte';
	import { postsApi } from '$lib/features/postas/api';
	import { extractText, shortTitle } from '$lib/contracts/doc';
	import { precioMoneda } from '$lib/dominio/post';
	import { safeFormatDate } from '$lib/utils';
	import { readTheme, setTheme } from '$lib/stores.svelte';
	import type { DocBlock } from '$lib/contracts/doc';
	import type { Post, PostItem } from '$lib/dominio/post';

	const id = page.params.id ?? '';
	let post: Post | null = $state(null);
	let falta = $state(false);
	let doc = $state<DocBlock[]>([]);
	let items = $state<PostItem[]>([]);
	let author = $state('');
	let created = $state('');
	let etiquetas: string[] = $state([]);

	const markReady = (): void => {
		document.body.dataset['pdfLista'] = 'true';
	};

	/** Propósito: trae el detalle público y avisa al impresor (falta también avisa). */
	onMount(() => {
		// La hoja se imprime en claro siempre: setTheme persiste y gana
		// venga el init del layout antes o después (lee lo persistido).
		const previo = readTheme();
		setTheme('claro');
		void loadDetail();
		return () => setTheme(previo);
	});

	/** Propósito: trae el detalle público y avisa al impresor (falta también avisa). */
	const loadDetail = async (): Promise<void> => {
		try {
			post = await postsApi.detalle(id);
			doc = post.doc;
			items = post.items;
			author = post.author_username;
			created = post.created_at;
			etiquetas = post.etiquetas;
		} catch {
			falta = true;
		} finally {
			// Las fotos pueden tardar: dos frames + reintento corto antes de avisar.
			requestAnimationFrame(() =>
				requestAnimationFrame(() => setTimeout(markReady, 800))
			);
		}
	};

	const title = $derived(shortTitle(doc) || 'Publicación');
	const pm = $derived(precioMoneda(items));
	const date = $derived(safeFormatDate(created, 'es-AR', ''));
</script>

<svelte:head>
	<title>{title} · Posta</title>
</svelte:head>

<main class="hoja">
	{#if falta}
		<p class="hoja-falta">Esa publicación no existe o ya no está vigente.</p>
	{:else if post}
		<div class="hoja-marca">
			<span class="hoja-logo round-full">P</span>
			<span class="hoja-nombre">Posta</span>
		</div>
		<p class="hoja-autor">@{author} · {date}</p>
		<DocRender doc={doc} postId={id} />
		{#if pm}
			<p class="hoja-precio">Precio: {pm.precio}{pm.moneda ? ` ${pm.moneda}` : ''}</p>
		{/if}
		{#if etiquetas.length > 0}
			<p class="hoja-tags">{etiquetas.map((e) => `#${e}`).join('  ')}</p>
		{/if}
		<footer class="hoja-pie">Publicado en Posta · {extractText(post.doc).length} caracteres</footer>
	{:else}
		<p class="hoja-falta">Cargando…</p>
	{/if}
</main>

<style>
	.hoja {
		max-width: 700px;
		margin: 0 auto;
		padding: 32px 28px;
		background: var(--color-paper);
		color: var(--color-ink-900);
		font-family: var(--font-body);
	}
	.hoja-marca {
		display: flex;
		align-items: center;
		gap: 8px;
		background: var(--color-brand);
		color: var(--color-on-brand);
		margin: -32px -28px 20px;
		padding: 14px 28px;
	}
	.hoja-logo {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 28px;
		height: 28px;
		background: var(--color-brand-soft);
		color: var(--color-brand-ink);
		font-family: var(--font-display);
		font-weight: 700;
	}
	.hoja-nombre {
		font-family: var(--font-display);
		font-weight: 700;
		font-size: 1.1rem;
	}
	.hoja-autor {
		color: var(--color-ink-600);
		margin: 0 0 12px;
	}
	.hoja-precio {
		font-weight: 700;
		margin: 12px 0 0;
	}
	.hoja-tags {
		color: var(--color-brand);
		margin: 8px 0 0;
	}
	.hoja-pie {
		margin-top: 24px;
		padding-top: 8px;
		border-top: 1px solid var(--color-ink-200);
		color: var(--color-ink-500);
		font-size: 0.8rem;
	}
	.hoja-falta {
		padding: 48px 0;
		text-align: center;
		color: var(--color-ink-600);
	}
	@media print {
		.hoja {
			max-width: none;
			padding: 0;
		}
		.hoja-marca {
			margin: 0 0 20px;
			print-color-adjust: exact;
		}
	}
</style>

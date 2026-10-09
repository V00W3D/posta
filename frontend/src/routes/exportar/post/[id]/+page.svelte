<!--
TYPE: Functional
ROLE: Exportación imprimible de una publicación (EXP-02)
RESPONSIBILITY: Cargar detalle + mensajes cronológicos y volcarlos como
documento sobrio (título, autor, fecha, precio/zona si hay, texto, hilo).
MAIN OPERATION: GET detalle + lista de mensajes; 404 honesto si no existe.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import HojaExportar from '../../HojaExportar.svelte';
	import EstadoVista from '$lib/design-system/primitives/ViewState.svelte';
	import { postsApi, messageApi } from '$lib/features/posts/api';
	import type { Post, PostMessage, PostItem } from '$lib/domain/post';
	import { shortTitle, extractText } from '$lib/contracts/doc';
	import { precioMoneda } from '$lib/domain/post';
	import { cardDate } from '$lib/utils/format';

	const id = $derived(page.params.id ?? '');
	let post: Post | null = $state(null);
	let mensajes: PostMessage[] = $state([]);
	let estado: 'cargando' | 'lista' | 'falta' | 'fallo' = $state('cargando');
	const hoy = new Date().toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' });

	const precioDe = (items: PostItem[] | undefined): string | null => {
		if (!items?.length) return null;
		const pm = precioMoneda(items);
		return pm ? `${pm.precio}${pm.moneda ? ` ${pm.moneda}` : ''}` : null;
	};

	onMount(async () => {
		try {
			const [p, ms] = await Promise.all([postsApi.detalle(id), messageApi.list(id, 200, 0)]);
			post = p;
			mensajes = ms;
			estado = 'lista';
		} catch (e) {
			estado = (e as { status?: number })?.status === 404 ? 'falta' : 'fallo';
		}
	});
</script>

<svelte:head><title>Exportar publicación · Posta</title></svelte:head>

<EstadoVista cargando={estado === 'cargando'} error={estado === 'fallo' ? 'No se pudo cargar la publicación.' : null} vacio={estado === 'falta'} titleVacio="Esa publicación no existe" textVacio="Puede haber sido borrada.">
{#if estado === 'lista' && post}
	{@const precio = precioDe(post.items)}
	<HojaExportar title={shortTitle(post.doc ?? [])} when={hoy}>
		<p class="meta">@{post.author_username} · {cardDate(post.created_at)}{post.lugar ? ` · ${post.lugar}` : ''}{precio ? ` · ${precio}` : ''}</p>
		<p class="cuerpo">{extractText(post.doc ?? [])}</p>
		{#if mensajes.length}
			<h2>Conversación ({mensajes.length})</h2>
			<ol class="hilo">
				{#each mensajes as m (m.id)}
					<li>
						<p class="meta"><strong>@{m.author_username ?? '¿?'}</strong> · {cardDate(m.created_at)}{m.editado ? ' · editado' : ''}</p>
						<p>{m.cuerpo}</p>
					</li>
				{/each}
			</ol>
		{:else}
			<p class="meta">Sin mensajes todavía.</p>
		{/if}
	</HojaExportar>
{/if}
</EstadoVista>

<style>
	.meta {
		font-size: 0.85rem;
		color: var(--color-ink-600);
		margin-bottom: 0.75rem;
	}
	.cuerpo {
		font-size: 1.05rem;
		line-height: 1.6;
		white-space: pre-wrap;
		margin-bottom: 1.5rem;
	}
	h2 {
		font-size: 1rem;
		margin: 0 0 0.75rem;
		border-bottom: 1px solid var(--color-ink-300);
		padding-bottom: 0.4rem;
	}
	.hilo {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}
	.hilo li p:last-child {
		white-space: pre-wrap;
		line-height: 1.55;
	}
</style>

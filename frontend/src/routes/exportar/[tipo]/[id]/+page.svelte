<!--
TYPE: Functional
ROLE: Exportación imprimible (EXP-02/03): publicación o chat directo.
RESPONSIBILITY: Cargar el detalle y volcarlo como documento sobrio para imprimir.
MAIN OPERATION: tipo=post → detalle + mensajes; tipo=chat → hilo; 404 honesto.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { error } from '@sveltejs/kit';
	import { page } from '$app/state';
	import HojaExportar from '../../HojaExportar.svelte';
	import EstadoVista from '$lib/design-system/primitives/ViewState.svelte';
	import { postsApi, messageApi } from '$lib/features/posts/api';
	import { mensajesApi, type MensajeDirecto } from '$lib/features/messages/api';
	import { session } from '$lib/stores.svelte';
	import type { Post, PostMessage, PostItem } from '$lib/domain/post';
	import { shortTitle, extractText } from '$lib/contracts/doc';
	import { precioMoneda } from '$lib/domain/post';
	import { cardDate, coverDate } from '$lib/utils';

	const tipoParam = page.params.tipo ?? '';
	if (tipoParam !== 'post' && tipoParam !== 'chat') error(404, 'Exportación inexistente');
	const tipo = tipoParam as 'post' | 'chat';
	const id = $derived(page.params.id ?? '');
	const today = coverDate(new Date());
	const yo = session.getUserId();

	let post: Post | null = $state(null);
	let hilo: PostMessage[] = $state([]);
	let peer = $state('');
	let directas: MensajeDirecto[] = $state([]);
	let status: 'cargando' | 'lista' | 'falta' | 'fallo' = $state('cargando');

	const priceOf = (items: PostItem[] | undefined): string | null => {
		if (!items?.length) return null;
		const pm = precioMoneda(items);
		return pm ? `${pm.precio}${pm.moneda ? ` ${pm.moneda}` : ''}` : null;
	};

	/** Propósito: trae publicación + mensajes, o hilo directo; 404/403 ajeno es falta. */
	onMount(async () => {
		try {
			if (tipo === 'post') {
				const [p, ms] = await Promise.all([postsApi.detalle(id), messageApi.list(id, 200, 0)]);
				post = p;
				hilo = ms;
			} else {
				const r = await mensajesApi.chat(id, 200);
				peer = r.con;
				directas = r.mensajes;
			}
			status = 'lista';
		} catch (e) {
			const s = (e as { status?: number })?.status;
			status = s === 404 || s === 403 ? 'falta' : 'fallo';
		}
	});
	const titulo = $derived(tipo === 'post' ? 'Exportar publicación' : 'Exportar chat');
	const faltaTitulo = $derived(tipo === 'post' ? 'Esa publicación no existe' : 'Ese chat no existe');
	const faltaTexto = $derived(tipo === 'post' ? 'Puede haber sido borrada.' : 'Puede no ser tuyo o haber sido borrado.');
</script>

<svelte:head><title>{titulo} · Posta</title></svelte:head>

<EstadoVista cargando={status === 'cargando'} error={status === 'fallo' ? 'No se pudo cargar.' : null} vacio={status === 'falta'} titleVacio={faltaTitulo} textVacio={faltaTexto}>
{#if status === 'lista'}
	{#if tipo === 'post' && post}
		{@const precio = priceOf(post.items)}
		<HojaExportar title={shortTitle(post.doc ?? [])} when={today}>
			<p class="meta">@{post.author_username} · {cardDate(post.created_at)}{post.lugar ? ` · ${post.lugar}` : ''}{precio ? ` · ${precio}` : ''}</p>
			<p class="cuerpo">{extractText(post.doc ?? [])}</p>
			{#if hilo.length}
				<h2>Conversación ({hilo.length})</h2>
				<ol class="hilo">
					{#each hilo as m (m.id)}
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
	{:else if tipo === 'chat'}
		<HojaExportar title={`Chat con @${peer}`} when={today}>
			{#if directas.length}
				<ol class="hilo">
					{#each directas as m (m.id)}
						<li>
							<p class="meta"><strong>{m.author_id === yo ? 'Yo' : `@${peer}`}</strong> · {cardDate(m.created_at)}{m.editado_at ? ' · editado' : ''}</p>
							<p class="cuerpo">{m.cuerpo}</p>
						</li>
					{/each}
				</ol>
			{:else}
				<p class="meta">Sin mensajes.</p>
			{/if}
		</HojaExportar>
	{/if}
{/if}
</EstadoVista>

<style>
	.meta {
		font-size: 0.85rem;
		color: var(--color-ink-600);
		margin-bottom: 0.75rem;
	}
	.cuerpo {
		font-size: 1rem;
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

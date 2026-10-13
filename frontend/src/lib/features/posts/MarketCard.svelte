<script lang="ts">
// Market card: photo-first grid tile for the mercado channel.
// Shows cover photo, price, operation badge, title and zone; click opens detail.
import type { Post } from '$lib/domain/post';
import { imageUrls, shortTitle } from '$lib/contracts/doc';
import { precioMoneda, formatearPrecio } from '$lib/domain/post';
import { cardDate } from '$lib/utils';
import Icon from '$lib/design-system/primitives/Icon.svelte';

type Props = { post: Post; onOpen: (id: string) => void };
const { post, onOpen }: Props = $props();

const photos = $derived(imageUrls(post.doc));
const cover = $derived(photos[0] ?? null);
const price = $derived(precioMoneda(post.items));
const operation = $derived(String(post.items.find((i) => i.data['key'] === 'operacion')?.data['value'] ?? ''));
const title = $derived(shortTitle(post.doc));
</script>

<article class="market-card" data-post-id={post.id}>
	<button type="button" class="market-hit" onclick={() => onOpen(post.id)} aria-label={`Abrir: ${title}`}>
		{#if cover}
			<img class="market-foto" src={cover} alt="" loading="lazy" />
		{:else}
			<div class="market-foto market-vacia" aria-hidden="true"><Icon name="Tag" tamano={24} /></div>
		{/if}
		{#if operation}
			<span class="market-op">{operation}</span>
		{/if}
		<span class="market-cuerpo">
			{#if price}
				<strong class="market-precio">{formatearPrecio(price.precio, price.moneda)}{post.flex_price ? ' · charlable' : ''}</strong>
			{/if}
			<span class="market-titulo">{title}</span>
			<span class="market-meta">
				{#if post.lugar}<Icon name="MapPin" tamano={16} /> {post.lugar} · {/if}{cardDate(post.created_at)}
			</span>
		</span>
	</button>
</article>

<style>
	.market-card {
		min-width: 0;
		border: 1px solid var(--color-ink-300);
		background: var(--color-paper-raised);
	}
	.market-hit {
		display: block;
		width: 100%;
		padding: 0;
		border: 0;
		background: none;
		cursor: pointer;
		text-align: start;
		color: inherit;
	}
	.market-foto {
		display: block;
		width: 100%;
		aspect-ratio: 4 / 3;
		object-fit: cover;
		background: var(--color-ink-100);
	}
	.market-vacia {
		display: flex;
		align-items: center;
		justify-content: center;
		color: var(--color-ink-400);
	}
	.market-op {
		display: inline-block;
		margin: 0.5rem 0 0 0.5rem;
		padding: 0.1rem 0.5rem;
		font-size: var(--text-caption);
		font-weight: 700;
		text-transform: capitalize;
		background: var(--color-ink-100);
		color: var(--color-ink-900);
	}
	.market-cuerpo {
		display: block;
		padding: 0.5rem 0.75rem 0.75rem;
	}
	.market-precio {
		display: block;
		font-size: var(--text-body);
	}
	.market-titulo {
		display: -webkit-box;
		line-clamp: 2;
		-webkit-line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
		font-size: var(--text-caption);
		color: var(--color-ink-900);
	}
	.market-meta {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		margin-top: 0.25rem;
		font-size: var(--text-caption);
		color: var(--color-ink-600);
	}
</style>

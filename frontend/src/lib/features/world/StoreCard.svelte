<script lang="ts">
	// TYPE: Functional
	// ROLE: Card cuadrada compacta de la vista Tienda del feed.
	// RESPONSIBILITY: Solo presentar foto, precio y título y navegar al detalle.
	// MAIN OPERATION: TiendaCard (presenta una posta de venta o servicio).
	/**
	 * @component TiendaCard
	 * @description Card cuadrada de la vista Tienda: foto aspect-square,
	 *              precio y título a una línea. Click o Enter navega al
	 *              detalle en /postas/:id.
	 * @prop {Posta} posta - Posta de venta_oferta o servicio.
	 */
	import { goto } from '$app/navigation';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import type { Post } from '$lib/domain/post';

	type Props = {
		post: Post;
	};

	let { post }: Props = $props();

	const ir = () => {
		void goto(`/postas/${post.id}`);
	}
</script>

<div
	class="flex cursor-pointer flex-col overflow-hidden border border-ink-300 bg-paper-raised hover:border-brand"
	role="button"
	tabindex="0"
	aria-label={`${post.titulo}${post.precio ? `, ${post.precio}` : ''}`}
	onclick={ir}
	onkeydown={(e) => {
		if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault();
			ir();
		}
	}}
>
	{#if post.foto}
		<img
			src={post.foto}
			alt={`Foto de ${post.titulo}`}
			loading="lazy"
			class="aspect-square w-full object-cover"
		/>
	{:else}
		<span
			aria-hidden="true"
			class="flex aspect-square w-full items-center justify-center bg-ink-200 text-ink-600"
		>
			<Icon name="ImageOff" tamano={24} />
		</span>
	{/if}
	<div class="flex min-w-0 flex-col gap-0.5 p-2">
		{#if post.precio}
			<p class="truncate font-display text-body font-black text-ink-900">{post.precio}</p>
		{/if}
		<p class="truncate text-body text-ink-700">{post.titulo}</p>
	</div>
</div>

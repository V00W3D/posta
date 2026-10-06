<script lang="ts">
	// TYPE: Functional
	// ROLE: Card cuadrada compacta de la vista Tienda del feed.
	// RESPONSIBILITY: Solo presentar foto, precio y título y navegar al detalle.
	// MAIN OPERATION: TiendaCard (presenta una posta de venta o servicio).
	/**
	 * @component TiendaCard
	 * @description Card cuadrada de la vista Tienda: foto 4:3, precio dentro
	 *              de la tarjeta en su fila (nowrap, pasa a su línea si no
	 *              cabe) y título a máx 2 líneas. Click o Enter navega al
	 *              detalle en /postas/:id.
	 * @prop {Posta} posta - Posta de venta_oferta o servicio.
	 */
	import { goto } from '$app/navigation';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import { safeUrl } from '$lib/utils/format';
	import type { Post } from '$lib/domain/post';

	type Props = {
		post: Post;
	};

	let { post }: Props = $props();

	// Propósito: portada = primera foto; si cae, recuadro imagen-rota compacto.
	let rota = $state(false);
	let photoSrc = $derived(safeUrl(post.fotos[0]));
	$effect(() => {
		void post.fotos;
		rota = false;
	});

	const ir = () => {
		void goto(`/postas/${post.id}`);
	}
</script>

<div
	class="flex min-w-0 cursor-pointer flex-col overflow-hidden border border-ink-300 bg-paper-raised hover:border-brand"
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
	{#if photoSrc && !rota}
		<img
			src={photoSrc}
			alt={`Foto de ${post.titulo}`}
			loading="lazy"
			class="aspect-[4/3] w-full object-cover"
			onerror={() => { rota = true; }}
		/>
	{:else}
		<span
			role={photoSrc ? 'img' : undefined}
			aria-label={photoSrc ? `La imagen de «${post.titulo}» no cargó` : undefined}
			aria-hidden={photoSrc ? undefined : 'true'}
			class="flex aspect-[4/3] w-full items-center justify-center bg-ink-100 text-ink-600"
		>
			<Icon name="ImageOff" tamano={24} />
		</span>
	{/if}
	<div class="flex min-w-0 flex-col gap-0.5 p-2">
		{#if post.precio}
			<p class="min-w-0 text-right font-display text-body font-black whitespace-nowrap tabular-nums text-ink-900">{post.precio}</p>
		{/if}
		<p class="min-w-0 wrap-break-word line-clamp-2 text-body text-ink-700">{post.titulo}</p>
	</div>
</div>

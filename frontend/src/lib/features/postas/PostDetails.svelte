<script lang="ts">
	/**
	 * @component PostDetails
	 * @description Sección "Detalles" del detalle: un renglón por item según kind
	 *              (attribute fila clave-valor, image foto, url enlace externo,
	 *              date fecha). Estilo diario.
	 */
	import type { PostItem } from '$lib/dominio/post';
	import { precioMoneda, formatearPrecio } from '$lib/dominio/post';
	import { safeFormatDate, safeUrl } from '$lib/utils';

	type Props = {
		items: PostItem[];
	};

	let { items }: Props = $props();

	// Propósito: foto caída del detalle muestra recuadro compacto, no hueco.
	let rotas = $state<Record<number, boolean>>({});

	const texto = (v: unknown): string => {
		return typeof v === 'string' ? v : '';
	}
</script>

{#if items.length > 0}
	<section
		aria-label="Detalles de la publicación"
		class="round-lg mt-4 border border-ink-200 bg-paper-raised px-6 py-4"
	>
		<h2 class="font-display text-lg font-semibold text-ink-900">Detalles</h2>
		<dl class="mt-2 divide-y divide-ink-200">
			{#each [...items].sort((a, b) => a.position - b.position) as item}
				{#if item.kind === 'attribute' && item.data['key'] === 'moneda'}
					<!-- La moneda se muestra junto al precio, no como renglón propio. -->
				{:else if item.kind === 'attribute'}
					{@const esPrecio = item.data['key'] === 'precio'}
					{@const pm = esPrecio ? precioMoneda(items) : null}
					{@const key = texto(item.data['key'])}
					<div class="flex min-w-0 flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2">
						<dt class="min-w-0 wrap-break-word text-caption text-ink-600">{item.label || key}</dt>
						<dd class="min-w-0 wrap-break-word text-right text-body text-ink-900 {esPrecio ? 'whitespace-nowrap tabular-nums' : ''}">
							{pm ? formatearPrecio(pm.precio, pm.moneda) : texto(item.data['value'])}
						</dd>
					</div>
				{:else if item.kind === 'image'}
					{@const src = safeUrl(item.data['url'])}
					{#if src}
						<div class="py-2">
							<dt class="text-caption text-ink-600">{item.label}</dt>
							<dd class="mt-1">
								{#if !rotas[item.position]}
									<img
										{src}
										alt={item.label}
										loading="lazy"
										class="aspect-[4/3] w-full max-w-md border border-ink-200 bg-ink-100 object-cover"
										onerror={() => { rotas = { ...rotas, [item.position]: true }; }}
									/>
								{:else}
									<span role="img" aria-label={`La imagen «${item.label}» no cargó`} class="flex aspect-[4/3] w-full max-w-md items-center justify-center border border-ink-200 bg-ink-100 text-caption text-ink-600">
										Imagen no disponible
									</span>
								{/if}
							</dd>
						</div>
					{/if}
				{:else if item.kind === 'url'}
					{@const href = safeUrl(item.data['url'])}
					{#if href}
						<div class="flex min-w-0 flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2">
							<dt class="min-w-0 wrap-break-word text-caption text-ink-600">{item.label}</dt>
							<dd class="min-w-0 wrap-break-word text-right text-body">
								<a
									{href}
									target="_blank"
									rel="noopener noreferrer"
									class="text-brand hover:underline">{href}<span class="sr-only">(se abre en otra pestaña)</span></a
								>
							</dd>
						</div>
					{/if}
				{:else if item.kind === 'date'}
					<div class="flex min-w-0 flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2">
						<dt class="min-w-0 wrap-break-word text-caption text-ink-600">{item.label}</dt>
						<dd class="min-w-0 wrap-break-word text-right text-body text-ink-900">
							{safeFormatDate(texto(item.data['start']), 'es-AR', 'a convenir')}
						</dd>
					</div>
				{/if}
			{/each}
		</dl>
	</section>
{/if}

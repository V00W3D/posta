<script lang="ts">
	/**
	 * @component PostaDetalles
	 * @description Sección "Detalles" del detalle: un renglón por item según kind
	 *              (attribute fila clave-valor, image foto, url enlace externo,
	 *              date fecha, location coordenadas con ver en mapa). Estilo diario.
	 */
	import type { PostaItem } from '$lib/domain/posta';
	import { precioMoneda, formatearPrecio } from '$lib/domain/posta';
	import { formatoFechaSeguro, urlSegura } from '$lib/utils/format';
	import Icono from '$lib/design-system/primitives/Icono.svelte';

	type Props = {
		items: PostaItem[];
	};

	let { items }: Props = $props();

	const texto = (v: unknown): string => {
		return typeof v === 'string' ? v : '';
	}

	const numero = (v: unknown): number | null => {
		return typeof v === 'number' && Number.isFinite(v) ? v : null;
	}
</script>

{#if items.length > 0}
	<section
		aria-label="Detalles de la posta"
		class="mt-4 border border-ink-200 bg-paper-raised px-6 py-4"
		style="border-radius: var(--radius-xs);"
	>
		<h2 class="font-display text-lg font-semibold text-ink-900">Detalles</h2>
		<dl class="mt-2 divide-y divide-ink-200">
			{#each [...items].sort((a, b) => a.position - b.position) as item}
				{#if item.kind === 'attribute' && item.data['key'] === 'moneda'}
					<!-- La moneda se muestra junto al precio, no como renglón propio. -->
				{:else if item.kind === 'attribute'}
					{@const esPrecio = item.data['key'] === 'precio'}
					{@const pm = esPrecio ? precioMoneda(items) : null}
					{@const clave = texto(item.data['key'])}
					<div class="flex items-baseline justify-between gap-4 py-2">
						<dt class="text-caption text-ink-600">{item.label || clave}</dt>
						<dd class="text-right text-body text-ink-900">
							{pm ? formatearPrecio(pm.precio, pm.moneda) : texto(item.data['value'])}
						</dd>
					</div>
				{:else if item.kind === 'image'}
					{@const src = urlSegura(item.data['url'])}
					{#if src}
						<div class="py-2">
							<dt class="text-caption text-ink-600">{item.label}</dt>
							<dd class="mt-1">
								<img
									{src}
									alt={item.label}
									loading="lazy"
									class="aspect-video w-full border border-ink-200 object-cover"
								/>
							</dd>
						</div>
					{/if}
				{:else if item.kind === 'url'}
					{@const href = urlSegura(item.data['url'])}
					{#if href}
						<div class="flex items-baseline justify-between gap-4 py-2">
							<dt class="text-caption text-ink-600">{item.label}</dt>
							<dd class="text-right text-body">
								<a
									{href}
									target="_blank"
									rel="noopener noreferrer"
									class="text-brand hover:underline">{href}</a
								>
							</dd>
						</div>
					{/if}
				{:else if item.kind === 'date'}
					<div class="flex items-baseline justify-between gap-4 py-2">
						<dt class="text-caption text-ink-600">{item.label}</dt>
						<dd class="text-right text-body text-ink-900">
							{formatoFechaSeguro(texto(item.data['start']), 'es-AR', 'a convenir')}
						</dd>
					</div>
				{:else if item.kind === 'location'}
					{@const lat = numero(item.data['lat'])}
					{@const lng = numero(item.data['lng'])}
					<div class="flex items-baseline justify-between gap-4 py-2">
						<dt class="text-caption text-ink-600">{item.label}</dt>
						<dd class="text-right text-body text-ink-900">
							{#if lat !== null && lng !== null}
								<span>{lat}, {lng}</span>
								<a
									class="ml-2 inline-flex items-center gap-1 text-caption text-ink-600 hover:text-ink-900"
									href="https://www.google.com/maps/search/?api=1&query={lat},{lng}"
									target="_blank"
									rel="noopener noreferrer"
								>
									<Icono nombre="MapPin" /><span>ver en mapa</span>
								</a>
							{:else}
								<span>—</span>
							{/if}
						</dd>
					</div>
				{/if}
			{/each}
		</dl>
	</section>
{/if}

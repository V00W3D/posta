<!--
TYPE: Functional
ROLE: Cuerpo visual de la tarjeta del feed
RESPONSIBILITY: Título, foto, precio/lugar, métrica y últimos mensajes
MAIN OPERATION: Renderiza el centro de FeedCard con valores ya derivados
-->
<script lang="ts">
	/**
	 * @component FeedCardCuerpo
	 * @description Centro de la tarjeta: título, cuerpo, foto, bloque de
	 *              venta/lugar, sellos, métrica y últimos mensajes.
	 */
	import type { Posta } from '$lib/domain/posta';

	interface Props {
		posta: Posta;
		metrica: string;
		puedeVerLugar: boolean;
		esVenta: boolean;
		esFlex: boolean;
		noDisponible: boolean;
		esMia: boolean;
		cambiandoDisponible: boolean;
		n: (t: string) => number;
		ondisponible: (valor: boolean) => void;
	}

	let {
		posta,
		metrica,
		puedeVerLugar,
		esVenta,
		esFlex,
		noDisponible,
		esMia,
		cambiandoDisponible,
		n,
		ondisponible
	}: Props = $props();
</script>

<h2 class="mt-3 font-display text-display font-bold text-ink-900">{posta.titulo}</h2>
{#if posta.author_vive_en?.trim()}
	<p class="mt-1 text-caption text-ink-600">Vive en {posta.author_vive_en}</p>
{/if}
{#if posta.cuerpo?.trim()}
	<p class="mt-1 line-clamp-4 max-w-prose text-body leading-relaxed text-ink-700">
		{posta.cuerpo}
	</p>
{/if}

{#if esVenta}
	{#if posta.foto}
		<img
			src={posta.foto}
			alt={`Foto de ${posta.titulo}`}
			loading="lazy"
			class="mt-3 aspect-video max-h-64 w-full border border-ink-200 object-cover"
		/>
	{/if}
	{#if posta.precio}
		<p class="mt-2 font-display text-display font-black text-ink-900">{posta.precio}</p>
	{/if}
	<div class="mt-1 flex flex-wrap items-center gap-2">
		{#if esFlex}
			<span class="bg-ink-900 px-2 py-1 text-caption font-bold text-white">Precio charlable</span>
		{/if}
		{#if noDisponible}
			<span class="border border-ink-300 px-2 py-1 text-caption font-bold text-ink-600">No disponible</span>
		{/if}
		{#if esMia && !posta.resolved}
			<label class="inline-flex min-h-[44px] cursor-pointer items-center gap-2 px-2 text-body font-semibold text-ink-700">
				<input
					type="checkbox"
					checked={posta.disponible !== false}
					disabled={cambiandoDisponible}
					onchange={(e) => ondisponible((e.currentTarget as HTMLInputElement).checked)}
					aria-label="Disponible para la venta"
					class="h-5 w-5 accent-ink-900"
				/>
				Disponible
			</label>
		{/if}
	</div>
{:else if posta.categoria === 'lugares'}
	{#if posta.foto}
		<img
			src={posta.foto}
			alt={`Foto de ${posta.titulo}`}
			loading="lazy"
			class="mt-3 aspect-video max-h-96 w-full border border-ink-200 object-cover"
		/>
	{/if}
	{#if posta.lugar}
		{#if puedeVerLugar}
			<p class="mt-2 text-body font-bold text-ink-900">Lugar: {posta.lugar}</p>
		{:else}
			<p class="mt-2 text-body text-ink-600">Lugar privado · marcá Voy para verlo</p>
		{/if}
	{/if}
{:else if posta.categoria === 'objetos_perdidos' && posta.lugar}
	<p class="mt-2 text-body font-bold text-ink-900">Perdido en: {posta.lugar}</p>
{/if}

{#if posta.categoria === 'alerta_reporte' && n('confirmo') >= 15}
	<p class="mt-2 inline-block bg-ink-900 px-2 py-1 text-caption font-bold text-white">
		Verificada por vecinos
	</p>
{/if}
{#if posta.categoria === 'propuesta' && n('me_sumo') >= 10}
	<p class="mt-2 inline-block bg-ink-900 px-2 py-1 text-caption font-bold text-white">
		Con apoyo
	</p>
{/if}

<p class="mt-2 text-caption text-ink-600" aria-label="Contadores">{metrica}</p>

{#if (posta.ultimos_mensajes?.length ?? 0) > 0 && ['venta_oferta', 'propuesta', 'servicio', 'lugares'].includes(posta.categoria)}
	<ul class="mt-2 flex flex-col gap-1 border-t border-ink-200 pt-2" aria-label="Últimos mensajes">
		{#each posta.ultimos_mensajes!.slice(0, 2) as m}
			<li class="truncate text-body text-ink-700">
				<span class="font-bold text-ink-900">{m.author_username}:</span>
				{m.cuerpo}
			</li>
		{/each}
	</ul>
{/if}

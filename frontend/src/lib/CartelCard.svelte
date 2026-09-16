<script lang="ts">
	// TYPE: Functional
	// ROLE: Tarjeta de cartel — mapea el JSON de CartelOut directo a la UI.
	// RESPONSIBILITY: Mostrar un Cartel con categoría, título, cuerpo, autor, zona y fecha.
	// MAIN OPERATION: render del cartel recibido por props.

	import type { Cartel } from '$lib/api';

	interface Props {
		cartel: Cartel;
	}

	let { cartel }: Props = $props();

	function formatDate(iso: string): string {
		return new Date(iso).toLocaleDateString('es-AR');
	}
</script>

<article class="flex flex-col rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
	<div class="mb-2 flex items-center justify-between gap-2">
		<span class="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">
			{cartel.categoria}
		</span>
		{#if cartel.lat !== null && cartel.lng !== null}
			<span class="text-xs text-gray-400" title="Ver en mapa">📍 ver en mapa</span>
		{/if}
	</div>
	<h3 class="text-base font-semibold text-gray-900">{cartel.titulo}</h3>
	{#if cartel.cuerpo}
		<p class="mt-1 line-clamp-3 text-sm text-gray-600">{cartel.cuerpo}</p>
	{/if}
	<footer class="mt-3 flex items-center justify-between gap-2 text-xs text-gray-400">
		<span>{cartel.author_username} · {cartel.zone ?? 'Sin zona'}</span>
		<span>{formatDate(cartel.created_at)}</span>
	</footer>
</article>
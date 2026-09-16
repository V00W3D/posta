<script lang="ts">
	// Tarjeta de cartel de la cartelera — pieza base de la UI de Posta.
	// Recibe los campos mínimos de un Cartel y los presenta como tarjeta.
	interface Props {
		categoria: string;
		titulo: string;
		texto: string;
		autor: string;
		barrio: string;
		conUbicacion: boolean;
	}

	let {
		categoria,
		titulo,
		texto,
		autor,
		barrio,
		conUbicacion = false
	}: Props = $props();
</script>

<article class="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
	<div class="mb-2 flex items-center justify-between">
		<span class="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">
			{categoria}
		</span>
		{#if conUbicacion}
			<span class="text-xs text-gray-400" title="Tiene ubicación">📍 ver en mapa</span>
		{/if}
	</div>
	<h3 class="text-base font-semibold text-gray-900">{titulo}</h3>
	<p class="mt-1 text-sm text-gray-600">{texto}</p>
	<footer class="mt-3 text-xs text-gray-400">
		{autor} · {barrio}
	</footer>
</article>
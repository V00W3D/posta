<script lang="ts">
	/**
	 * @component Error
	 * @description Página de error global — tapa cualquier ruta o fallo con
	 *              un 404 amable estilo diario y un botón para volver.
	 */

	import { page } from '$app/state';

	const estado = $derived(page.status);
	const mensaje = $derived(
		estado === 404
			? 'La página que buscás no existe o se archivó.'
			: 'Algo salió mal de nuestro lado. Probá de nuevo en un rato.'
	);
</script>

<svelte:head>
	<title>{estado} — Posta</title>
</svelte:head>

<main class="mx-auto flex max-w-xl flex-col items-center px-6 py-24 text-center">
	<p class="type-kicker text-ink-600">Posta · {estado}</p>
	<h1 class="mt-3 font-display text-display-xl font-semibold text-ink-900">
		{estado === 404 ? 'Acá no hay ninguna posta' : 'Se nos cayó la tinta'}
	</h1>
	<p class="mt-3 text-body text-ink-600">{mensaje}</p>
	<a
		href="/tablero"
		class="hover:bg-brand-strong mt-8 inline-block cursor-pointer bg-brand px-5 py-2.5 text-body font-semibold text-white transition-colors"
	>
		Volver a la cartelera
	</a>
</main>

<script lang="ts">
	/**
	 * @component DisenoPage
	 * @description Referencia visual de DIS-01 (tokens y papelitos). Solo en
	 *              desarrollo: en producción muestra "no existe".
	 */
	import { PAPELES_CATALOGO, papelDeCategoria } from '$lib/features/postas/papel';
	import { THEME } from '$lib/design-system/tokens';

	const esDev = import.meta.env.DEV;
	const pares: Array<[string, string]> = [
		['paper', THEME.paper],
		['ink-900', THEME.ink900],
		['brand', THEME.brand],
		['brand-hover', THEME.brandHover],
		['brand-active', THEME.brandActive],
		['senal', THEME.senal],
		['disabled-bg', THEME.disabledBg]
	];
</script>

<svelte:head>
	<title>Referencia visual — Posta</title>
	<meta name="robots" content="noindex" />
</svelte:head>

{#if !esDev}
	<main class="mx-auto max-w-xl px-4 py-16 text-center">
		<h1 class="text-display">Esta página no existe</h1>
		<p class="mt-2 text-body text-ink-600">
			La referencia visual solo está disponible en desarrollo.
		</p>
	</main>
{:else}
	<main class="mx-auto max-w-3xl px-4 py-8">
		<h1 class="text-display-lg">Referencia visual (DIS-01)</h1>
		<p class="type-kicker mt-1">Solo en desarrollo · no se publica</p>

		<h2 class="mt-8 text-display-sm">Color base</h2>
		<div class="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
			{#each pares as [nombre, hex] (nombre)}
				<div class="rounded-md border border-ink-200 p-2">
					<div class="h-10 rounded-sm" style="background: {hex}"></div>
					<p class="mt-1 text-caption font-semibold">{nombre}</p>
					<p class="text-micro text-ink-600 tabular-nums">{hex}</p>
				</div>
			{/each}
		</div>

		<h2 class="mt-8 text-display-sm">Papelitos por categoría (7)</h2>
		<div class="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
			{#each Object.entries(PAPELES_CATALOGO) as [slug, par] (slug)}
				{@const resuelto = papelDeCategoria(slug)}
				<article
					class="rounded-md border border-ink-200 p-3"
					style="background: {resuelto.tinta}; border-top: 6px solid {resuelto.cinta}"
				>
					<p class="text-caption font-bold uppercase" style="color: {resuelto.cinta}">
						{par.icono} · {slug}
					</p>
					<p class="mt-1 text-body font-semibold text-ink-900">Título de ejemplo</p>
					<p class="text-caption text-ink-600 tabular-nums">1 234 · hace 3 h</p>
				</article>
			{/each}
		</div>

		<h2 class="mt-8 text-display-sm">Tipografía</h2>
		<div class="mt-3 space-y-2 rounded-md border border-ink-200 bg-paper-raised p-4">
			<p class="text-display-xl">Display XL 44</p>
			<p class="text-display-lg">Display LG 30</p>
			<p class="text-display">Display 24</p>
			<p class="text-display-sm">Display SM 20</p>
			<p class="text-body-lg">Body LG 17 · la ciudad es el protagonista y el resto es papel.</p>
			<p class="text-body">Body 15 · toda la app se ve como una sola cosa.</p>
			<p class="text-caption">Caption 12 · ayuda debajo del campo.</p>
			<p class="text-micro">Micro 11 · versión y pie.</p>
		</div>

		<h2 class="mt-8 text-display-sm">Botones y estados</h2>
		<div class="mt-3 flex flex-wrap items-center gap-3 rounded-md border border-ink-200 bg-paper-raised p-4">
			<button type="button" class="min-h-[44px] rounded-md bg-senal px-4 font-bold text-ink-900">
				Publicar
			</button>
			<button type="button" class="min-h-[44px] rounded-md bg-brand px-4 font-bold text-white">
				Primario
			</button>
			<button
				type="button"
				class="min-h-[44px] cursor-not-allowed rounded-md bg-disabled-bg px-4 font-bold text-disabled-ink"
				disabled
			>
				Deshabilitado
			</button>
		</div>

		<h2 class="mt-8 text-display-sm">Elevación y capas</h2>
		<div class="mt-3 flex flex-wrap gap-3">
			<div class="rounded-md bg-paper-raised p-4 shadow-sm">sm · reposo</div>
			<div class="rounded-md bg-paper-raised p-4 shadow-md">md · hover/menú</div>
			<div class="rounded-md bg-paper-raised p-4 shadow-lg">lg · modal</div>
			<div class="rounded-md bg-paper-raised p-4 shadow-lift">lift · papelito</div>
		</div>
		<p class="mt-2 text-caption text-ink-600">
			z: mapa 0 · overlay 10 · nav 30 · menú 40 · hoja 50 · toast 60 · tooltip 70
		</p>
	</main>
{/if}

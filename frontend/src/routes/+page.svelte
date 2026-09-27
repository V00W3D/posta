<script lang="ts">
	/**
	 * @component Page
	 * @description Landing de la cartelera: propuesta, cómo funciona y
	 *              accesos al tablero y al registro. Sin datos vivos.
	 */
	import { goto } from '$app/navigation';
	import Button from '$lib/design-system/primitives/Button.svelte';
</script>

<svelte:head>
	<title>Posta — La cartelera hiperlocal del barrio</title>
	<meta
		name="description"
		content="Posta es la cartelera hiperlocal del barrio: publicá, pegá y mové tu aviso en vivo en el tablón del barrio."
	/>
</svelte:head>

<header class="border-b border-ink-300 bg-paper px-4 py-3">
	<div class="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2">
		<p class="font-display text-2xl font-black tracking-tight text-ink-900">Posta</p>
		<div class="flex shrink-0 gap-2">
			<Button variant="secondary" size="sm" onclick={() => goto('/register')}>Registrarse</Button>
			<Button variant="brand" size="sm" onclick={() => goto('/login')}>Entrar</Button>
		</div>
	</div>
</header>

<main class="mx-auto max-w-5xl px-4 sm:px-6">
	<!-- Hero -->
	<section class="py-10 text-center sm:py-20" aria-labelledby="hero">
		<h1
			id="hero"
			class="font-display text-3xl font-black tracking-tight text-balance text-ink-900 sm:text-6xl"
		>
			La cartelera hiperlocal del barrio
		</h1>
		<p class="mx-auto mt-4 max-w-2xl text-body text-ink-600 sm:text-body-lg">
			Lo que vendés, buscás, encontraste o querés avisar, pegado en el tablón que miran tus vecinos.
			Con ubicación verificada del barrio, sin algoritmos en el medio.
		</p>
		<div class="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row sm:flex-wrap">
			<Button variant="brand" onclick={() => goto('/tablero')}>Abrir el tablero</Button>
			<Button variant="secondary" onclick={() => goto('/register')}>Crear mi cuenta</Button>
		</div>
	</section>

	<!-- Cómo funciona -->
	<section class="grid gap-4 pb-12 sm:grid-cols-3 sm:pb-14" aria-label="Cómo funciona">
		<article class="border-2 border-ink-900 bg-paper p-5" style="rotate: -0.6deg;">
			<p class="text-micro font-bold tracking-widest text-brand uppercase">1 · Publicá</p>
			<h2 class="mt-1 font-display text-xl font-bold">Contá qué necesitás</h2>
			<p class="mt-2 text-caption text-ink-600">
				Escribí tu aviso con foto si vendés algo y confirmá que estás en la zona del barrio.
			</p>
		</article>
		<article class="border-2 border-ink-900 bg-paper p-5" style="rotate: 0.5deg;">
			<p class="text-micro font-bold tracking-widest text-brand uppercase">2 · Pegá</p>
			<h2 class="mt-1 font-display text-xl font-bold">Tu papelito queda en el tablón</h2>
			<p class="mt-2 text-caption text-ink-600">
				Cae en el paño de corcho junto a los avisos de tus vecinos, a la vista de todos.
			</p>
		</article>
		<article class="border-2 border-ink-900 bg-paper p-5" style="rotate: -0.4deg;">
			<p class="text-micro font-bold tracking-widest text-brand uppercase">3 · Movelo en vivo</p>
			<h2 class="mt-1 font-display text-xl font-bold">Arrastrá y se ve al instante</h2>
			<p class="mt-2 text-caption text-ink-600">
				Arrastrá tu papelito donde quieras: los vecinos lo ven moverse en el momento.
			</p>
		</article>
	</section>

	<!-- Muestra honesta: papelitos de ejemplo, no datos reales -->
	<section class="pb-16" aria-label="Cómo se ve el tablero">
		<h2 class="text-center font-display text-2xl font-bold">Así se ve el tablón</h2>
		<p class="mt-1 text-center text-caption text-ink-600">
			Ejemplos ilustrativos — los avisos reales están en el tablero.
		</p>
		<div class="mt-5 grid gap-4 sm:grid-cols-3" aria-hidden="true">
			<div class="border border-ink-300 bg-caution/20 p-4" style="rotate: -1deg;">
				<p class="text-micro font-bold tracking-widest uppercase">Vendo</p>
				<p class="mt-1 font-bold">Bici playera rodado 28</p>
				<p class="mt-1 text-caption text-ink-600">Ejemplo ilustrativo</p>
			</div>
			<div class="border border-ink-300 bg-success/15 p-4" style="rotate: 1deg;">
				<p class="text-micro font-bold tracking-widest uppercase">Encontrado</p>
				<p class="mt-1 font-bold">Llaves con llavero azul</p>
				<p class="mt-1 text-caption text-ink-600">Ejemplo ilustrativo</p>
			</div>
			<div class="border border-ink-300 bg-paper p-4 shadow-md" style="rotate: -0.5deg;">
				<p class="text-micro font-bold tracking-widest uppercase">Aviso</p>
				<p class="mt-1 font-bold">Corte de agua el jueves</p>
				<p class="mt-1 text-caption text-ink-600">Ejemplo ilustrativo</p>
			</div>
		</div>
		<p class="mt-6 text-center">
			<a href="/tablero" class="text-body font-semibold underline hover:text-brand">
				Ver el tablero en vivo →
			</a>
		</p>
	</section>
</main>

<footer class="border-t border-ink-300 px-4 py-6">
	<div
		class="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 text-center sm:flex-row sm:text-left"
	>
		<p class="font-display text-lg font-black text-ink-900">Posta</p>
		<p class="text-caption text-ink-600">La cartelera hiperlocal del barrio · hecha por vecinos</p>
		<nav aria-label="Enlaces del sitio" class="flex gap-4">
			<a href="/tablero" class="text-caption font-semibold underline hover:text-brand">Tablero</a>
			<a href="/register" class="text-caption font-semibold underline hover:text-brand"
				>Crear cuenta</a
			>
			<a href="/login" class="text-caption font-semibold underline hover:text-brand">Entrar</a>
		</nav>
	</div>
</footer>

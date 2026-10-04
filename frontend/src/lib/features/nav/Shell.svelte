<!--
TYPE: Functional
ROLE: Retícula única de la app (zonas AI/AC/AD, CI/CC/CD, BI/BC/BD)
RESPONSIBILITY: Envolver todas las rutas con marca, buscador, cuenta, barras y pie
MAIN OPERATION: Shell decide qué zonas mostrar según ruta, sesión y rol
-->
<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { navigating } from '$app/state';
	import {
		Bell,
		Bookmark,
		CircleUserRound,
		Map as IconMap,
		MessagesSquare,
		Newspaper,
		Plus,
		Search,
		ShieldCheck
	} from '@lucide/svelte';
	import { DESTINOS, destinoActivo, destinosVisibles, type Destino } from './destinos';
	import { FranjaSinConexion } from '$lib/features/errores';
	import { session } from '$lib/stores/session.svelte';
	import { avisos } from '$lib/stores/notifications.svelte';
	import {
		flattenSuggestions,
		requestSuggestions,
		applySuggestionUrl,
		type SuggestionsQ
	} from '$lib/features/buscador';

	let { children, titulo = 'Posta' } = $props<{ children: unknown; titulo?: string }>();

	const ICONOS: Record<Destino['clave'], typeof IconMap> = {
		mapa: IconMap,
		feed: Newspaper,
		guardados: Bookmark,
		mensajes: MessagesSquare,
		perfil: CircleUserRound,
		admin: ShieldCheck
	};

	let ruta = $derived(page.url.pathname);
	let activo = $derived(destinoActivo(ruta));
	let isMap = $derived(ruta === '/mapa' || ruta.startsWith('/mapa/'));
	let isMessages = $derived(ruta === '/mensajes' || ruta.startsWith('/mensajes'));
	let isCanvas = $derived(isMap || isMessages);
	let isAuth = $derived(
		ruta === '/login' ||
			ruta === '/register' ||
			ruta.startsWith('/verify') ||
			ruta.startsWith('/account-recovery')
	);
	let routeKey = $derived(isMap ? 'mapa' : isMessages ? 'mensajes' : 'otra');
	$effect(() => {
		if (typeof document !== 'undefined') document.body.dataset.ruta = routeKey;
	});
	let destinos = $derived(
		destinosVisibles({ autenticado: session.getAutenticado(), rol: session.getRol() })
	);
	let sinLeer = $derived(session.getAutenticado() ? avisos.getSinLeer() : 0);

	// Buscador global (AC): en /mapa ES el buscador del mapa (?q= en vivo);
	// desde cualquier otra ruta, Enter lleva a /mapa?q=….
	let busqueda = $state('');
	$effect(() => {
		if (isMap) busqueda = page.url.searchParams.get('q') ?? '';
	});
	let timer: ReturnType<typeof setTimeout> | null = null;
	const alEscribir = () => {
		if (!isMap) return;
		if (timer) clearTimeout(timer);
		timer = setTimeout(() => {
			const q = new URLSearchParams(page.url.searchParams.toString());
			if (busqueda.trim()) q.set('q', busqueda.trim());
			else q.delete('q');
			const qs = q.toString();
			void goto(`/mapa${qs ? `?${qs}` : ''}`, { replaceState: true, keepFocus: true, noScroll: true });
		}, 400);
	}
	const alEnter = (e: KeyboardEvent) => {
		if (e.key !== 'Enter') return;
		const q = busqueda.trim();
		if (isMap) return;
		void goto(q ? `/mapa?q=${encodeURIComponent(q)}` : '/mapa');
		(e.target as HTMLInputElement).blur();
	}

	// DIS-25: panel de sugerencias bajo el campo del header (GET /mapa/sugerencias?q=).
	let sug: SuggestionsQ = $state({ atributos: [], cuentas: [], posts: [] });
	let sugAbierto = $state(false);
	let sugActivo = $state(0);
	let sugTimer: ReturnType<typeof setTimeout> | null = null;
	let sugCtl: AbortController | null = null;
	let sugItems = $derived(flattenSuggestions(sug));
	const pedirSug = (v: string) => {
		if (sugTimer) clearTimeout(sugTimer);
		sugCtl?.abort();
		const texto = v.trim();
		if (!texto) {
			sug = { atributos: [], cuentas: [], posts: [] };
			sugAbierto = false;
			return;
		}
		sugTimer = setTimeout(() => {
			sugCtl = new AbortController();
			void requestSuggestions(texto, sugCtl.signal).then((r) => {
				sug = r;
				sugActivo = 0;
				sugAbierto = flattenSuggestions(r).length > 0;
			});
		}, 250);
	}
	const alTeclaSug = (e: KeyboardEvent) => {
		if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
			e.preventDefault();
			if (!sugAbierto) {
				if (sugItems.length > 0) sugAbierto = true;
				return;
			}
			const n = sugItems.length;
			if (!n) return;
			sugActivo =
				e.key === 'ArrowDown' ? (sugActivo + 1) % n : (sugActivo - 1 + n) % n;
		} else if (e.key === 'Enter') {
			if (sugAbierto && sugItems.length > 0) {
				e.preventDefault();
				const dest = applySuggestionUrl(sugItems[sugActivo], sug, busqueda);
				sugAbierto = false;
				(e.target as HTMLInputElement).blur();
				void goto(dest);
				return;
			}
			alEnter(e);
		} else if (e.key === 'Escape') {
			sugAbierto = false;
		}
	}
	const elegirSug = (i: number) => {
		const dest = applySuggestionUrl(sugItems[i] ?? null, sug, busqueda);
		sugAbierto = false;
		void goto(dest);
	}

	let menuAbierto = $state(false);
	let botonAvatar = $state<HTMLButtonElement | null>(null);
	const cerrarMenu = (devolverFoco = false) => {
		menuAbierto = false;
		if (devolverFoco) botonAvatar?.focus();
	}
	const alTeclaVentana = (e: KeyboardEvent) => {
		if (e.key === 'Escape' && menuAbierto) cerrarMenu(true);
	}
	const alClicVentana = (e: MouseEvent) => {
		if (!menuAbierto) return;
		const el = e.target as HTMLElement | null;
		if (el?.closest('[data-menu-cuenta]')) return;
		cerrarMenu(false);
	}

	const salir = async () => {
		menuAbierto = false;
		try {
			const { http } = await import('$lib/core/http');
			await http.post('/logout', {});
		} catch {
			// Idempotente: aunque falle la red se sale igual en el cliente.
		}
		session.logout();
		void goto('/feed');
	}

	const publicar = () => {
		void goto('/feed?publicar=1');
	}

	const iniciales = (name: string): string => {
		return (name.trim().slice(0, 1) || '?').toUpperCase();
	}

	/** Pestañas móviles: Mapa · Feed · Publicar · Mensajes · Perfil. */
	const TABS: ({ clave: Destino['clave'] } | null)[] = [
		{ clave: 'mapa' },
		{ clave: 'feed' },
		null,
		{ clave: 'mensajes' },
		{ clave: 'perfil' }
	];
</script>

<svelte:window onkeydown={alTeclaVentana} onclick={alClicVentana} />

<a
	href="#contenido"
	class="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-tooltip focus:rounded focus:bg-brand focus:px-4 focus:py-2 focus:text-white"
>
	Saltar al contenido
</a>

<div class="flex min-h-dvh flex-col bg-paper text-ink-900">
	<!-- AI · AC · AD -->
	<header class="print:hidden sticky top-0 z-nav border-b border-ink-200 bg-paper-raised">
		<div class="mx-auto flex h-[calc(var(--h-header)-1px)] max-w-wide items-center gap-3 px-4">
			<a
				href={session.getAutenticado() ? '/mapa' : '/feed'}
				aria-label="Posta, inicio"
				class="flex h-14 w-14 shrink-0 items-center justify-center font-display text-display-sm font-black tracking-tight text-brand-ink uppercase"
			>
				posta<span aria-hidden="true" class="-ml-0.5 -mt-3 h-1.5 w-1.5 rounded-full bg-senal"></span>
			</a>
			<div class="hidden flex-1 justify-center sm:flex">
				<div class="relative w-full max-w-form-lg xl:max-w-reading">
					<span aria-hidden="true" class="absolute top-1/2 left-3 -translate-y-1/2 text-ink-500">
						<Search size={16} strokeWidth={1.75} />
					</span>
					<label for="buscador-global" class="sr-only">Buscá en la ciudad</label>
					<input
						id="buscador-global"
						type="search"
						bind:value={busqueda}
						oninput={() => {
							alEscribir();
							pedirSug(busqueda);
						}}
						onkeydown={alTeclaSug}
						onfocus={() => {
							if (sugItems.length > 0) sugAbierto = true;
						}}
						onblur={() => {
							setTimeout(() => (sugAbierto = false), 120);
						}}
						placeholder="Buscá en la ciudad: bici, peluquería, @maria"
						autocomplete="off"
						role="combobox"
						aria-expanded={sugAbierto && sugItems.length > 0}
						aria-controls="sugerencias-header"
						class="min-h-[44px] w-full rounded-md border border-ink-300 bg-paper pr-3 pl-12 text-body placeholder:text-ink-500 focus:border-brand focus:ring-2 focus:ring-brand"
					/>
					{#if sugAbierto && sugItems.length > 0}
						<div
							id="sugerencias-header"
							role="listbox"
							aria-label="Sugerencias"
							class="absolute inset-x-0 top-full z-menu mt-1 max-h-72 overflow-y-auto rounded-lg border border-ink-300 bg-paper-raised p-1 shadow-md"
						>
							{#if sug.atributos.length > 0}
								<p class="px-2 pt-1 text-caption font-bold text-ink-700" aria-hidden="true">
									Atributos
								</p>
							{/if}
							{#each sug.atributos as a, i (`a-${i}`)}
								{@const idx = i}
								<button
									type="button"
									role="option"
									aria-selected={sugItems[sugActivo]?.grupo === 'atributo' &&
										sugItems[sugActivo]?.indice === i}
									class="flex w-full cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-left text-body {sugItems[sugActivo]?.grupo === 'atributo' && sugItems[sugActivo]?.indice === i ? 'bg-brand-soft' : ''}"
									onmouseenter={() => (sugActivo = idx)}
									onclick={() => elegirSug(idx)}
								>
									<span class="truncate">{a.clave ? `${a.clave}: ` : ''}{a.valor}</span>
								</button>
							{/each}
							{#if sug.cuentas.length > 0}
								<p class="px-2 pt-1 text-caption font-bold text-ink-700" aria-hidden="true">
									Cuentas y grupos
								</p>
							{/if}
							{#each sug.cuentas as c, i (`c-${i}`)}
								{@const idx = sug.atributos.length + i}
								<button
									type="button"
									role="option"
									aria-selected={sugItems[sugActivo]?.grupo === 'cuenta' &&
										sugItems[sugActivo]?.indice === i}
									class="flex w-full cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-left text-body {sugItems[sugActivo]?.grupo === 'cuenta' && sugItems[sugActivo]?.indice === i ? 'bg-brand-soft' : ''}"
									onmouseenter={() => (sugActivo = idx)}
									onclick={() => elegirSug(idx)}
								>
									<span class="truncate">{c.nombre ?? c.username} @{c.username}</span>
								</button>
							{/each}
							{#if sug.posts.length > 0}
								<p class="px-2 pt-1 text-caption font-bold text-ink-700" aria-hidden="true">Postas</p>
							{/if}
							{#each sug.posts as p, i (`p-${i}`)}
								{@const idx = sug.atributos.length + sug.cuentas.length + i}
								<button
									type="button"
									role="option"
									aria-selected={sugItems[sugActivo]?.grupo === 'posta' &&
										sugItems[sugActivo]?.indice === i}
									class="flex w-full cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-left text-body {sugItems[sugActivo]?.grupo === 'posta' && sugItems[sugActivo]?.indice === i ? 'bg-brand-soft' : ''}"
									onmouseenter={() => (sugActivo = idx)}
									onclick={() => elegirSug(idx)}
								>
									<span class="truncate">{p.titulo}</span>
								</button>
							{/each}
						</div>
					{/if}
				</div>
			</div>
			<div class="ml-auto flex shrink-0 items-center gap-2 sm:ml-0">
				{#if session.getAutenticado()}
					<button
						type="button"
						onclick={publicar}
						class="hidden min-h-[44px] items-center gap-2 rounded-md bg-senal px-4 font-semibold text-on-senal sm:inline-flex"
					>
						<Plus size={16} strokeWidth={1.75} aria-hidden="true" /> Publicar
					</button>
					<a
						href="/notificaciones"
						aria-label={sinLeer > 0 ? `Avisos, ${sinLeer} sin leer` : 'Avisos'}
						class="relative flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-ink-700 hover:bg-ink-100"
					>
						<Bell size={20} strokeWidth={1.75} aria-hidden="true" />
						{#if sinLeer > 0}
							{#key sinLeer}
							<span
								aria-hidden="true"
								class="dis07-rodillo absolute -top-0.5 -right-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-danger px-1 text-micro font-bold text-white"
							>
								{sinLeer > 9 ? '9+' : sinLeer}
							</span>
							{/key}
						{/if}
					</a>
					<div class="relative" data-menu-cuenta>
						<button
							type="button"
							bind:this={botonAvatar}
							onclick={() => { if (menuAbierto) cerrarMenu(true); else menuAbierto = true; }}
							aria-haspopup="menu"
							aria-expanded={menuAbierto}
							aria-label="Menú de cuenta"
							class="flex h-9 w-9 items-center justify-center rounded-full bg-brand-soft font-semibold text-brand"
						>
							{iniciales(session.getUsername())}
						</button>
						{#if menuAbierto}
							<nav
								aria-label="Cuenta"
								class="absolute right-0 z-menu mt-2 w-[220px] rounded-md bg-paper-raised py-1 shadow-md"
							>
								<a href="/cuenta" onclick={() => cerrarMenu(false)} class="block px-4 py-2 hover:bg-ink-100">Mi perfil</a>
								<a href="/guardados" onclick={() => cerrarMenu(false)} class="block px-4 py-2 hover:bg-ink-100">Guardados</a>
								<a href="/ajustes" onclick={() => cerrarMenu(false)} class="block px-4 py-2 hover:bg-ink-100">Ajustes</a>
								{#if session.getRol() === 'admin'}
									<a href="/admin" onclick={() => cerrarMenu(false)} class="block px-4 py-2 hover:bg-ink-100">Panel admin</a>
								{/if}
								<hr class="my-1 border-ink-200" />
								<button
									type="button"
									onclick={salir}
									class="block w-full px-4 py-2 text-left text-danger hover:bg-ink-100"
								>
									Cerrar sesión
								</button>
							</nav>
						{/if}
					</div>
				{:else}
					<a href="/login" class="font-semibold text-brand">Ingresar</a>
					<a
						href="/register"
						class="inline-flex min-h-[44px] items-center rounded-md bg-senal px-4 font-semibold text-on-senal"
					>
						Crear cuenta
					</a>
				{/if}
			</div>
		</div>
		<!-- AC móvil: buscador del mapa en /mapa (mide --h-mobile-search);
		     título en el resto, salvo lienzos (/mensajes) donde el header
		     mide solo --h-header para que --h-view sea exacta. -->
		{#if isMap}
			<div class="flex h-[var(--h-mobile-search)] items-center px-4 sm:hidden">
				<label for="buscador-mapa" class="sr-only">Buscá en la ciudad</label>
				<input
					id="buscador-mapa"
					type="search"
					bind:value={busqueda}
					oninput={alEscribir}
					onkeydown={alEnter}
					placeholder="Buscá en la ciudad"
					autocomplete="off"
					class="min-h-[44px] w-full rounded-md border border-ink-300 bg-paper px-3 text-body focus:border-brand"
				/>
			</div>
		{:else if !isCanvas}
			<div class="px-4 py-2 sm:hidden">
				<p class="truncate text-center font-display text-lg font-bold">{titulo}</p>
			</div>
		{/if}
		{#if navigating.to}
			<div class="dis07-barra w-full" role="progressbar" aria-label="Cargando página"></div>
		{/if}
	</header>
	<FranjaSinConexion />

	<div class="mx-auto flex w-full max-w-wide flex-1">
		<!-- CI -->
		<nav
			aria-label="Principal"
			class="print:hidden sticky top-[var(--h-header)] hidden h-[var(--h-view)] w-[72px] shrink-0 flex-col items-stretch border-r border-ink-200 bg-paper-raised sm:flex"
		>
			<ul class="flex flex-col">
				{#each destinos as d (d.clave)}
					{@const Icon = ICONOS[d.clave]}
					<li>
						<a
							href={d.ruta}
							aria-current={activo === d.clave ? 'page' : undefined}
							class="relative flex h-16 flex-col items-center justify-center gap-1 text-micro {activo === d.clave
								? 'bg-brand-soft font-semibold text-brand'
								: 'text-ink-700 hover:bg-ink-100'}"
						>
							{#if activo === d.clave}
								<span aria-hidden="true" class="absolute top-0 left-0 h-full w-[3px] bg-brand"></span>
							{/if}
							<Icon size={24} strokeWidth={1.75} aria-hidden="true" />
							{d.etiqueta}
						</a>
					</li>
				{/each}
			</ul>
			<!-- BI -->
			<div class="mt-auto px-2 pt-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] text-center">
				<a href="/normas" class="block text-micro text-ink-600 hover:text-brand">Ayuda</a>
				<p class="mt-1 text-micro text-ink-600">v0.0.1</p>
			</div>
		</nav>

		<!-- CC · en lienzo (/mapa, /mensajes) sin padding inferior ni scroll de documento;
		     en auth el marco propio ya centra (sin pb del Shell) -->
		<main id="contenido" tabindex="-1" class="min-w-0 flex-1 px-4" class:vista-lienzo={isCanvas} class:min-h-0={isCanvas} class:pb-16={!isCanvas && !isAuth} class:sm:pb-8={!isCanvas && !isAuth} class:px-0={isCanvas} class:sm:px-4={isCanvas} class:p-0={isAuth} class:sm:p-0={isAuth}>
			{@render children()}
		</main>
	</div>

	<!-- BC móvil: barra inferior Mapa · Feed · Publicar · Mensajes · Perfil -->
	<nav
		aria-label="Principal móvil"
		class="print:hidden fixed inset-x-0 bottom-0 z-nav border-t border-ink-200 bg-paper-raised sm:hidden"
		style="padding-bottom: env(safe-area-inset-bottom);"
	>
		<ul class="grid h-14 grid-cols-5 items-stretch">
			{#each TABS as celda, i (i)}
				{#if celda === null}
					<li class="relative flex items-start justify-center">
						<button
							type="button"
							onclick={publicar}
							aria-label="Publicar"
							class="absolute -top-3 flex h-14 w-14 items-center justify-center rounded-full bg-senal text-on-senal shadow-md"
						>
							<Plus size={24} strokeWidth={1.75} aria-hidden="true" />
						</button>
					</li>
				{:else}
					{@const d = destinos.find((x) => x.clave === celda.clave) ?? DESTINOS.find((x) => x.clave === celda.clave)!}
					{@const Icon = ICONOS[d.clave]}
					{@const visible = destinos.some((x) => x.clave === d.clave)}
					<li class="flex items-stretch">
						{#if visible}
							<a
								href={d.ruta}
								aria-current={activo === d.clave ? 'page' : undefined}
								aria-label={d.etiqueta}
								class="flex flex-1 flex-col items-center justify-center gap-0.5 text-micro {activo === d.clave
									? 'font-semibold text-brand'
									: 'text-ink-700'}"
							>
								<Icon size={20} strokeWidth={1.75} aria-hidden="true" />
								{d.etiqueta}
							</a>
						{:else}
							<!-- Sin sesión, las pestañas protegidas llevan a entrar. -->
							<a
								href="/login"
								aria-label={d.etiqueta + ' (requiere cuenta)'}
								class="flex flex-1 flex-col items-center justify-center gap-0.5 text-micro text-ink-700"
							>
								<Icon size={20} strokeWidth={1.75} aria-hidden="true" />
								{d.etiqueta}
							</a>
						{/if}
					</li>
				{/if}
			{/each}
		</ul>
	</nav>
</div>

<style>
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		white-space: nowrap;
		border: 0;
	}
</style>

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
		MessagesSquare,
		Moon,
		Newspaper,
		Plus,
		Settings,
		ShieldCheck,
		Sun,
		Users
	} from '@lucide/svelte';
import { initTheme, toggleTheme, isDark } from '$lib/stores.svelte';
	import { DESTINOS, destinoActivo, destinosVisibles, type Destino } from './destinos';
	import { loginUrl } from '$lib/features/postas';
	import Avatar from '$lib/diseno/primitives/Avatar.svelte';
	import SearchField from '$lib/diseno/primitives/SearchField.svelte';
	import SearchLive from '$lib/features/navegacion/SearchLive.svelte';
	import Logo from '$lib/diseno/primitives/Logo.svelte';
	import { FranjaSinConexion } from '$lib/features/errores';
	import { session } from '$lib/stores.svelte';
	import { avisos } from '$lib/stores.svelte';

	let { children, titulo = 'Posta' } = $props<{ children: unknown; titulo?: string }>();

	const ICONOS: Record<Destino['key'], typeof Newspaper> = {
		inicio: Newspaper,
		guardados: Bookmark,
		mensajes: MessagesSquare,
		grupos: Users,
		ajustes: Settings,
		admin: ShieldCheck
	};

	let ruta = $derived(page.url.pathname);
	// Lectura reactiva del estado de sesión: llamarla desde la plantilla no
	// despierta el render cuando el store termina de validar la cookie, y el
	// header se quedaba con el esqueleto para siempre.
	let listo = $derived(session.isReady());
	let dentro = $derived(session.isAuthenticated());
	let activo = $derived(destinoActivo(ruta));
	let esInicio = $derived(ruta === '/inicio');
	let isMessages = $derived(ruta === '/mensajes' || ruta.startsWith('/mensajes'));
	let isCanvas = $derived(isMessages);
	// Una pantalla que ya tiene su propio buscador (ajustes, mensajes, admin) no
	// repite el global: dos campos en la misma pantalla obligan a elegir cuál es
	// el que filtra. La regla es la ruta, no el ancho, así móvil y escritorio
	// dicen lo mismo.
	let buscaPropia = $derived(
		ruta.startsWith('/ajustes') || ruta.startsWith('/mensajes') || ruta.startsWith('/admin')
	);
	let isAuth = $derived(
		ruta === '/ingresar' ||
			ruta === '/crear-cuenta' ||
			ruta.startsWith('/verificar') ||
			ruta.startsWith('/recuperar') ||
		ruta.startsWith('/autorizar')
	);
	let routeKey = $derived(esInicio ? 'inicio' : isMessages ? 'mensajes' : 'otra');
	$effect(() => {
		initTheme();
		if (typeof document !== 'undefined') document.body.dataset.ruta = routeKey;
	});
	let destinos = $derived(
		destinosVisibles({ autenticado: session.isAuthenticated(), rol: session.getRole() })
	);
	/** Una sola interfaz: mismos destinos en escritorio y móvil; lo protegido
	 * sin sesión se muestra deshabilitado en vez de ocultarse o redirigir.
	 * Admin sigue filtrado por rol (no se anuncia a visitas). */
	let barra = $derived(
		DESTINOS.filter((d) => d.key !== 'admin' || session.getRole() === 'admin').map((d) => ({
			...d,
			habilitado: destinos.some((x) => x.key === d.key)
		}))
	);
	let sinLeer = $derived(session.isAuthenticated() ? avisos.getSinLeer() : 0);

	// Buscador global (AC): en /inicio filtra en vivo (?q=);
	// desde cualquier otra ruta, Enter lleva al feed filtrado.
	let busqueda = $state('');
	$effect(() => {
		if (esInicio) busqueda = page.url.searchParams.get('q') ?? '';
	});
	let timer: ReturnType<typeof setTimeout> | null = null;
	const alEscribir = () => {
		if (!esInicio) return;
		if (timer) clearTimeout(timer);
		timer = setTimeout(() => {
			const q = new URLSearchParams(page.url.searchParams.toString());
			if (busqueda.trim()) q.set('q', busqueda.trim());
			else q.delete('q');
			const qs = q.toString();
			void goto(`/inicio${qs ? `?${qs}` : ''}`, { replaceState: true, keepFocus: true, noScroll: true });
		}, 400);
	}
	const alEnter = (e: KeyboardEvent) => {
		if (e.key !== 'Enter') return;
		const q = busqueda.trim();
		if (esInicio) return;
		void goto(q ? `/inicio?q=${encodeURIComponent(q)}` : '/inicio');
		(e.target as HTMLInputElement).blur();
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
	// Cierra al presionar (antes de que un re-render entre mousedown y
	// mouseup pueda desmontar el blanco y anular el click); el onclick
	// queda como respaldo.
	const alPointerVentana = (e: PointerEvent) => {
		if (!menuAbierto) return;
		const el = e.target as HTMLElement | null;
		if (el?.closest('[data-menu-cuenta]')) return;
		cerrarMenu(false);
	}

	const salir = async () => {
		menuAbierto = false;
		try {
			const { authApi } = await import('$lib/features/cuenta');
			await authApi.logout();
		} catch {
			// Idempotente: aunque falle la red se sale igual en el cliente.
		}
		session.logout();
		void goto('/inicio');
	}

	const switchAccount = async () => {
		menuAbierto = false;
		try {
			const { authApi } = await import('$lib/features/cuenta');
			await authApi.logout();
		} catch {
			// Idempotente: aunque falle la red se sale igual en el cliente.
		}
		session.logout();
		void goto('/ingresar');
	}

	const publicar = () => {
		void goto('/inicio?publicar=1');
	}


	/** Pestañas móviles: mismos destinos que el escritorio + publicar al centro. */
	const TABS: ({ key: Destino['key'] } | null)[] = [
		{ key: 'inicio' },
		{ key: 'guardados' },
		null,
		{ key: 'mensajes' },
		{ key: 'grupos' }
	];
	const destinoBarra = (key: Destino['key']): Destino & { habilitado: boolean } =>
		barra.find((x) => x.key === key) ?? {
			...DESTINOS.find((x) => x.key === key)!,
			habilitado: false
		};
</script>

<svelte:window onkeydown={alTeclaVentana} onclick={alClicVentana} onpointerdown={alPointerVentana} />

<a
	href="#contenido"
	class="round-md sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-tooltip focus:bg-brand focus:px-4 focus:py-2 focus:text-white"
>
	Saltar al contenido
</a>

<div class="flex min-h-dvh flex-col text-ink-900">
	{#if !isAuth}
	<!-- AI · AC · AD -->
	<header class="print:hidden sticky top-0 z-nav border-b border-ink-200 bg-paper-raised">
		<div class="relative flex h-[calc(var(--h-header)-1px)] w-full items-center gap-3 pr-4 pl-4">
			<a
				href="/inicio"
				aria-label="Posta, inicio"
				class="flex h-14 w-11 shrink-0 items-center justify-center text-ink-900"
			>
				<Logo variant="full" height={40} />
			</a>
			{#if !buscaPropia}
			<div class="hidden flex-1 justify-center sm:flex lg:absolute lg:top-1/2 lg:left-1/2 lg:w-full lg:max-w-form-lg lg:-translate-x-1/2 lg:-translate-y-1/2">
				<div class="relative w-full max-w-form-lg xl:max-w-reading">
					<label for="buscador-global" class="sr-only">Buscar en Posta</label>
				<SearchLive
					id="buscador-global"
					bind:value={busqueda}
					oninput={alEscribir}
					onkeydown={alEnter}
					dropdown={true}
					placeholder="Buscar: publicaciones, personas, grupos…"
				/>
				</div>
			</div>
			{/if}
			<div class="ml-auto flex shrink-0 items-center gap-2 sm:ml-0 lg:ml-auto">
				<button
					type="button"
					onclick={toggleTheme}
					aria-label={isDark() ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
					class="flex min-h-[44px] min-w-[44px] items-center justify-center text-ink-700 hover:bg-ink-100"
				>
					{#if isDark()}<Sun size={20} strokeWidth={1.75} aria-hidden="true" />{:else}<Moon size={20} strokeWidth={1.75} aria-hidden="true" />{/if}
				</button>
				{#if dentro}
					<button
						type="button"
						onclick={publicar}
						class="round-md hidden min-h-[44px] items-center gap-2 bg-senal px-4 font-semibold text-on-senal sm:inline-flex"
					>
						<Plus size={16} strokeWidth={1.75} aria-hidden="true" /> Publicar
					</button>
					<a
						href="/notificaciones"
						aria-label={sinLeer > 0 ? `Avisos, ${sinLeer} sin leer` : 'Avisos'}
						class="relative flex min-h-[44px] min-w-[44px] items-center justify-center text-ink-700 hover:bg-ink-100"
					>
						<span class="relative inline-flex"><Bell size={20} strokeWidth={1.75} aria-hidden="true" />
						{#if sinLeer > 0}
							{#key sinLeer}
							<span
								aria-hidden="true"
								class="dis07-rodillo absolute -top-1 -right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-danger px-1 text-micro font-bold text-white"
							>
								{sinLeer > 9 ? '9+' : sinLeer}
							</span>
							{/key}
						{/if}
						</span>
					</a>
					<div class="relative" data-menu-cuenta>
						<button
							type="button"
							bind:this={botonAvatar}
							onclick={() => { if (menuAbierto) cerrarMenu(true); else menuAbierto = true; }}
							aria-expanded={menuAbierto}
							aria-label="Menú de cuenta"
							class="flex h-11 w-11 items-center justify-center"
						>
							<span class="pointer-events-none flex"><Avatar username={session.getUsername()} tamano={36} /></span>
						</button>
						{#if menuAbierto}
							<nav
								aria-label="Cuenta"
								class="absolute right-0 z-menu mt-2 w-[220px] bg-paper-raised py-1 shadow-md"
							>
								<a href={`/persona/${session.getUsername()}`} onclick={() => cerrarMenu(false)} class="block px-4 py-2 hover:bg-ink-100">Perfil</a>
								<a href="/ajustes/datos" onclick={() => cerrarMenu(false)} class="block px-4 py-2 hover:bg-ink-100">Mi cuenta</a>
								<a href="/normas.pdf" onclick={() => cerrarMenu(false)} class="block px-4 py-2 hover:bg-ink-100">Normas</a>
								<button type="button" onclick={switchAccount} class="block w-full px-4 py-2 text-left hover:bg-ink-100">Cambiar cuenta</button>
								{#if session.getRole() === 'admin'}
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
				{:else if !listo}
					<!-- Mientras se valida la cookie no se muestra "Ingresar": evita el
					     parpadeo de visitante en cada recarga de una sesión abierta. -->
					<span class="h-11 w-[132px] animate-pulse rounded-full bg-ink-100" aria-hidden="true"></span>
				{:else}
					<a href="/ingresar" class="font-semibold text-brand">Ingresar</a>
					<a
						href="/crear-cuenta"
						class="round-md inline-flex min-h-[44px] items-center bg-senal px-4 font-semibold text-on-senal"
					>
						Crear cuenta
					</a>
				{/if}
			</div>
		</div>
		<!-- AC móvil: buscador del feed en /inicio (mide --h-mobile-search);
		 título en el resto, salvo lienzos (/mensajes) donde el header
		 mide solo --h-header para que --h-view sea exacta. -->
		{#if esInicio}
			<div class="flex h-[var(--h-mobile-search)] items-center px-4 sm:hidden">
				<label for="buscador-feed" class="sr-only">Buscá publicaciones</label>
				<SearchField
					id="buscador-feed"
					bind:value={busqueda}
					oninput={alEscribir}
					onkeydown={alEnter}
					placeholder="Buscá publicaciones"
					autocomplete="off"
				/>
			</div>
		{:else if !isCanvas && !buscaPropia}
			<div class="flex flex-col gap-1 px-4 py-2 sm:hidden">
				<p class="truncate text-center font-display text-lg font-bold">{titulo}</p>
				<label for="buscador-movil" class="sr-only">Buscar en Posta</label>
				<SearchLive
					id="buscador-movil"
					bind:value={busqueda}
					oninput={alEscribir}
					onkeydown={alEnter}
					dropdown={true}
					placeholder="Buscar: publicaciones, personas, grupos…"
				/>
			</div>
		{/if}
		{#if navigating.to}
			<div class="dis07-barra w-full" role="progressbar" aria-label="Cargando página"></div>
		{/if}
	</header>
	{/if}
	<FranjaSinConexion />

	<!-- Fila bajo el header: barra lateral a x=0 + contenido en el resto (DIS-32, sin max-width común) -->
	<div class="flex w-full flex-1">
		{#if !isAuth}
		<!-- CI -->
		<nav
			aria-label="Principal"
			class="print:hidden sticky top-[var(--h-header)] hidden h-[var(--h-view)] w-[72px] shrink-0 flex-col items-stretch border-r border-ink-200 bg-paper-raised sm:flex"
		>
			<ul class="flex flex-col">
				{#each barra as d (d.key)}
					{@const Icon = ICONOS[d.key]}
					<li>
						{#if d.habilitado}
						<a
							href={d.ruta}
							aria-current={activo === d.key ? 'page' : undefined}
							class="round-md flex h-16 flex-col items-center justify-center gap-1 text-micro {activo === d.key
								? 'bg-brand-soft font-semibold text-brand'
								: 'text-ink-700 hover:bg-ink-100'}"
						>
							<Icon size={24} strokeWidth={1.75} aria-hidden="true" />
							{d.label}
						</a>
						{:else}
						<a
							href={loginUrl(d.ruta)}
							aria-label={`${d.label} (requiere cuenta)`}
							title="Iniciá sesión para usar esta sección"
							class="flex h-16 w-full flex-col items-center justify-center gap-1 text-micro text-ink-500 hover:bg-ink-100"
						>
							<Icon size={24} strokeWidth={1.75} aria-hidden="true" />
							{d.label}
						</a>
						{/if}
					</li>
				{/each}
			</ul>
		</nav>
		{/if}

		<!-- CC · en lienzo (/mensajes) sin padding inferior ni scroll de documento;
		 en auth el marco propio ya centra (sin pb del Shell) -->
		<main id="contenido" tabindex="-1" class="min-w-0 flex-1" class:contenido={!isCanvas && !isAuth} class:px-4={!isCanvas && !isAuth} class:vista-lienzo={isCanvas} class:min-h-0={isCanvas} class:pb-16={!isCanvas && !isAuth} class:sm:pb-8={!isCanvas && !isAuth} class:px-0={isCanvas} class:sm:px-0={isCanvas} class:p-0={isAuth} class:sm:p-0={isAuth}>
			{@render children()}
		</main>
	</div>

	{#if !isAuth}
	<!-- BC móvil: barra inferior Feed · Guardados · Publicar · Mensajes · Grupos -->
	<nav
		aria-label="Principal móvil"
		class="print:hidden fixed inset-x-0 bottom-0 z-nav border-t border-ink-200 bg-paper-raised sm:hidden"
		style="padding-bottom: env(safe-area-inset-bottom);"
	>
		<ul class="grid h-16 grid-cols-5 items-stretch">
			{#each TABS as celda, i (i)}
				{#if celda === null}
					<li class="relative flex items-start justify-center">
						<button
							type="button"
							onclick={publicar}
							disabled={!session.isAuthenticated()}
							aria-label={session.isAuthenticated() ? 'Publicar' : 'Publicar (requiere cuenta)'}
							title={session.isAuthenticated() ? undefined : 'Iniciá sesión para publicar'}
							class="absolute -top-3 flex h-14 w-14 items-center justify-center rounded-full shadow-md {session.isAuthenticated() ? 'bg-senal text-on-senal' : 'cursor-not-allowed bg-ink-200 text-ink-500'}"
						>
							<Plus size={24} strokeWidth={1.75} aria-hidden="true" />
						</button>
					</li>
				{:else}
					{@const d = destinoBarra(celda.key)}
					{@const Icon = ICONOS[d.key]}
					<li class="flex items-stretch">
						{#if d.habilitado}
							<a
								href={d.ruta}
								aria-current={activo === d.key ? 'page' : undefined}
								aria-label={d.label}
								class="mx-1 my-1.5 flex flex-1 flex-col items-center justify-center gap-0.5 round-lg text-micro {activo === d.key
									? 'bg-brand-soft font-semibold text-brand'
									: 'text-ink-700'}"
							>
								<Icon size={20} strokeWidth={1.75} aria-hidden="true" />
								{d.label}
							</a>
						{:else}
							<a
								href={loginUrl(d.ruta)}
								aria-label={d.label + ' (requiere cuenta)'}
								title="Iniciá sesión para usar esta sección"
								class="mx-1 my-1.5 flex flex-1 flex-col items-center justify-center gap-0.5 round-lg text-micro text-ink-500"
							>
								<Icon size={20} strokeWidth={1.75} aria-hidden="true" />
								{d.label}
							</a>
						{/if}
					</li>
				{/if}
			{/each}
		</ul>
	</nav>
	{/if}
</div>

<style>
	/* La barra inferior es fija: el contenido deja aire para que nada quede tapado
	   (incluido el botón de publicar, que sobresale 16px). */
	.contenido {
		padding-bottom: calc(4.75rem + env(safe-area-inset-bottom));
	}
	@media (min-width: 640px) {
		.contenido {
			padding-bottom: 2rem;
		}
	}
	/* En papel ese aire no existe y además desborda la caja de página: con 32 px
	   de más, cada figura del anexo abría una hoja en blanco detrás. */
	@media print {
		.contenido {
			padding-bottom: 0;
		}
	}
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

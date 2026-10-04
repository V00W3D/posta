<script lang="ts">
	import { caida } from '$lib/voz/messages';
	/**
	 * @component PerfilPage
	 * @description Perfil por zonas (UI-12): AI Volver / AD Editar perfil
	 *              (solo propio), CI cabecera (avatar96+nombre+@+bio+contadores),
	 *              CC pestañas Postas/Sobre mí, CD Su lugar en el mapa + alta,
	 *              BC paginación. Celular centrado + tabs sticky.
	 */
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { worldApi, type Attribute, type Parcela, type PerfilPublico } from '$lib/features/world/api';
	import { classifyError } from '$lib/features/errores/clasificar';
	import type { Post } from '$lib/domain/post';
	import FeedCard from '$lib/features/world/FeedCard.svelte';
	import EmpresaBadge from '$lib/features/world/BusinessBadge.svelte';
	import EmpresaTienda from '$lib/features/world/BusinessStore.svelte';
	import ListaAtributos from '$lib/features/world/ListaAtributos.svelte';
	import VerificadoBadge from '$lib/features/world/VerifiedBadge.svelte';
	import BotonSeguir from '$lib/features/world/FollowButton.svelte';
	import RedModal from '$lib/features/world/RedModal.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import EstadoVista from '$lib/design-system/primitives/ViewState.svelte';
	import ResourceUnavailable from '$lib/features/errores/ResourceUnavailable.svelte';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import ReportarModal from '$lib/features/posts/ReportModal.svelte';
	import BloquearModal from '$lib/features/ventanas/BloquearModal.svelte';
	import { session } from '$lib/stores/session.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import { safeUrl } from '$lib/utils/format';
	import { labelPestana, formatearAlta, recortarBio, type PestanaPerfil } from './perfilUi';

	const LOTE = 20;

	let username = $derived(page.params.username ?? '');
	let perfil = $state<PerfilPublico | null>(null);
	let loading = $state(true);
	let noExiste = $state(false);
	let falloRed = $state(false);
	let posts: Post[] = $state([]);
	let loadingPosts = $state(true);
	let hayMas = $state(true);
	let loadingMore = $state(false);
	let pestana: PestanaPerfil = $state('postas');
	let bioAbierta = $state(false);
	let menuAbierto = $state(false);
	let modalReporte = $state(false);
	let modalBloqueo = $state(false);
	let reportarRef = $state<{ abrir: () => void } | null>(null);
	let parcela: Parcela | null = $state(null);
	let ocultos: Attribute[] = $state([]);
	let redAbierta: 'seguidores' | 'seguidos' | null = $state(null);

	let esPropio = $derived(
		perfil !== null && session.getAutenticado() && session.getUsername().toLowerCase() === perfil.username.toLowerCase()
	);
	let foto = $derived(safeUrl(perfil?.foto_url ?? null));
	let inicial = $derived((perfil?.username ?? username).trim().charAt(0).toUpperCase() || '?');
	let verificado = $derived(Boolean(perfil?.email_verificado || perfil?.telefono_verificado));
	let bio = $derived(recortarBio(perfil?.bio ?? null));
	let bioVisible = $derived(bioAbierta || !bio.recortada ? (perfil?.bio?.trim() ?? null) : bio.visible);
	let esEmpresa = $derived(perfil?.tipo_cuenta === 'empresa');
	let altaTexto = $derived(formatearAlta(perfil?.alta));

	// Propósito: un solo perfilPublicoDe decide 404 (no existe/borrada/bloqueo)
	// vs reintento (red). Si es propio, trae además los atributos ocultos.
	const cargarPerfil = async () => {
		loading = true;
		noExiste = false;
		falloRed = false;
		try {
			perfil = await worldApi.perfilDe(username);
			if (session.getAutenticado() && session.getUsername().toLowerCase() === perfil.username.toLowerCase()) {
				ocultos = (await worldApi.misAtributos().catch(() => [])).filter((a) => !a.visible);
			} else ocultos = [];
			void cargarCaja();
		} catch (e) {
			perfil = null;
			const status = e instanceof Error && 'status' in e ? (e as { status: number }).status : 0;
			// Propósito: 404/401/403/410 comparten la pantalla única UI-32 (sin oráculo).
			if (classifyError(status) === 'no-disponible') noExiste = true;
			else falloRed = true;
		} finally {
			loading = false;
		}
	}

	// Propósito: las postas del autor salen de buscarPostas (?autor=) paginado.
	const loadPosts = async () => {
		loadingPosts = true;
		try {
			posts = await worldApi.feed(LOTE, 0, { autor: username });
			hayMas = posts.length === LOTE;
		} catch {
			posts = [];
			hayMas = false;
		} finally {
			loadingPosts = false;
		}
	}

	// Propósito: trae la página siguiente sin duplicar; BC muestra el fin.
	const cargarMas = async () => {
		if (loadingMore || !hayMas) return;
		loadingMore = true;
		try {
			const lote = await worldApi.feed(LOTE, posts.length, { autor: username });
			posts = [...posts, ...lote];
			hayMas = lote.length === LOTE;
		} finally {
			loadingMore = false;
		}
	}

	// Propósito: "Su caja" ubica la parcela del usuario entre las plots.
	const cargarCaja = async () => {
		try {
			const plots = await worldApi.plots();
			parcela = plots.find((p) => p.username.toLowerCase() === username.toLowerCase()) ?? null;
		} catch {
			parcela = null;
		}
	}

	const irAMensaje = () => {
		if (!session.getAutenticado()) {
			void goto(`/login?redirect=${encodeURIComponent(`/user/${perfil?.username ?? username}`)}`);
			return;
		}
		void goto(`/mensajes?para=${perfil?.username ?? ''}`);
	}
	// Propósito: compartir copia el enlace; si falla, avisa sin romper nada.
	const compartir = async () => {
		menuAbierto = false;
		const url = `${window.location.origin}/user/${perfil?.username ?? username}`;
		try {
			await navigator.clipboard.writeText(url);
			toast.show('success', 'Enlace copiado');
		} catch {
			toast.show('error', caida('copiar el enlace'));
		}
	}

	// Propósito: silenciar directo desde el [icono: Ellipsis]; bloquear pasa por la
	// ventana UI-39 (BloquearModal) para decidir con información.
	const actionar = async (action: 'silenciar' | 'bloquear') => {
		menuAbierto = false;
		if (action === 'bloquear') {
			if (!session.getAutenticado()) {
				void goto('/login');
				return;
			}
			modalBloqueo = true;
			return;
		}
		if (!session.getAutenticado()) {
			void goto('/login');
			return;
		}
		try {
			await worldApi.silenciarA(username);
			toast.show('success', `Silenciaste a @${username}`);
		} catch {
			toast.show('error', caida('completar la acción. Reintentá.'));
		}
	}

	onMount(() => {
		void cargarPerfil().then(() => {
			if (perfil && !perfil.privado) void loadPosts();
			else loadingPosts = false;
		});
	});
</script>

<svelte:head><title>{username} — Posta</title></svelte:head>

{#if loading}
	<!-- Esqueleto de cabecera + 2 tarjetas (UI-10). -->
	<main class="mx-auto w-full max-w-5xl animate-pulse px-3 py-4" aria-label="Cargando perfil">
		<div class="flex items-center justify-between">
			<div class="h-5 w-20 rounded bg-ink-200"></div>
			<div class="h-8 w-8 rounded-full bg-ink-200"></div>
		</div>
		<div class="mt-4 flex items-center gap-4">
			<div class="h-24 w-24 shrink-0 rounded-full bg-ink-200"></div>
			<div class="flex-1 space-y-2">
				<div class="h-6 w-2/3 rounded bg-ink-200"></div>
				<div class="h-4 w-1/3 rounded bg-ink-200"></div>
				<div class="h-4 w-full rounded bg-ink-200"></div>
			</div>
		</div>
		<div class="mx-auto mt-6 max-w-[560px] space-y-3">
			<div class="h-40 rounded-md bg-ink-200"></div>
			<div class="h-40 rounded-md bg-ink-200"></div>
		</div>
	</main>
{:else}
	{#if noExiste}
		<ResourceUnavailable />
	{:else}
	<EstadoVista
		cargando={false}
		error={falloRed ? caida('cargar el perfil. Revisá tu conexión y probá de nuevo.') : null}
		vacio={!perfil}
		titleVacio="Acá no hay ninguna casa"
		textVacio="Nadie publica con ese nombre en la ciudad. Revisá cómo está escrito o recorré el mapa para conocer a la gente."
		etiquetaActionVacio="Recorrer el mapa"
		onactionVacio={() => goto('/mapa')}
		onreintentar={() => cargarPerfil()}
	>
		{#if perfil}
			<main class="mx-auto w-full max-w-5xl px-3 py-4">
				<!-- AI / AD: Volver + menú [icono: Ellipsis] -->
				<div class="flex items-center justify-between">
					<button
						type="button"
						class="min-h-[44px] cursor-pointer text-caption font-bold underline hover:text-brand"
						onclick={() => goto('/mapa')}
					>
						<Icon name="ArrowLeft" /> Volver
					</button>
						<div class="flex items-center gap-2">
						{#if esPropio}
							<Button variant="brand" onclick={() => goto('/ajustes')}>Editar perfil</Button>
						{/if}
						<div class="relative">
						<button
							type="button"
							class="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full text-xl font-black hover:bg-ink-100"
							aria-label="Opciones del perfil"
							aria-expanded={menuAbierto}
							onclick={() => (menuAbierto = !menuAbierto)}
						>
							<Icon name="Ellipsis" />
						</button>
						{#if menuAbierto}
							<div
								class="absolute right-0 z-mapa-overlay mt-1 w-52 rounded-md border border-ink-300 bg-paper-raised p-1 shadow-lg"
								role="menu"
							>
								{#if esPropio}
									<a
										href="/ajustes"
										role="menuitem"
										class="block min-h-[44px] rounded px-3 py-2 text-body font-bold hover:bg-ink-100"
									>
										Editar perfil
									</a>
								{:else}
									<button type="button" role="menuitem" class="block min-h-[44px] w-full cursor-pointer rounded px-3 py-2 text-left text-body hover:bg-ink-100" onclick={() => actionar('silenciar')}>Silenciar</button>
									<button type="button" role="menuitem" class="block min-h-[44px] w-full cursor-pointer rounded px-3 py-2 text-left text-body hover:bg-ink-100" onclick={() => actionar('bloquear')}>Bloquear</button>
									<button type="button" role="menuitem" class="block min-h-[44px] w-full cursor-pointer rounded px-3 py-2 text-left text-body hover:bg-ink-100" onclick={() => { menuAbierto = false; reportarRef?.abrir(); }}>Reportar</button>
								{/if}
								<button type="button" role="menuitem" class="block min-h-[44px] w-full cursor-pointer rounded px-3 py-2 text-left text-body hover:bg-ink-100" onclick={compartir}>Compartir perfil</button>
							</div>
						{/if}
						</div>
						</div>
				</div>

				{#if perfil.privado && !esPropio}
					<!-- Cuenta privada: cabecera + candado + solicitar. -->
					<section class="mt-4 rounded-md border border-ink-300 bg-paper-raised p-5 text-center" aria-label="Cuenta privada">
						<h1 class="font-display text-2xl font-black text-ink-900">@{perfil.username}</h1>
						<p class="mt-4 text-6xl" aria-hidden="true"><Icon name="Lock" tamano={24} /></p>
						<p class="mt-2 text-body text-ink-700">Esta cuenta es privada. Seguila para ver sus postas.</p>
						<div class="mt-4 flex justify-center">
							<BotonSeguir username={perfil.username} />
						</div>
					</section>
				{:else}
					<div class="mt-4 gap-6 lg:grid lg:grid-cols-[1fr_320px]">
						<div class="min-w-0">
							<!-- CI: cabecera del perfil -->
							<section class="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left" aria-label="Cabecera del perfil">
								{#if foto}
									<img
										src={foto}
										alt="Foto de {perfil.username}"
										class="h-24 w-24 shrink-0 rounded-full border-2 border-brand object-cover"
									/>
								{:else}
									<span
										class="flex h-24 w-24 shrink-0 items-center justify-center rounded-full border-2 border-brand bg-brand font-display text-4xl font-black text-white"
										aria-hidden="true"
									>
										{inicial}
									</span>
								{/if}
								<div class="min-w-0 flex-1">
									<h1 class="flex flex-wrap items-center justify-center gap-1.5 font-display text-2xl font-black text-ink-900 sm:justify-start">
										{perfil.username}
										<EmpresaBadge tipo={perfil.tipo_cuenta} />
										<VerificadoBadge mostrar={verificado} />
									</h1>
									<p class="text-body text-ink-600">@{perfil.username}</p>
									{#if bioVisible}
										<p class="mt-1 max-w-[60ch] text-body break-words whitespace-pre-line text-ink-800">{bioVisible}</p>
										{#if bio.recortada}
											<button
												type="button"
												class="cursor-pointer text-caption font-bold underline hover:text-brand"
												onclick={() => (bioAbierta = !bioAbierta)}
											>
												{bioAbierta ? 'Ver menos' : 'Ver más'}
											</button>
										{/if}
									{/if}
									<div class="mt-2 flex items-center justify-center gap-1 text-body sm:justify-start" role="group" aria-label="Contadores">
										<button type="button" class="cursor-pointer rounded px-1 font-bold hover:text-brand" onclick={() => { pestana = 'postas'; document.getElementById('postas')?.scrollIntoView(); }}>
											{posts.length} postas
										</button>
										<span aria-hidden="true">·</span>
										<button type="button" class="cursor-pointer rounded px-1 hover:text-brand" onclick={() => (redAbierta = 'seguidores')}>
											<strong>{perfil.n_seguidores ?? 0}</strong> seguidores
										</button>
										<span aria-hidden="true">·</span>
										<button type="button" class="cursor-pointer rounded px-1 hover:text-brand" onclick={() => (redAbierta = 'seguidos')}>
											<strong>{perfil.n_seguidos ?? 0}</strong> seguidos
										</button>
									</div>
								</div>
							</section>

							{#if redAbierta && perfil}
								<RedModal
									open={redAbierta !== null}
									username={perfil.username}
									inicial={redAbierta}
									onclose={() => (redAbierta = null)}
								/>
							{/if}

							<!-- CC: pestañas pegajosas + contenido -->
							<div class="sticky top-0 z-mapa-overlay -mx-3 mt-4 border-y border-ink-200 bg-paper px-3" role="tablist" aria-label="Secciones del perfil">
								<div class="mx-auto flex max-w-[560px] gap-1">
									{#each ['postas', 'sobre-mi'] as t}
										<button
											type="button"
											role="tab"
											aria-selected={pestana === t}
											class="min-h-[44px] flex-1 cursor-pointer border-b-2 px-3 text-body font-bold {pestana === t ? 'border-brand text-brand' : 'border-transparent text-ink-600 hover:text-ink-900'}"
											onclick={() => (pestana = t as PestanaPerfil)}
										>
											{labelPestana(t as PestanaPerfil)}
										</button>
									{/each}
								</div>
							</div>

							{#if pestana === 'postas'}
								<div id="postas" class="mx-auto mt-4 max-w-[560px]">
									<EstadoVista
										cargando={loadingPosts}
										error={null}
										vacio={posts.length === 0}
										titleVacio="Todavía no publicó nada."
										textVacio={esPropio ? 'Todavía no publicaste nada.' : `${perfil.username} todavía no publicó nada.`}
									>
										<div class="flex flex-col gap-3">
											{#each posts as p (p.id)}
												<FeedCard post={p} />
											{/each}
										</div>
									</EstadoVista>
									{#if !loadingPosts && posts.length === 0 && esPropio}
										<div class="mt-3 text-center">
											<Button variant="brand" onclick={() => goto('/feed')}>Publicá tu primer papelito</Button>
										</div>
									{/if}
									<!-- BC: paginación -->
									{#if !loadingPosts && posts.length > 0}
										<div class="mt-4 text-center">
											{#if hayMas}
												<Button variant="ghost" disabled={loadingMore} onclick={cargarMas}>
													{loadingMore ? 'Cargando…' : 'Ver más postas'}
												</Button>
											{:else}
												<p class="text-caption text-ink-600">Ya viste todas sus postas</p>
											{/if}
										</div>
									{/if}
								</div>
							{:else}
								<div class="mx-auto mt-4 max-w-[560px]">
									{#if esEmpresa}
										<EmpresaTienda atributos={perfil.atributos} />
									{/if}
									{#if perfil.atributos.length > 0}
										<div class="mt-3"><ListaAtributos atributos={perfil.atributos} /></div>
									{:else if !esEmpresa}
										<p class="mt-3 text-center text-body text-ink-600">@{perfil.username} no contó nada todavía.</p>
									{/if}
									{#if esPropio && ocultos.length > 0}
										<h2 class="mt-4 font-display text-lg font-bold text-ink-900">Solo vos los ves <Icon name="Lock" /></h2>
										<dl class="mt-2 rounded-md border border-dashed border-ink-300 bg-paper p-4" aria-label="Datos ocultos">
											{#each ocultos as a (a.clave)}
												<div class="flex gap-2 border-b border-ink-200 py-2 last:border-0">
													<dt class="w-32 shrink-0 font-bold break-words text-body text-ink-900"><Icon name="Lock" /> {a.clave}</dt>
													<dd class="min-w-0 flex-1 break-words text-body text-ink-700">{a.valor}</dd>
												</div>
											{/each}
										</dl>
									{/if}
								</div>
							{/if}
						</div>

						<!-- CD: columna de 320px -->
						<aside class="mt-6 flex flex-col gap-3 lg:mt-0" aria-label="Acciones y lugar en el mapa">
							{#if esPropio}
								<Button variant="brand" onclick={() => goto('/ajustes')}>Editar perfil</Button>
							{:else}
								<div class="grid grid-cols-2 gap-2">
									<BotonSeguir username={perfil.username} />
									<Button variant="ghost" onclick={irAMensaje}>Mensaje</Button>
								</div>
							{/if}
							<section class="rounded-md border border-ink-300 bg-paper-raised p-4" aria-label="Su lugar en el mapa">
								<h2 class="font-display text-lg font-bold text-ink-900">Su lugar en el mapa</h2>
								{#if parcela}
									<svg viewBox="0 0 320 200" class="mt-2 h-[200px] w-full rounded-md border border-ink-200 bg-paper" role="img" aria-label="Recorte del mapa con la caja de {perfil.username}">
										{#each Array.from({ length: 40 }) as _, i}
											{@const cx = 20 + (i % 8) * 36}
											{@const cy = 18 + Math.floor(i / 8) * 36}
											{@const es = parcela != null && (parcela.plot.x % 8) === i % 8 && (parcela.plot.y % 5) === Math.floor(i / 8)}
											<rect x={cx} y={cy} width={28} height={28} rx={3} fill={es ? 'var(--color-brand)' : 'var(--color-ink-200)'} />
										{/each}
									</svg>
									<button
										type="button"
										class="mt-2 min-h-[44px] cursor-pointer text-caption font-bold underline hover:text-brand"
										onclick={() => goto(`/mapa?q=${encodeURIComponent(username)}`)}
									>
										Ver en el mapa
									</button>
								{:else}
									<p class="mt-2 text-body text-ink-600">Todavía no tiene lugar asignado.</p>
								{/if}
								{#if altaTexto}
									<p class="mt-2 text-caption text-ink-600">Se unió en {altaTexto}</p>
								{/if}
							</section>
						</aside>
					</div>
				{/if}

				<ReportarModal
					bind:this={reportarRef}
					bind:open={modalReporte}
					objectType="perfil"
					objectId={perfil.user_id}
					titulo="Reportar perfil"
				/>
				<BloquearModal
					bind:open={modalBloqueo}
					username={perfil.username}
					fotoUrl={foto}
					onbloquear={() => worldApi.bloquearA(perfil!.username).then(() => {})}
					onsilenciar={() => worldApi.silenciarA(perfil!.username).then(() => {})}
				/>
			</main>
		{/if}
	</EstadoVista>
	{/if}
{/if}

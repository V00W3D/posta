<script lang="ts">
	import { caida } from '$lib/voz/messages';
	/**
	 * @component GrupoPage
	 * @description Grupo por zonas (UI-15): AI Volver / AD unirse+[icono: Ellipsis], CI
	 *              cabecera (foto96+nombre+@slug+contadores) + tabs
	 *              Postas/Miembros/Acerca de, CC postas (grupo como autor +
	 *              "publicó @x") + Publicar-como-grupo + miembros, CD caja
	 *              (minimapa+Ver ciudad) + tipo + destacados. 404 honesto si
	 *              no existe o fue dado de baja. La gestión solo existe en el
	 *              DOM con permiso (puedeGestionar).
	 */
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { worldApi } from '$lib/features/world/api';
	import { classifyError } from '$lib/features/errores/clasificar';
	import type { Post } from '$lib/domain/post';
	import { session } from '$lib/stores/session.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Menu from '$lib/design-system/primitives/Menu.svelte';
	import EstadoVista from '$lib/design-system/primitives/ViewState.svelte';
	import ResourceUnavailable from '$lib/features/errores/ResourceUnavailable.svelte';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import FeedCard from '$lib/features/world/FeedCard.svelte';
	import PostForm from '$lib/features/posts/PostForm.svelte';
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import UploadPhoto from '$lib/features/media/UploadPhoto.svelte';
	import ReportarModal from '$lib/features/posts/ReportModal.svelte';
	import { safeUrl } from '$lib/utils/format';
	import {
		labelActionPrincipal,
		labelRol,
		puedeGestionar,
		puedePublicar
	} from '../../grupos/grupoUi';
	import { mensajeFundadorUnico, puedeHacer } from '../../grupos/adminGrupo';

	const LOTE = 20;
	type Pestana = 'postas' | 'miembros' | 'acerca';

	let slug = $derived(page.params.slug ?? '');
	let group = $state<Awaited<ReturnType<typeof worldApi.groupOf>> | null>(null);
	let loading = $state(true);
	let noExiste = $state(false);
	let falloRed = $state(false);
	let membresia = $state<{ rol: string; estado: string } | null>(null);
	let miembros = $state<Array<{ username: string; rol: string; estado: string }>>([]);
	let miembrosDenegado = $state(false);
	let posts: Post[] = $state([]);
	let loadingPosts = $state(true);
	let hayMas = $state(true);
	let loadingMore = $state(false);
	let pestana: Pestana = $state('postas');
	let publicando = $state(false);
	let gestionando = $state(false);
	let invitarName = $state('');
	let transferirName = $state('');
	let actionando = $state(false);
	let fotoGrupo = $state('');
	let modalReporte = $state(false);
	let reportarRef = $state<{ abrir: () => void } | null>(null);
	let menuMiembro = $state(false);
	let adminTab = $state<'datos' | 'miembros' | 'solicitudes' | 'invitaciones'>('datos');
	let editName = $state('');
	let editBio = $state('');
	let bajaName = $state('');

	let foto = $derived(safeUrl(group?.foto_url ?? null));
	let inicial = $derived((group?.nombre ?? slug).trim().charAt(0).toUpperCase() || '?');
	let esPrivado = $derived(
		(group as { visibilidad?: string } | null)?.visibilidad === 'privado' ||
			(group as { visibilidad?: string } | null)?.visibilidad === 'private'
	);
	let soyMiembro = $derived(membresia?.estado === 'activo');
	let gestiono = $derived(puedeGestionar(membresia, session.getRol() === 'admin'));
	let puedoPublicar = $derived(puedePublicar(membresia) || session.getRol() === 'admin');
	let destacados = $derived(miembros.filter((m) => m.estado === 'activo').slice(0, 5));
	let actionPrincipal = $derived(labelActionPrincipal(membresia));

	// Propósito: 404 honesto (no existe/dado de baja) vs reintento (red);
	// con sesión trae además el vínculo propio.
	const cargar = async () => {
		loading = true;
		noExiste = false;
		falloRed = false;
		try {
			group = await worldApi.groupOf(slug);
			fotoGrupo = group.foto_url ?? '';
			if (session.getAutenticado()) await cargarMembresia();
			void loadPosts();
		} catch (e) {
			group = null;
			const status = e instanceof Error && 'status' in e ? (e as { status: number }).status : 0;
			// Propósito: 404/401/403/410 comparten la pantalla única UI-32 (sin oráculo).
			if (classifyError(status) === 'no-disponible') noExiste = true;
			else falloRed = true;
		} finally {
			loading = false;
		}
	}

	// Propósito: traer el vínculo propio y, si gestiona, la lista de miembros.
	const cargarMembresia = async () => {
		try {
			const r = await worldApi.membresiaDe(slug);
			membresia = r.membresia;
		} catch {
			membresia = null;
		}
		if (gestiono) await cargarMiembros();
	}

	// Propósito: la lista de miembros es solo de gestores; un 403 ajeno no es error.
	const cargarMiembros = async () => {
		miembrosDenegado = false;
		try {
			miembros = await worldApi.miembrosDe(slug);
		} catch (e) {
			miembros = [];
			if (e instanceof Error && 'status' in e && (e as { status: number }).status === 403)
				miembrosDenegado = true;
		}
	}

	// Propósito: las postas del grupo salen de buscarPostas (?grupo=) paginado.
	const loadPosts = async () => {
		loadingPosts = true;
		try {
			posts = await worldApi.feed(LOTE, 0, { grupo: slug });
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
			const lote = await worldApi.feed(LOTE, posts.length, { grupo: slug });
			posts = [...posts, ...lote];
			hayMas = lote.length === LOTE;
		} finally {
			loadingMore = false;
		}
	}

	const correr = async (fn: () => Promise<unknown>, ok: string, mal: string) => {
		actionando = true;
		try {
			await fn();
			toast.show('success', ok);
			await cargarMembresia();
		} catch {
			toast.show('error', mal);
		} finally {
			actionando = false;
		}
	}

	// Propósito: acción principal según vínculo (unirse / aceptar / salir).
	const actionPrincipalClick = () => {
		if (!session.getAutenticado()) {
			void goto(`/login?redirect=/grupo/${slug}`);
			return;
		}
		if (!membresia)
			return correr(() => worldApi.solicitarGrupo(slug), 'Solicitud enviada', caida('enviar la solicitud'));
		if (membresia.estado === 'invitado')
			return correr(() => worldApi.aceptarInvitacion(slug), 'Ya sos parte del grupo', caida('aceptar'));
		if (membresia.estado === 'activo')
			return correr(() => worldApi.salirGrupo(slug), 'Saliste del grupo', caida('salir'));
	}

	// Propósito: salir con el error explicativo del único fundador (409).
	const salirConChequeo = async () => {
		actionando = true;
		try {
			await worldApi.salirGrupo(slug);
			toast.show('success', 'Saliste del grupo');
			await cargarMembresia();
		} catch (e) {
			if (e instanceof Error && 'status' in e && (e as { status: number }).status === 409)
				toast.show('error', mensajeFundadorUnico());
			else toast.show('error', caida('salir'));
		} finally {
			actionando = false;
		}
	}

	// Propósito: abrir la gestión precargando el formulario de datos.
	const abrirGestion = () => {
		gestionando = !gestionando;
		if (gestionando && group) {
			editName = group.nombre ?? '';
			editBio = (group as { bio?: string }).bio ?? '';
		}
	}
	const compartir = async () => {
		const url = `${window.location.origin}/grupo/${slug}`;
		try {
			await navigator.clipboard.writeText(url);
			toast.show('success', 'Enlace copiado');
		} catch {
			toast.show('error', caida('copiar el enlace'));
		}
	}

	onMount(() => void cargar());
</script>

<svelte:head><title>Grupo {slug} — Posta</title></svelte:head>

{#if loading}
	<!-- Esqueleto de cabecera + 2 papelitos (UI-15). -->
	<main class="mx-auto w-full max-w-5xl animate-pulse px-3 py-4" aria-label="Cargando grupo">
		<div class="flex items-center justify-between">
			<div class="h-5 w-20 rounded bg-ink-200"></div>
			<div class="flex gap-2">
				<div class="h-9 w-24 rounded bg-ink-200"></div>
				<div class="h-9 w-9 rounded-full bg-ink-200"></div>
			</div>
		</div>
		<div class="mt-4 flex items-center gap-4">
			<div class="h-24 w-24 shrink-0 rounded-full bg-ink-200"></div>
			<div class="flex-1 space-y-2">
				<div class="h-6 w-2/3 rounded bg-ink-200"></div>
				<div class="h-4 w-1/3 rounded bg-ink-200"></div>
			</div>
		</div>
		<div class="mx-auto mt-6 max-w-reading space-y-3">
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
		error={falloRed ? caida('cargar el grupo. Revisá tu conexión y probá de nuevo.') : null}
		vacio={!group}
		titleVacio="Acá no hay ningún grupo"
		textVacio="Puede que lo hayan dado de baja o que esté mal escrito. Revisá el nombre o recorré el mapa."
		etiquetaActionVacio="Recorrer el mapa"
		onactionVacio={() => goto('/mapa')}
		onreintentar={() => cargar()}
	>
		{#if group}
			<main class="mx-auto w-full max-w-5xl px-3 py-4">
				<!-- AI / AD: Volver + acción principal + [icono: Ellipsis] -->
				<div class="flex min-h-[44px] flex-wrap items-center justify-between gap-2">
					<button
						type="button"
						class="min-h-[44px] cursor-pointer text-caption font-bold underline hover:text-brand"
						onclick={() => goto('/mapa')}
					>
						<Icon name="ArrowLeft" /> Volver
					</button>
					<div class="flex items-center gap-2">
						{#if membresia?.estado === 'activo'}
							<div class="relative">
								<Button variant="secondary" disabled={actionando} onclick={() => (menuMiembro = !menuMiembro)} aria-expanded={menuMiembro}>
									Miembro <Icon name="ChevronDown" />
								</Button>
								{#if menuMiembro}
									<div class="absolute right-0 z-mapa-overlay mt-1 w-52 rounded-md border border-ink-300 bg-paper-raised p-1 shadow-lg" role="menu">
										<button
											type="button"
											role="menuitem"
											class="block min-h-[44px] w-full cursor-pointer rounded px-3 py-2 text-left text-body font-semibold text-danger hover:bg-danger hover:text-white"
											onclick={() => {
												menuMiembro = false;
												correr(() => worldApi.salirGrupo(slug), 'Saliste del grupo', caida('salir'));
											}}
										>
											Salir del grupo
										</button>
									</div>
								{/if}
							</div>
						{:else}
							<Button
								variant="brand"
								disabled={actionando || membresia?.estado === 'solicitud'}
								onclick={actionPrincipalClick}
							>
								{esPrivado && !membresia ? 'Solicitar unirme' : actionPrincipal}
							</Button>
						{/if}
						<Menu
							etiquetaBoton="Opciones"
							ariaLabel="Opciones del grupo"
							items={[
								{ etiqueta: 'Compartir', action: compartir },
								{ etiqueta: 'Reportar', action: () => reportarRef?.abrir() },
								...(gestiono
									? [{ etiqueta: 'Administrar', action: abrirGestion }]
									: [])
							]}
						/>
					</div>
				</div>

				{#if esPrivado && !soyMiembro}
					<!-- Grupo privado sin ser miembro: cabecera + candado + solicitar. -->
					<section class="mt-4 rounded-md border border-ink-300 bg-paper-raised p-4 text-center" aria-label="Grupo privado">
						<h1 class="font-display text-2xl font-black text-ink-900">{group.nombre}</h1>
						<p class="text-body text-ink-600">@{group.slug}</p>
						<p class="mt-4 text-6xl" aria-hidden="true"><Icon name="Lock" tamano={24} /></p>
						<p class="mt-2 font-bold text-body text-ink-900">Grupo privado</p>
						<p class="mt-1 text-body text-ink-700">Solo los miembros ven sus papelitos.</p>
						<div class="mt-4 flex justify-center">
							<Button variant="brand" disabled={actionando || membresia?.estado === 'solicitud'} onclick={actionPrincipalClick}>
								{membresia?.estado === 'solicitud' ? 'Solicitud enviada' : 'Solicitar unirme'}
							</Button>
						</div>
					</section>
				{:else}
					<div class="mt-4 gap-6 lg:grid lg:grid-cols-[1fr_320px]">
						<div class="min-w-0">
							<!-- CI: cabecera del grupo -->
							<section class="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left" aria-label="Cabecera del grupo">
								{#if foto}
									<img
										src={foto}
										alt="Foto de {group.nombre}"
										class="h-24 w-24 shrink-0 rounded-full border-2 border-ink-900 object-cover"
									/>
								{:else}
									<span
										class="flex h-24 w-24 shrink-0 items-center justify-center rounded-full border-2 border-ink-900 bg-ink-900 font-display text-4xl font-black text-white"
										aria-hidden="true"
									>
										{inicial}
									</span>
								{/if}
								<div class="min-w-0 flex-1">
									<h1 class="flex flex-wrap items-center justify-center gap-1.5 font-display text-display-lg font-black text-ink-900 sm:justify-start">
										{group.nombre}
										<span class="rounded-full bg-ink-900 px-1.5 py-0.5 text-caption font-bold text-white" title="Grupo">Grupo</span>
									</h1>
									<p class="text-body text-ink-600">@{group.slug}</p>
									{#if group.bio?.trim()}
										<p class="mt-1 max-w-[60ch] text-body break-words whitespace-pre-line text-ink-800">{group.bio.trim()}</p>
									{/if}
									<p class="mt-2 flex items-center justify-center gap-1 text-body sm:justify-start" role="group" aria-label="Contadores">
										{#if miembros.length > 0}
											<strong>{miembros.filter((m) => m.estado === 'activo').length}</strong> miembros
											<span aria-hidden="true">·</span>
										{/if}
										<strong>{posts.length}</strong> posts
									</p>
								</div>
							</section>

							<!-- CC: pestañas pegajosas -->
							<div class="sticky top-0 z-mapa-overlay -mx-3 mt-4 border-y border-ink-200 bg-paper px-3" role="tablist" aria-label="Secciones del grupo">
								<div class="mx-auto flex max-w-reading gap-1">
									{#each [{ id: 'postas', etiqueta: 'Postas' }, { id: 'miembros', etiqueta: 'Miembros' }, { id: 'acerca', etiqueta: 'Acerca de' }] as t}
										<button
											type="button"
											role="tab"
											aria-selected={pestana === t.id}
											class="min-h-[44px] flex-1 cursor-pointer border-b-2 px-3 text-body font-bold {pestana === t.id ? 'border-brand text-brand' : 'border-transparent text-ink-600 hover:text-ink-900'}"
											onclick={() => (pestana = t.id as Pestana)}
										>
											{t.etiqueta}
										</button>
									{/each}
								</div>
							</div>

							{#if pestana === 'postas'}
								<div class="mx-auto mt-4 max-w-reading">
									{#if puedoPublicar}
										<div class="mb-3">
											<Button variant="brand" onclick={() => (publicando = !publicando)}>
												{publicando ? 'Cerrar' : 'Publicar como grupo'}
											</Button>
										</div>
									{/if}
									<EstadoVista
										cargando={loadingPosts}
										error={null}
										vacio={posts.length === 0}
										titleVacio="Sin papelitos todavía"
										textVacio="Este grupo todavía no publicó nada."
									>
										<div class="flex flex-col gap-3">
											{#each posts as p (p.id)}
												<figure>
													<FeedCard post={p} />
													{#if p.author_username}
														<figcaption class="mt-1 px-2 text-caption text-ink-600">
															publicó @{p.author_username}
														</figcaption>
													{/if}
												</figure>
											{/each}
										</div>
									</EstadoVista>
									{#if !loadingPosts && posts.length > 0}
										<div class="mt-4 text-center">
											{#if hayMas}
												<Button variant="ghost" disabled={loadingMore} onclick={cargarMas}>
													{loadingMore ? 'Cargando…' : 'Ver más papelitos'}
												</Button>
											{:else}
												<p class="text-caption text-ink-600">Ya viste todo por hoy</p>
											{/if}
										</div>
									{/if}
								</div>
							{:else if pestana === 'miembros'}
								<div class="mx-auto mt-4 max-w-reading">
									{#if miembrosDenegado}
										<p class="text-center text-body text-ink-600">Solo los gestores ven la lista de miembros.</p>
									{:else if miembros.length === 0}
										<p class="text-center text-body text-ink-600">Todavía no hay miembros para mostrar.</p>
									{:else}
										<ul class="flex flex-col gap-2">
											{#each miembros as m (m.username)}
												<li class="flex flex-wrap items-center gap-2 rounded-md border border-ink-200 bg-paper-raised px-3 py-2 text-body">
													<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink-900 font-bold text-caption text-white" aria-hidden="true">
														{m.username.trim().charAt(0).toUpperCase()}
													</span>
													<span class="font-bold">{m.username}</span>
													<span class="rounded-full bg-ink-100 px-2 py-0.5 text-caption font-bold text-ink-700">{labelRol(m.rol)}</span>
													{#if gestiono && m.username !== session.getUsername() && m.estado === 'activo'}
														<Menu
															etiquetaBoton="Opciones"
															ariaLabel="Administrar a {m.username}"
															items={[
																...(membresia?.rol === 'owner' || session.getRol() === 'admin'
																	? [
																			{
																				etiqueta: m.rol === 'admin' ? 'Quitar admin' : 'Hacer admin',
																				action: () =>
																					correr(
																						() =>
																							worldApi
																								.rolDe(slug, m.username, m.rol === 'admin' ? 'miembro' : 'admin')
																								.then(() => cargarMiembros()),
																						'Rol cambiado',
																						caida('cambiar el rol')
																					)
																			}
																		]
																	: []),
																{
																	etiqueta: 'Quitar del grupo',
																	peligro: true,
																	action: () =>
																		correr(
																			() => worldApi.quitarDe(slug, m.username).then(() => cargarMiembros()),
																			'Miembro quitadx',
																			caida('quitar')
																		)
																}
															]}
														/>
													{/if}
													{#if gestiono && m.estado !== 'activo'}
														<Button
															variant="brand"
															disabled={actionando}
															onclick={() => correr(() => worldApi.aceptarA(slug, m.username).then(() => cargarMiembros()), 'Aceptado', caida('aceptar'))}
														>
															Aceptar
														</Button>
														<Button
															variant="ghost"
															disabled={actionando}
															onclick={() => correr(() => worldApi.rechazarA(slug, m.username).then(() => cargarMiembros()), 'Rechazado', caida('rechazar'))}
														>
															Rechazar
														</Button>
													{/if}
												</li>
											{/each}
										</ul>
									{/if}
								</div>
							{:else}
								<div class="mx-auto mt-4 max-w-reading">
									<dl class="rounded-md border border-ink-300 bg-paper-raised p-4" aria-label="Acerca del grupo">
										<div class="flex gap-2 border-b border-ink-200 py-2">
											<dt class="w-32 shrink-0 font-bold text-body text-ink-900">Tipo</dt>
											<dd class="min-w-0 flex-1 text-body text-ink-700">{group.tipo ?? 'comunidad'}</dd>
										</div>
										{#if group.bio?.trim()}
											<div class="flex gap-2 border-b border-ink-200 py-2">
												<dt class="w-32 shrink-0 font-bold text-body text-ink-900">Descripción</dt>
												<dd class="min-w-0 flex-1 break-words text-body text-ink-700">{group.bio.trim()}</dd>
											</div>
										{/if}
										{#if (group.atributos ?? []).length > 0}
											{#each group.atributos as a (a.clave)}
												<div class="flex gap-2 border-b border-ink-200 py-2 last:border-0">
													<dt class="w-32 shrink-0 font-bold break-words text-body text-ink-900">{a.clave}</dt>
													<dd class="min-w-0 flex-1 break-words text-body text-ink-700">{a.valor}</dd>
												</div>
											{/each}
										{/if}
									</dl>
								</div>
							{/if}
						</div>

						<!-- CD: caja del grupo + destacados -->
						<aside class="mt-6 flex flex-col gap-3 lg:mt-0" aria-label="Caja y datos del grupo">
							<section class="rounded-md border border-ink-300 bg-paper-raised p-4" aria-label="La caja del grupo">
								<h2 class="font-display text-lg font-bold text-ink-900">Su lugar en el mapa</h2>
								{#if group.plot}
									<svg viewBox="0 0 320 200" class="mt-2 h-[200px] w-full rounded-md border border-ink-200 bg-paper" role="img" aria-label="Recorte del mapa con la caja de {group.nombre}">
										{#each Array.from({ length: 40 }) as _, i}
											{@const cx = 20 + (i % 8) * 36}
											{@const cy = 18 + Math.floor(i / 8) * 36}
											{@const es = group.plot != null && group.plot.x % 8 === i % 8 && group.plot.y % 5 === Math.floor(i / 8)}
											<rect x={cx} y={cy} width={28} height={28} rx={3} fill={es ? 'var(--color-ink-900)' : 'var(--color-ink-200)'} />
										{/each}
									</svg>
									<button
										type="button"
										class="mt-2 min-h-[44px] cursor-pointer text-caption font-bold underline hover:text-brand"
										onclick={() => goto(`/mapa?q=${encodeURIComponent(group?.slug ?? slug)}`)}
									>
										Ver en el mapa
									</button>
								{:else}
									<p class="mt-2 text-body text-ink-600">Todavía no tiene caja asignada.</p>
								{/if}
							</section>
							{#if (group.atributos ?? []).some((a) => a.clave.toLowerCase() === 'reglas' && a.valor.trim())}
								<section class="rounded-md border border-ink-300 bg-paper-raised p-4" aria-label="Reglas del grupo">
									<h2 class="font-display text-lg font-bold text-ink-900">Reglas</h2>
									<p class="mt-1 text-body break-words whitespace-pre-line text-ink-700">
										{(group.atributos ?? []).find((a) => a.clave.toLowerCase() === 'reglas')?.valor.trim()}
									</p>
								</section>
							{/if}
							{#if destacados.length > 0}
								<section class="rounded-md border border-ink-300 bg-paper-raised p-4" aria-label="Miembros destacados">
									<h2 class="font-display text-lg font-bold text-ink-900">Miembros</h2>
									<div class="mt-2 flex -space-x-2" aria-hidden="true">
										{#each destacados as d (d.username)}
											<span class="flex h-9 w-9 items-center justify-center rounded-full border-2 border-paper-raised bg-brand font-bold text-caption text-white" title={d.username}>
												{d.username.trim().charAt(0).toUpperCase()}
											</span>
										{/each}
									</div>
									<button
										type="button"
										class="mt-2 min-h-[44px] cursor-pointer text-caption font-bold underline hover:text-brand"
										onclick={() => (pestana = 'miembros')}
									>
										Ver miembros
									</button>
								</section>
							{/if}
						</aside>
					</div>
				{/if}

				<!-- Gestión UI-25: solo existe en el DOM con permiso. -->
				{#if gestiono && gestionando}
					{@const rolPropio = membresia?.rol ?? ''}
					{@const solicitudes = miembros.filter((m) => m.estado === 'solicitud')}
					{@const invitaciones = miembros.filter((m) => m.estado === 'invitado')}
					{@const activos = miembros.filter((m) => m.estado === 'activo')}
					<section class="mx-auto mt-6 max-w-reading rounded-md border border-ink-300 bg-paper p-4" aria-label="Administrar grupo">
						<div class="flex min-h-[44px] flex-wrap items-center justify-between gap-2">
							<button
								type="button"
								class="min-h-[44px] cursor-pointer text-caption font-bold underline hover:text-brand"
								onclick={() => goto(`/grupo/${slug}`)}
							>
								<Icon name="ArrowLeft" /> Grupo
							</button>
							{#if puedeHacer(rolPropio, 'editar')}
								<Button
									variant="brand"
									disabled={actionando || !editName.trim()}
									onclick={() =>
										correr(
											() =>
												worldApi
													.editarGrupo(slug, { nombre: editName.trim(), bio: editBio.trim() })
													.then(() => cargar()),
											'Cambios guardados',
											caida('guardar los cambios')
										)}
								>
									Guardar cambios
								</Button>
							{/if}
						</div>
						<div class="mt-2 flex gap-1 border-b border-ink-200" role="tablist" aria-label="Administrar">
							{#each [{ id: 'datos', etiqueta: 'Datos' }, { id: 'miembros', etiqueta: 'Miembros' }, { id: 'solicitudes', etiqueta: 'Solicitudes' }, { id: 'invitaciones', etiqueta: 'Invitaciones' }] as t}
								<button
									type="button"
									role="tab"
									aria-selected={adminTab === t.id}
									class="min-h-[44px] flex-1 cursor-pointer border-b-2 px-2 text-body font-bold {adminTab === t.id ? 'border-brand text-brand' : 'border-transparent text-ink-600 hover:text-ink-900'}"
									onclick={() => (adminTab = t.id as typeof adminTab)}
								>
									{t.etiqueta}
								</button>
							{/each}
						</div>
						{#if adminTab === 'datos'}
							<div class="mt-3 flex flex-col gap-2">
								<label class="text-body font-bold" for="admin-nombre">Name</label>
								<input id="admin-nombre" class="rounded-md border border-ink-300 bg-paper-raised px-2 py-1 text-body" bind:value={editName} />
								<label class="text-body font-bold" for="admin-bio">Descripción</label>
								<textarea id="admin-bio" class="rounded-md border border-ink-300 bg-paper-raised px-2 py-1 text-body" rows={3} bind:value={editBio}></textarea>
								<UploadPhoto value={fotoGrupo} onchange={(u) => (fotoGrupo = u)} />
								<div>
									<Button variant="secondary" disabled={actionando} onclick={() => correr(() => worldApi.fotoGrupo(slug, fotoGrupo).then(() => cargar()), 'Foto del grupo guardada', caida('guardar la foto'))}>Guardar foto</Button>
								</div>
								{#if puedeHacer(rolPropio, 'transferir')}
									<form
										class="mt-2 flex gap-2"
										onsubmit={(e) => {
											e.preventDefault();
											const n = transferirName.trim();
											if (n) correr(() => worldApi.transferirGrupo(slug, n), 'Propiedad transferida', caida('transferir'));
										}}
									>
										<label class="sr-only" for="transferir-nombre">Transferir propiedad a</label>
										<input id="transferir-nombre" class="min-w-0 flex-1 rounded-md border border-ink-300 bg-paper-raised px-2 py-1 text-body" placeholder="transferir propiedad a…" bind:value={transferirName} />
										<Button variant="secondary" disabled={actionando || !transferirName.trim()}>Transferir</Button>
									</form>
									<form
										class="mt-2 flex gap-2"
										onsubmit={(e) => {
											e.preventDefault();
											if (bajaName.trim() !== slug) {
												toast.show('error', 'Escribí el @slug para confirmar la baja');
												return;
											}
											correr(
												() => worldApi.bajaGrupo(slug).then(() => goto('/mapa')),
												'Grupo dado de baja',
												caida('dar de baja')
											);
										}}
									>
										<label class="sr-only" for="baja-nombre">Confirmar baja con el @slug</label>
										<input id="baja-nombre" class="min-w-0 flex-1 rounded-md border border-ink-300 bg-paper-raised px-2 py-1 text-body" placeholder="escribí el @slug para dar de baja" bind:value={bajaName} />
										<Button variant="secondary" disabled={actionando || bajaName.trim() !== slug}>Dar de baja</Button>
									</form>
								{/if}
								<div class="mt-2">
									<Button variant="ghost" disabled={actionando} onclick={salirConChequeo}>Salir del grupo</Button>
								</div>
							</div>
						{:else if adminTab === 'miembros'}
							<ul class="mt-3 flex flex-col gap-2">
								{#each activos as m (m.username)}
									<li class="flex flex-wrap items-center gap-2 rounded-md border border-ink-200 bg-paper-raised px-3 py-2 text-body">
										<span class="font-bold">{m.username}</span>
										<span class="rounded-full bg-ink-100 px-2 py-0.5 text-caption font-bold text-ink-700">{labelRol(m.rol)}</span>
										{#if puedeHacer(rolPropio, 'cambiarRol') && m.username !== session.getUsername()}
											<select
												class="rounded-md border border-ink-300 bg-paper px-1 py-1 text-body"
												aria-label="Rol de {m.username}"
												disabled={actionando}
												onchange={(e) => {
													const r = (e.target as HTMLSelectElement).value;
													correr(() => worldApi.rolDe(slug, m.username, r).then(() => cargarMiembros()), 'Rol cambiado', caida('cambiar el rol'));
												}}
											>
												<option value="miembro" selected={m.rol === 'miembro'}>Miembro</option>
												<option value="admin" selected={m.rol === 'admin'}>Admin</option>
											</select>
										{/if}
										{#if m.username !== session.getUsername()}
											<Menu
												etiquetaBoton="Opciones"
												ariaLabel="Administrar a {m.username}"
												items={puedeHacer(rolPropio, 'expulsar')
													? [{ etiqueta: 'Quitar del grupo', peligro: true, action: () => correr(() => worldApi.quitarDe(slug, m.username).then(() => cargarMiembros()), 'Miembro quitadx', caida('quitar')) }]
													: []}
											/>
										{/if}
									</li>
								{/each}
							</ul>
							{#if activos.length === 0}<p class="mt-3 text-center text-body text-ink-600">Todavía no hay miembros para mostrar.</p>{/if}
						{:else if adminTab === 'solicitudes'}
							<ul class="mt-3 flex flex-col gap-2">
								{#each solicitudes as m (m.username)}
									<li class="flex flex-wrap items-center gap-2 rounded-md border border-ink-200 bg-paper-raised px-3 py-2 text-body">
										<span class="font-bold">{m.username}</span>
										{#if puedeHacer(rolPropio, 'aceptarSolicitud')}
											<Button variant="brand" disabled={actionando} onclick={() => correr(() => worldApi.aceptarA(slug, m.username).then(() => cargarMiembros()), 'Aceptado', caida('aceptar'))}>Aceptar</Button>
											<Button variant="ghost" disabled={actionando} onclick={() => correr(() => worldApi.rechazarA(slug, m.username).then(() => cargarMiembros()), 'Rechazado', caida('rechazar'))}>Rechazar</Button>
										{/if}
									</li>
								{/each}
							</ul>
							{#if solicitudes.length === 0}<p class="mt-3 text-center text-body text-ink-600">No hay solicitudes pendientes.</p>{/if}
						{:else}
							<form
								class="mt-3 flex gap-2"
								onsubmit={(e) => {
									e.preventDefault();
									const n = invitarName.trim();
									if (n)
										correr(
											() =>
												worldApi.invitarA(slug, n).then(() => {
													invitarName = '';
													return cargarMiembros();
												}),
											'Invitación enviada',
											caida('invitar')
										);
								}}
							>
								<label class="sr-only" for="invitar-nombre">Name de usuarix a invitar</label>
								<input id="invitar-nombre" class="min-w-0 flex-1 rounded-md border border-ink-300 bg-paper-raised px-2 py-1 text-body" placeholder="usuarix a invitar" bind:value={invitarName} />
								<Button variant="secondary" disabled={actionando || !invitarName.trim()}>Invitar</Button>
							</form>
							<ul class="mt-3 flex flex-col gap-2">
								{#each invitaciones as m (m.username)}
									<li class="flex flex-wrap items-center gap-2 rounded-md border border-ink-200 bg-paper-raised px-3 py-2 text-body">
										<span class="font-bold">{m.username}</span>
										<span class="rounded-full bg-ink-100 px-2 py-0.5 text-caption font-bold text-ink-700">Invitado</span>
									</li>
								{/each}
							</ul>
							{#if invitaciones.length === 0}<p class="mt-3 text-center text-body text-ink-600">No hay invitaciones pendientes.</p>{/if}
						{/if}
					</section>
				{/if}

				{#if group && typeof group.id === 'string'}
					<ReportarModal
						bind:this={reportarRef}
						bind:open={modalReporte}
						objectType="grupo"
						objectId={group.id}
						titulo="Reportar grupo"
					/>
				{/if}
			</main>
		{/if}
	</EstadoVista>
	{/if}
{/if}

<!-- Publicar como grupo: formulario modal con el grupo fijo. -->
{#if group && puedoPublicar}
	<Modal bind:open={publicando} title="Publicar como {group.nombre}" onclose={() => (publicando = false)}>
		<PostForm
			groupFixed={group.slug}
			onCreated={() => {
				publicando = false;
				toast.show('success', 'Papelito publicado como grupo');
				void loadPosts();
			}}
			onCancel={() => (publicando = false)}
		/>
	</Modal>
{/if}

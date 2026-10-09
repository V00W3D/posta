<script lang="ts">
	import { caida } from '$lib/voz/messages';
	import ProfileHeader from '$lib/features/world/ProfileHeader.svelte';
	/**
	 * @component GrupoPage
	 * @description Grupo por zonas (UI-15): AI Volver / AD unirse+[icono: Ellipsis], CI
	 * cabecera (foto96+nombre+@slug+contadores) + tabs
	 * Postas/Miembros/Acerca de, CC postas (grupo como autor +
	 * "publicó @x") + Publicar-como-grupo + miembros, CD caja
	 * (minimapa+Ver ciudad) + tipo + destacados. 404 honesto si
	 * no existe o fue dado de baja. La gestión solo existe en el
	 * DOM con permiso (puedeGestionar).
	 */
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { worldApi } from '$lib/features/world/api';
	import { confirmDialog } from '$lib/design-system/primitives/confirm.svelte';
	import { puedeHacer } from '../../grupos/adminGrupo';
	import { goto } from '$app/navigation';
	import { toast } from '$lib/stores/toast.svelte';
	import { createGroupDetail } from '$lib/features/world/group-detail.svelte';
	import { session } from '$lib/stores/session.svelte';
	import Avatar from '$lib/design-system/primitives/Avatar.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Tabs from '$lib/design-system/primitives/Tabs.svelte';
	import Menu from '$lib/design-system/primitives/Menu.svelte';
	import EstadoVista from '$lib/design-system/primitives/ViewState.svelte';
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

	type Pestana = 'postas' | 'miembros' | 'acerca';

	let slug = $derived(page.params.slug ?? '');
	let pestana: Pestana = $state('postas');
	let publicando = $state(false);
	let gestionando = $state(false);
	let invitarName = $state('');
	let transferirName = $state('');
	let fotoGrupo = $state('');
	let modalReporte = $state(false);
	let reportarRef = $state<{ abrir: () => void } | null>(null);
	let menuMiembro = $state(false);
	let adminTab = $state<'datos' | 'miembros' | 'solicitudes' | 'invitaciones'>('datos');
	let editName = $state('');
	let editBio = $state('');
	let bajaName = $state('');



	// Propósito: 404 honesto (no existe/dado de baja) vs reintento (red);
	// con sesión trae además el vínculo propio.
	let detail = $derived(createGroupDetail(slug));

	// Propósito: item único "Quitar del grupo" (pestaña miembros y tab admin
	// usan el mismo texto, peligro y recarga; K = 1).
	// Propósito: expulsar con confirmación modal (destructivo sin Deshacer).
	const itemRemove = (m: { username: string }) => ({
		label: 'Quitar del grupo',
		danger: true,
		action: async () => {
			const ok = await confirmDialog
				.request({
					title: 'Quitar del grupo',
					message: `¿Quitar a @${m.username} del grupo? Podrá volver a pedir unirse.`,
					okLabel: 'Quitar',
					danger: true
				})
				.catch(() => false);
			if (!ok) return;
			detail.runAction(
				() => worldApi.quitarDe(slug, m.username).then(() => detail.loadMembers()),
				'Miembro quitadx',
				caida('quitar')
			);
		}
	});

	let foto = $derived(safeUrl(detail.group()?.foto_url ?? null));
	let esPrivado = $derived(
		(detail.group() as { visibilidad?: string } | null)?.visibilidad === 'privado' ||
			(detail.group() as { visibilidad?: string } | null)?.visibilidad === 'private'
	);
	let soyMiembro = $derived(detail.membership()?.estado === 'activo');
	let gestiono = $derived(puedeGestionar(detail.membership(), session.getRole() === 'admin'));
	let puedoPublicar = $derived(puedePublicar(detail.membership()) || session.getRole() === 'admin');
	let destacados = $derived(detail.members().filter((m) => m.estado === 'activo').slice(0, 5));
	let actionPrincipal = $derived(labelActionPrincipal(detail.membership()));

	// Propósito: abrir la gestión precargando el formulario de datos.
	const abrirGestion = () => {
		gestionando = !gestionando;
		const g = detail.group();
		if (gestionando && g) {
			editName = g.nombre ?? '';
			editBio = (g as { bio?: string }).bio ?? '';
		}
	}

	// Propósito: en recarga directa el store arranca sin sesión y load()
	// salta la membresía (el dueño veía "Unirme"); se relee al estar lista.
	$effect(() => {
		if (!session.isLoading() && detail.group() && !detail.membershipTried() && session.isAuthenticated())
				void detail.loadMembership();
	});

	onMount(() => void detail.load());
</script>

<svelte:head><title>Grupo {slug} — Posta</title></svelte:head>

{#snippet decisionPair(m: { username: string })}
	<Button
		variant="brand"
		disabled={detail.acting()}
		onclick={() => detail.runAction(() => worldApi.aceptarA(slug, m.username).then(() => detail.loadMembers()), 'Aceptado', caida('aceptar'))}
	>
		Aceptar
	</Button>
	<Button
		variant="ghost"
		disabled={detail.acting()}
		onclick={() => detail.runAction(() => worldApi.rechazarA(slug, m.username).then(() => detail.loadMembers()), 'Rechazado', caida('rechazar'))}
	>
		Rechazar
	</Button>
{/snippet}


	{#if detail.notFound()}
		<EstadoVista
			cargando={false}
			error={null}
			vacio
			titleVacio="Acá no hay ningún grupo"
			textVacio="Puede que lo hayan dado de baja o que esté mal escrito. Revisá el nombre o recorré el feed."
			etiquetaActionVacio="Recorrer el feed"
			onactionVacio={() => goto('/feed')}
		>
			{#snippet children()}{/snippet}
		</EstadoVista>
	{:else}
	<EstadoVista
		cargando={detail.loading()}
		error={detail.netError() ? caida('cargar el grupo. Revisá tu conexión y probá de nuevo.') : null}
		vacio={!detail.group()}
		titleVacio="Acá no hay ningún grupo"
		textVacio="Puede que lo hayan dado de baja o que esté mal escrito. Revisá el nombre o recorré el feed."
		etiquetaActionVacio="Recorrer el feed"
		onactionVacio={() => goto('/feed')}
		onreintentar={() => detail.load()}
	>
		{#if detail.group()}
			{@const g = detail.group()!}
			<main class="mx-auto w-full max-w-5xl px-3 py-4">
				<!-- AI / AD: Volver + acción principal + [icono: Ellipsis] -->
				<div class="flex min-h-[44px] flex-wrap items-center justify-between gap-2">
					<button
						type="button"
						class="min-h-[44px] cursor-pointer text-caption font-bold underline hover:text-brand"
						onclick={() => goto('/feed')}
					>
						<Icon name="ArrowLeft" /> Volver
					</button>
					<div class="flex items-center gap-2">
						{#if detail.membership()?.estado === 'activo'}
							<div class="relative">
								<Button variant="secondary" disabled={detail.acting()} onclick={() => (menuMiembro = !menuMiembro)} aria-expanded={menuMiembro}>
									Miembro <Icon name="ChevronDown" />
								</Button>
								{#if menuMiembro}
									<div class="absolute right-0 z-flotante mt-1 w-52 border border-ink-300 bg-paper-raised p-1 shadow-lg" role="menu">
										<button
											type="button"
											role="menuitem"
											class="block min-h-[44px] w-full cursor-pointer px-3 py-2 text-left text-body font-semibold text-danger hover:bg-danger hover:text-white"
											onclick={() => {
												menuMiembro = false;
												detail.runAction(() => worldApi.salirGrupo(slug), 'Saliste del grupo', caida('salir'));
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
								disabled={detail.acting() || detail.membership()?.estado === 'solicitud'}
								onclick={detail.mainAction}
							>
								{esPrivado && !detail.membership() ? 'Solicitar unirme' : actionPrincipal}
							</Button>
						{/if}
						<Menu
							buttonLabel="Opciones"
							ariaLabel="Opciones del grupo"
							items={[
								{ label: 'Compartir', action: () => void detail.shareLink() },
								{ label: 'Reportar', action: () => reportarRef?.abrir() },
								...(gestiono
									? [{ label: 'Administrar', action: abrirGestion }]
									: [])
							]}
						/>
					</div>
				</div>

				{#if esPrivado && !soyMiembro}
					<!-- Grupo privado sin ser miembro: cabecera + candado + solicitar. -->
					<section class="mt-4 border border-ink-300 bg-paper-raised p-4 text-center" aria-label="Grupo privado">
						<h1 class="font-display text-2xl font-black text-ink-900">{g.nombre}</h1>
						<p class="text-body text-ink-600">@{g.slug}</p>
						<p class="mt-4 text-6xl" aria-hidden="true"><Icon name="Lock" tamano={24} /></p>
						<p class="mt-2 font-bold text-body text-ink-900">Grupo privado</p>
						<p class="mt-1 text-body text-ink-700">Solo los miembros ven sus postas.</p>
						<div class="mt-4 flex justify-center">
							<Button variant="brand" disabled={detail.acting() || detail.membership()?.estado === 'solicitud'} onclick={detail.mainAction}>
								{detail.membership()?.estado === 'solicitud' ? 'Solicitud enviada' : 'Solicitar unirme'}
							</Button>
						</div>
					</section>
				{:else}
					<div class="mt-4 gap-6 lg:grid lg:grid-cols-[1fr_320px]">
						<div class="min-w-0">
							<!-- CI: cabecera del grupo -->
							<ProfileHeader
								photo={foto}
								name={g.nombre}
								handle={g.slug}
								label="Cabecera del grupo"
							>
								{#snippet distintivos()}
									<span class="bg-ink-900 px-1.5 py-0.5 text-caption font-bold text-white" title="Grupo">Grupo</span>
								{/snippet}
								{#snippet resumen()}
									{#if g.bio?.trim()}
										<p class="mt-1 max-w-[60ch] text-body break-words whitespace-pre-line text-ink-800">{g.bio.trim()}</p>
									{/if}
								{/snippet}
								{#snippet counters()}
									<p class="mt-2 flex items-center justify-center gap-1 text-body sm:justify-start" role="g" aria-label="Contadores">
										{#if detail.members().length > 0}
											<strong>{detail.members().filter((m) => m.estado === 'activo').length}</strong> {detail.members().filter((m) => m.estado === 'activo').length === 1 ? 'miembro' : 'miembros'}
											<span aria-hidden="true">·</span>
										{/if}
										<strong>{detail.posts().length}</strong> {detail.posts().length === 1 ? 'post' : 'posts'}
									</p>
								{/snippet}
							</ProfileHeader>

							<!-- CC: pestañas pegajosas -->
							<div class="sticky top-0 z-flotante -mx-3 mt-4 border-y border-ink-200 bg-paper px-3">
								<div class="mx-auto max-w-reading">
									<Tabs
										tabs={[{ id: 'postas', etiqueta: 'Publicaciones' }, { id: 'miembros', etiqueta: 'Miembros' }, { id: 'acerca', etiqueta: 'Acerca de' }]}
										activa={pestana}
										oncambio={(id) => (pestana = id as Pestana)}
									/>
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
										cargando={detail.loadingPosts()}
										error={null}
										vacio={detail.posts().length === 0}
										titleVacio="Sin publicaciones todavía"
										textVacio="Este grupo todavía no publicó nada."
									>
										<div class="flex flex-col gap-3">
											{#each detail.posts() as p (p.id)}
												<figure>
													<FeedCard post={p} onresolver={() => void detail.loadPosts()} />
													{#if p.author_username}
														<figcaption class="mt-1 px-2 text-caption text-ink-600">
															publicó @{p.author_username}
														</figcaption>
													{/if}
												</figure>
											{/each}
										</div>
									</EstadoVista>
									{#if !detail.loadingPosts() && detail.posts().length > 0}
										<div class="mt-4 text-center">
											{#if detail.hasMore()}
												<Button variant="ghost" disabled={detail.loadingMore()} onclick={detail.loadMore}>
													{detail.loadingMore() ? 'Cargando…' : 'Ver más publicaciones'}
												</Button>
											{:else}
												<p class="text-caption text-ink-600">Ya viste todo por hoy</p>
											{/if}
										</div>
									{/if}
								</div>
							{:else if pestana === 'miembros'}
								<div class="mx-auto mt-4 max-w-reading">
									{#if detail.membersForbidden()}
										<p class="text-center text-body text-ink-600">Solo los gestores ven la lista de miembros.</p>
									{:else if detail.members().length === 0}
										<p class="text-center text-body text-ink-600">Todavía no hay miembros para mostrar.</p>
									{:else}
										<ul class="flex flex-col gap-2">
											{#each detail.members() as m (m.username)}
												<li class="flex flex-wrap items-center gap-2 border border-ink-200 bg-paper-raised px-3 py-2 text-body">
													<Avatar username={m.username} tamano={36} />
													<span class="font-bold">{m.username}</span>
													<span class=" bg-ink-100 px-2 py-0.5 text-caption font-bold text-ink-700">{labelRol(m.rol)}</span>
													{#if gestiono && m.username !== session.getUsername() && m.estado === 'activo'}
														<Menu
															buttonLabel="Opciones"
															ariaLabel="Administrar a {m.username}"
															items={[
																...(detail.membership()?.rol === 'owner' || session.getRole() === 'admin'
																	? [
																			{
																				label: m.rol === 'admin' ? 'Quitar admin' : 'Hacer admin',
																				action: () =>
																					detail.runAction(
																						() =>
																							worldApi
																								.rolDe(slug, m.username, m.rol === 'admin' ? 'miembro' : 'admin')
																								.then(() => detail.loadMembers()),
																						'Rol cambiado',
																						caida('cambiar el rol')
																					)
																			}
																		]
																	: []),
																itemRemove(m)
															]}
														/>
													{/if}
													{#if gestiono && m.estado !== 'activo'}
														{@render decisionPair(m)}
													{/if}
												</li>
											{/each}
										</ul>
									{/if}
								</div>
							{:else}
								<div class="mx-auto mt-4 max-w-reading">
									<dl class=" border border-ink-300 bg-paper-raised p-4" aria-label="Acerca del grupo">
										<div class="flex gap-2 border-b border-ink-200 py-2">
											<dt class="w-32 shrink-0 font-bold text-body text-ink-900">Tipo</dt>
											<dd class="min-w-0 flex-1 text-body text-ink-700">{g.tipo ?? 'comunidad'}</dd>
										</div>
										{#if g.bio?.trim()}
											<div class="flex gap-2 border-b border-ink-200 py-2">
												<dt class="w-32 shrink-0 font-bold text-body text-ink-900">Descripción</dt>
												<dd class="min-w-0 flex-1 break-words text-body text-ink-700">{g.bio.trim()}</dd>
											</div>
										{/if}
										{#if (g.atributos ?? []).length > 0}
											{#each g.atributos as a (a.clave)}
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

						<!-- CD: datos del grupo + destacados -->
						<aside class="mt-6 flex flex-col gap-3 lg:mt-0" aria-label="Datos del grupo">
							{#if (g.atributos ?? []).some((a) => a.clave.toLowerCase() === 'reglas' && a.valor.trim())}
								<section class=" border border-ink-300 bg-paper-raised p-4" aria-label="Reglas del grupo">
									<h2 class="font-display text-lg font-bold text-ink-900">Reglas</h2>
									<p class="mt-1 text-body break-words whitespace-pre-line text-ink-700">
										{(g.atributos ?? []).find((a) => a.clave.toLowerCase() === 'reglas')?.valor.trim()}
									</p>
								</section>
							{/if}
							{#if destacados.length > 0}
								<section class=" border border-ink-300 bg-paper-raised p-4" aria-label="Miembros destacados">
									<h2 class="font-display text-lg font-bold text-ink-900">Miembros</h2>
									<div class="mt-2 flex -space-x-2" aria-hidden="true">
										{#each destacados as d (d.username)}
											<Avatar username={d.username} tamano={36} anillo="marco" />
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
					{@const rolPropio = detail.membership()?.rol ?? ''}
					{@const solicitudes = detail.members().filter((m) => m.estado === 'solicitud')}
					{@const invitaciones = detail.members().filter((m) => m.estado === 'invitado')}
					{@const activos = detail.members().filter((m) => m.estado === 'activo')}
					<section class="mx-auto mt-6 max-w-reading border border-ink-300 bg-paper p-4" aria-label="Administrar grupo">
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
									disabled={detail.acting() || !editName.trim()}
									onclick={() =>
										detail.runAction(
											() =>
												worldApi
													.editarGrupo(slug, { nombre: editName.trim(), bio: editBio.trim() })
													.then(() => detail.load()),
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
								<input id="admin-nombre" class=" border border-ink-300 bg-paper-raised px-2 py-1 text-body" bind:value={editName} />
								<label class="text-body font-bold" for="admin-bio">Descripción</label>
								<textarea id="admin-bio" class=" border border-ink-300 bg-paper-raised px-2 py-1 text-body" rows={3} bind:value={editBio}></textarea>
								<UploadPhoto value={fotoGrupo} onchange={(u) => (fotoGrupo = u)} />
								<div>
									<Button variant="secondary" disabled={detail.acting()} onclick={() => detail.runAction(() => worldApi.fotoGrupo(slug, fotoGrupo).then(() => detail.load()), 'Foto del grupo guardada', caida('guardar la foto'))}>Guardar foto</Button>
								</div>
								{#if puedeHacer(rolPropio, 'transferir')}
									<form
										class="mt-2 flex gap-2"
										onsubmit={(e) => {
											e.preventDefault();
											const n = transferirName.trim();
											if (n) detail.runAction(() => worldApi.transferirGrupo(slug, n), 'Propiedad transferida', caida('transferir'));
										}}
									>
										<label class="sr-only" for="transferir-nombre">Transferir propiedad a</label>
										<input id="transferir-nombre" class="min-w-0 flex-1 border border-ink-300 bg-paper-raised px-2 py-1 text-body" placeholder="transferir propiedad a…" bind:value={transferirName} />
										<Button type="submit" variant="secondary" disabled={detail.acting() || !transferirName.trim()}>Transferir</Button>
									</form>
									<form
										class="mt-2 flex gap-2"
										onsubmit={(e) => {
											e.preventDefault();
											if (bajaName.trim() !== slug) {
												toast.show('error', 'Escribí el @slug para confirmar la baja');
												return;
											}
											detail.runAction(
												() => worldApi.bajaGrupo(slug).then(() => goto('/feed')),
												'Grupo dado de baja',
												caida('dar de baja')
											);
										}}
									>
										<label class="sr-only" for="baja-nombre">Confirmar baja con el @slug</label>
										<input id="baja-nombre" class="min-w-0 flex-1 border border-ink-300 bg-paper-raised px-2 py-1 text-body" placeholder="escribí el @slug para dar de baja" bind:value={bajaName} />
										<Button type="submit" variant="secondary" disabled={detail.acting() || bajaName.trim() !== slug}>Dar de baja</Button>
									</form>
								{/if}
								<div class="mt-2">
									<Button variant="ghost" disabled={detail.acting()} onclick={detail.leaveWithCheck}>Salir del grupo</Button>
								</div>
							</div>
						{:else if adminTab === 'miembros'}
							<ul class="mt-3 flex flex-col gap-2">
								{#each activos as m (m.username)}
									<li class="flex flex-wrap items-center gap-2 border border-ink-200 bg-paper-raised px-3 py-2 text-body">
										<span class="font-bold">{m.username}</span>
										<span class=" bg-ink-100 px-2 py-0.5 text-caption font-bold text-ink-700">{labelRol(m.rol)}</span>
										{#if puedeHacer(rolPropio, 'cambiarRol') && m.username !== session.getUsername()}
											<select
												class=" border border-ink-300 bg-paper px-1 py-1 text-body"
												aria-label="Rol de {m.username}"
												disabled={detail.acting()}
												onchange={(e) => {
													const r = (e.target as HTMLSelectElement).value;
													detail.runAction(() => worldApi.rolDe(slug, m.username, r).then(() => detail.loadMembers()), 'Rol cambiado', caida('cambiar el rol'));
												}}
											>
												<option value="miembro" selected={m.rol === 'miembro'}>Miembro</option>
												<option value="admin" selected={m.rol === 'admin'}>Admin</option>
											</select>
										{/if}
										{#if m.username !== session.getUsername()}
											<Menu
												buttonLabel="Opciones"
												ariaLabel="Administrar a {m.username}"
												items={puedeHacer(rolPropio, 'expulsar')
													? [itemRemove(m)]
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
									<li class="flex flex-wrap items-center gap-2 border border-ink-200 bg-paper-raised px-3 py-2 text-body">
										<span class="font-bold">{m.username}</span>
										{#if puedeHacer(rolPropio, 'aceptarSolicitud')}
											{@render decisionPair(m)}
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
										detail.runAction(
											() =>
												worldApi.invitarA(slug, n).then(() => {
													invitarName = '';
													return detail.loadMembers();
												}),
											'Invitación enviada',
											caida('invitar')
										);
								}}
							>
								<label class="sr-only" for="invitar-nombre">Name de usuarix a invitar</label>
								<input id="invitar-nombre" class="min-w-0 flex-1 border border-ink-300 bg-paper-raised px-2 py-1 text-body" placeholder="usuarix a invitar" bind:value={invitarName} />
								<Button variant="secondary" disabled={detail.acting() || !invitarName.trim()}>Invitar</Button>
							</form>
							<ul class="mt-3 flex flex-col gap-2">
								{#each invitaciones as m (m.username)}
									<li class="flex flex-wrap items-center gap-2 border border-ink-200 bg-paper-raised px-3 py-2 text-body">
										<span class="font-bold">{m.username}</span>
										<span class=" bg-ink-100 px-2 py-0.5 text-caption font-bold text-ink-700">Invitado</span>
									</li>
								{/each}
							</ul>
							{#if invitaciones.length === 0}<p class="mt-3 text-center text-body text-ink-600">No hay invitaciones pendientes.</p>{/if}
						{/if}
					</section>
				{/if}

				{#if g && typeof g.id === 'string'}
					<ReportarModal
						bind:this={reportarRef}
						bind:open={modalReporte}
						objectType="grupo"
						objectId={g.id}
						titulo="Reportar grupo"
					/>
				{/if}
			</main>
		{/if}
	</EstadoVista>
	{/if}

<!-- Publicar como grupo: formulario modal con el grupo fijo. -->
{#if detail.group() && puedoPublicar}
	{@const gm = detail.group()!}
	<Modal bind:open={publicando} title="Publicar en {gm.nombre}" ancho="panoramica" onclose={() => (publicando = false)}>
		<PostForm
			grupoInicial={gm.slug}
			onCreated={() => {
				publicando = false;
				void detail.loadPosts();
			}}
			onCancel={() => (publicando = false)}
		/>
	</Modal>
{/if}

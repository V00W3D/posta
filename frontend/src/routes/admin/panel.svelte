<!--
TYPE: Functional
ROLE: Panel de administración — usuarios, reportes y auditoría en una pantalla
RESPONSIBILITY: Una sola pantalla densa con tabs, filtros, tabla, detalle y acciones
MAIN OPERATION: Panel carga cada pestaña contra adminApi y actúa con modal+motivo
-->
<script lang="ts">
	import { caida, ERROR_INESPERADO, ERROR_ADMIN_REASON } from '$lib/voz/messages';
	/**
	 * @component Panel
	 * @description Panel admin sobrio (UI-17): AI título+tabs+buscador, CI filtros
	 *   de 220 px, CC tabla de 48 px con sticky+hover, CD detalle
	 *   de 400 px, BI conteo+BC paginación+BD filas-por-página. En celular las
	 *   tablas son tarjetas, los filtros van en hoja y el detalle a pantalla
	 *   completa. Cada modal destructivo pide motivo y muestra qué actor queda
	 *   en la auditoría. Se carga diferido: solo el admin recibe este bundle.
	 */
	import Icon from '$lib/diseno/primitives/Icon.svelte';
	import Tabs from '$lib/diseno/primitives/Tabs.svelte';
	import { page } from '$app/stores';
	import {
		adminApi,
		type ActionModeracion,
		type AdminRole,
		type AdminUserRow,
		type AuditoriaRow,
		type GrupoModeracion
	} from '$lib/features/admin/api';
	import { session } from '$lib/stores.svelte';
	import { safeFormatDate, shortId } from '$lib/utils';
	import Button from '$lib/diseno/primitives/Button.svelte';
	import ErrorBanner from '$lib/diseno/primitives/ErrorBanner.svelte';
	import EstadoVista from '$lib/diseno/primitives/ViewState.svelte';
	import Modal from '$lib/diseno/primitives/Modal.svelte';
	import {
		FILTROS_LOCALES_VACIOS,
		labelAccionReporte,
		filtrarUsuariosLocal,
		textoAuditoria,
		moverIndice,
		pestanaDesdeParam,
		rangoMostrado,
		type FiltrosLocales,
		type PestanaAdmin
	} from '$lib/features/ajustes/logic';

	const actorAuditoria = session.getUsername() ? `@${session.getUsername()}` : 'esta cuenta admin';

	let pestana = $state<PestanaAdmin>(pestanaDesdeParam($page.url.searchParams.get('tab')));

	// Buscador de la pestaña activa (AD).
	let q = $state('');
	// Filtros plegados en móvil (ahorran pantalla), abiertos en escritorio
	// donde el resumen está oculto: sin open la tarjeta sería inalcanzable.
	let filtrosAbiertos = $state(typeof window === 'undefined' ? true : window.innerWidth >= 1024);
	// Filtros usuarios (CI): rol+estado van al backend; tipo+alta se filtran en cliente.
	let filtroRol = $state<'' | 'admin' | 'user'>('');
	let filtroEstado = $state<'' | 'activo' | 'baja'>('');
	let filtrosLocales = $state<FiltrosLocales>({ ...FILTROS_LOCALES_VACIOS });
	// Filtros auditoría.
	let filtroAction = $state('');
	let filtroActor = $state('');
	let filtroDesde = $state('');
	let filtroHasta = $state('');

	// Paginación (BC+BD): página 1-based + filas por página 25/50/100.
	let pagina = $state(1);
	let byPage = $state(25);
	let hayMas = $state(false);

	let usuarios = $state<AdminUserRow[]>([]);
	let groups = $state<GrupoModeracion[]>([]);
	// Total real de la cola: el tab lo muestra aunque no esté cargado ni filtrado.
	let totalReports = $state<number | null>(null);
	let auditoria = $state<AuditoriaRow[]>([]);
	let loading = $state(false);
	let error = $state<string | null>(null);

	// Selección: índice con foco (teclado) y fila en detalle (CD).
	let foco = $state(-1);
	let detalleId = $state<string | null>(null);

	// Modal de acción: título, consecuencia, si pide motivo y qué ejecutar.
	let modal = $state<{
		titulo: string;
		consecuencia: string;
		pideMotivo: boolean;
		okLabel: string;
		danger: boolean;
		muestraDias: boolean;
		ejecutar: (motivo: string, dias: number) => Promise<void>;
	} | null>(null);
	let motivo = $state('');
	let dias = $state(7);
	let actuando = $state(false);
	let errorModal = $state<string | null>(null);

// Etiqueta legible del tipo reportado (cable: posta, perfil, grupo, mensaje).
	const OBJECT_LABEL: Record<string, string> = {
		posta: 'Publicación',
		perfil: 'Perfil',
		grupo: 'Grupo',
		mensaje: 'Mensaje'
	};
	const objectLabel = (kind: string | null | undefined): string =>
		(kind && OBJECT_LABEL[kind]) || 'Contenido';

	const visibles = $derived(
		pestana === 'usuarios' ? filtrarUsuariosLocal(usuarios, filtrosLocales) : []
	);
	const detalleUsuario = $derived(usuarios.find((u) => u.id === detalleId) ?? null);
	const detalleGrupo = $derived(
		groups.find((g) => `${g.objeto_tipo}:${g.objeto_id}` === detalleId) ?? null
	);
	const detalleAuditoria = $derived(auditoria.find((a) => a.id === detalleId) ?? null);
	const offset = $derived((pagina - 1) * byPage);

	// Propósito: lista la pestaña activa; 403 no llega acá (el gate ya filtró rol).
	const cargar = async () => {
		if (!session.isAuthenticated()) return;
		loading = true;
		error = null;
		foco = -1;
		detalleId = null;
		try {
			if (pestana === 'usuarios') {
				usuarios = await adminApi.listar(byPage, offset, {
					...(q.trim() ? { q: q.trim() } : {}),
					...(filtroRol ? { rol: filtroRol } : {}),
					...(filtroEstado ? { estado: filtroEstado } : {})
				});
				hayMas = usuarios.length === byPage;
			} else if (pestana === 'reportes') {
				const todos = await adminApi.colaModeracion();
				totalReports = todos.length;
				const query = q.trim().toLowerCase();
				groups = query
					? todos.filter(
							(g) =>
								g.objeto_id.toLowerCase().includes(query) ||
								g.objeto_tipo.toLowerCase().includes(query) ||
								objectLabel(g.objeto_tipo).toLowerCase().includes(query) ||
								g.motivos.some((m) => m.toLowerCase().includes(query))
						)
					: todos;
				hayMas = false;
			} else {
				auditoria = await adminApi.listarAuditoria(byPage, offset, {
					...(filtroAction.trim() ? { accion: filtroAction.trim() } : {}),
					...(filtroActor.trim() ? { actor: filtroActor.trim() } : {}),
					...(filtroDesde ? { desde: filtroDesde } : {}),
					...(filtroHasta ? { hasta: filtroHasta } : {})
				});
				hayMas = auditoria.length === byPage;
			}
		} catch (e) {
			error = e instanceof Error ? e.message : ERROR_INESPERADO;
		} finally {
			loading = false;
		}
	}

	// Propósito: cambia de pestaña o de página volviendo al inicio del listado.
	const irAPestana = (p: PestanaAdmin) => {
		pestana = p;
		pagina = 1;
		cargar();
	}
	const buscar = () => {
		pagina = 1;
		cargar();
	}
	const limpiar = () => {
		q = '';
		filtroRol = '';
		filtroEstado = '';
		filtrosLocales = { ...FILTROS_LOCALES_VACIOS };
		filtroAction = '';
		filtroActor = '';
		filtroDesde = '';
		filtroHasta = '';
		pagina = 1;
		cargar();
	}

	// Propósito: abre el modal de una acción; el motivo es obligatorio si se pide.
	const pedirAction = (input: {
		titulo: string;
		consecuencia: string;
		pideMotivo?: boolean;
		okLabel: string;
		danger?: boolean;
		muestraDias?: boolean;
		ejecutar: (motivo: string, dias: number) => Promise<void>;
	}) => {
		motivo = '';
		dias = 7;
		errorModal = null;
		modal = {
			pideMotivo: false,
			danger: false,
			muestraDias: false,
			...input
		};
	}

	// Propósito: valida el motivo y corre la acción sin cerrar ante error.
	const confirmarModal = async () => {
		if (!modal) return;
		if (modal.pideMotivo && !motivo.trim()) {
			errorModal = ERROR_ADMIN_REASON;
			return;
		}
		actuando = true;
		errorModal = null;
		try {
			await modal.ejecutar(motivo.trim(), dias);
			modal = null;
			await cargar();
		} catch (e) {
			errorModal = e instanceof Error ? e.message : caida('aplicar la acción');
		} finally {
			actuando = false;
		}
	}

	const actionUsuario = (u: AdminUserRow, cual: 'rol' | 'baja' | 'restaurar') => {
		if (cual === 'rol') {
			const nuevo: AdminRole = u.role === 'admin' ? 'user' : 'admin';
			pedirAction({
				titulo: 'Cambiar rol',
				consecuencia: `«@${u.username}» pasa a rol ${nuevo}.`,
				okLabel: `Pasar a ${nuevo}`,
				ejecutar: async () => {
					await adminApi.cambiarRol(u.id, nuevo);
				}
			});
		} else if (cual === 'baja') {
			pedirAction({
				titulo: 'Dar de baja',
				consecuencia: `«@${u.username}» no va a poder entrar más. Su caja queda reservada.`,
				pideMotivo: true,
				okLabel: 'Dar de baja',
				danger: true,
				ejecutar: async () => {
					await adminApi.darDeBaja(u.id);
				}
			});
		} else {
			pedirAction({
				titulo: 'Restaurar',
				consecuencia: `«@${u.username}» vuelve a entrar y recupera su caja.`,
				okLabel: 'Restaurar',
				ejecutar: async () => {
					await adminApi.restaurar(u.id);
				}
			});
		}
	}

	const actionReporte = (g: GrupoModeracion, action: ActionModeracion) => {
		const destructiva = action !== 'descartar' && action !== 'restaurar';
		const etiqueta = labelAccionReporte(action);
		pedirAction({
			titulo: `${etiqueta} — ${objectLabel(g.objeto_tipo)}`,
			consecuencia: `Se cierran los ${g.n_reportes} reportes de este contenido. Motivos: ${g.motivos.join(', ')}.`,
			// MOD-03: el backend exige motivo en toda acción, incluido descartar.
			pideMotivo: true,
			okLabel: etiqueta,
			danger: destructiva,
			muestraDias: action === 'suspender',
			ejecutar: async (m, d) => {
				await adminApi.actuarModeracion({
					objeto_tipo: g.objeto_tipo,
					objeto_id: g.objeto_id,
					accion: action,
					motivo: m || undefined,
					dias: action === 'suspender' ? d : undefined
				});
			}
		});
	}

	// Propósito: teclado en la tabla — flechas mueven el foco, Enter abre el detalle.
	const teclaTabla = (e: KeyboardEvent, total: number) => {
		if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
			e.preventDefault();
			foco = moverIndice(foco, e.key === 'ArrowDown' ? 1 : -1, total);
			document.getElementById(`fila-admin-${foco}`)?.focus();
		} else if (e.key === 'Enter' && foco >= 0) {
			e.preventDefault();
			document.getElementById(`fila-admin-${foco}`)?.click();
		}
	}

	const placeholderBuscador = $derived(
		pestana === 'usuarios'
			? 'Buscar por usuario o email'
			: pestana === 'reportes'
				? 'Buscar por contenido o motivo'
				: 'La auditoría se filtra abajo'
	);

	// Carga reactiva: al montar y si la sesión resuelve después (un onMount
	// de un solo disparo pierde esa carrera y deja el panel colgado).
	$effect(() => {
		if (session.isReady() && session.isAuthenticated()) {
			cargar();
			// El contador del tab no espera a visitar Reportes (un GET liviano).
			if (pestana !== 'reportes')
				adminApi.colaModeracion().then(
					(t) => (totalReports = t.length),
					() => {}
				);
		}
	});
</script>

<svelte:head><title>Administración — Posta</title></svelte:head>

<section class="mx-auto w-full max-w-7xl px-4 py-6">
	<!-- AI: título · pestañas · buscador -->
	<div class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
		<h1 class="font-display text-2xl font-semibold tracking-wide text-ink-900">Administración</h1>
		<Tabs
			tabs={[
				{ id: 'usuarios', etiqueta: 'Usuarios' },
				{ id: 'reportes', etiqueta: totalReports === null ? 'Reportes' : `Reportes (${totalReports})` },
				{ id: 'auditoria', etiqueta: 'Auditoría' }
			]}
			activa={pestana}
			oncambio={(id) => irAPestana(id as PestanaAdmin)}
		/>
		<label class="flex flex-col gap-1 text-caption text-ink-600 lg:w-64">
			<span class="sr-only">{placeholderBuscador}</span>
			<input
				type="search"
				bind:value={q}
				placeholder={placeholderBuscador}
				disabled={pestana === 'auditoria'}
				class="round-md border border-ink-300 bg-paper px-3 py-1.5 text-body text-ink-900 disabled:opacity-50"
				onkeydown={(e) => {
					if (e.key === 'Enter') buscar();
				}}
			/>
		</label>
	</div>

	<div class="mt-6 flex flex-col gap-6 lg:flex-row">
		<!-- CI: filtros verticales de 220 px (hoja en celular). En reportes no hay
		 * filtros: el buscador de arriba alcanza, así que la tarjeta se oculta. -->
		{#if pestana !== 'reportes'}
		<details bind:open={filtrosAbiertos} class="round-lg border border-ink-200 bg-paper-raised lg:w-[220px] lg:shrink-0">
			<summary class="cursor-pointer px-4 py-2 text-body font-medium text-ink-900 lg:hidden">Filtros</summary>
			<div class="flex flex-col gap-3 px-4 py-3">
				{#if pestana === 'usuarios'}
					<label class="flex flex-col gap-1 text-caption text-ink-600">
						Rol
						<select bind:value={filtroRol} class="round-md border border-ink-300 bg-paper px-2 py-1.5 text-body text-ink-900">
							<option value="">Todos</option>
							<option value="admin">admin</option>
							<option value="user">user</option>
						</select>
					</label>
					<label class="flex flex-col gap-1 text-caption text-ink-600">
						Estado
						<select bind:value={filtroEstado} class="round-md border border-ink-300 bg-paper px-2 py-1.5 text-body text-ink-900">
							<option value="">Todos</option>
							<option value="activo">Activa</option>
							<option value="baja">Dada de baja</option>
						</select>
					</label>
					<label class="flex flex-col gap-1 text-caption text-ink-600">
						Tipo de cuenta
						<select bind:value={filtrosLocales.tipo} class="round-md border border-ink-300 bg-paper px-2 py-1.5 text-body text-ink-900">
							<option value="">Todos</option>
							<option value="persona">Persona</option>
							<option value="empresa">Empresa</option>
						</select>
					</label>
					<label class="flex flex-col gap-1 text-caption text-ink-600">
						Alta desde
						<input type="date" bind:value={filtrosLocales.altaDesde} class="round-md border border-ink-300 bg-paper px-2 py-1.5 text-body text-ink-900" />
					</label>
					<label class="flex flex-col gap-1 text-caption text-ink-600">
						Alta hasta
						<input type="date" bind:value={filtrosLocales.altaHasta} class="round-md border border-ink-300 bg-paper px-2 py-1.5 text-body text-ink-900" />
					</label>
				{:else if pestana === 'auditoria'}
					<label class="flex flex-col gap-1 text-caption text-ink-600">
						Acción
						<input type="text" bind:value={filtroAction} placeholder="Ej.: moderacion…" class="round-md border border-ink-300 bg-paper px-2 py-1.5 text-body text-ink-900" />
					</label>
					<label class="flex flex-col gap-1 text-caption text-ink-600">
						Actor (id)
						<input type="text" bind:value={filtroActor} placeholder="ID del admin…" class="round-md border border-ink-300 bg-paper px-2 py-1.5 text-body text-ink-900" />
					</label>
					<label class="flex flex-col gap-1 text-caption text-ink-600">
						Desde
						<input type="date" bind:value={filtroDesde} class="round-md border border-ink-300 bg-paper px-2 py-1.5 text-body text-ink-900" />
					</label>
					<label class="flex flex-col gap-1 text-caption text-ink-600">
						Hasta
						<input type="date" bind:value={filtroHasta} class="round-md border border-ink-300 bg-paper px-2 py-1.5 text-body text-ink-900" />
					</label>
				{:else}
					<p class="text-caption text-ink-600">Los reportes se agrupan por contenido; usá el buscador de arriba.</p>
				{/if}
				<div class="flex gap-2">
					<Button variant="secondary" size="sm" onclick={() => buscar()}>Aplicar</Button>
					<Button variant="secondary" size="sm" onclick={() => limpiar()}>Limpiar</Button>
				</div>
			</div>
		</details>
		{/if}

		<!-- CC: tabla central -->
		<div class="min-w-0 flex-1">
			{#if loading && usuarios.length === 0 && groups.length === 0 && auditoria.length === 0}
				<div class="flex flex-col gap-2" aria-busy="true" aria-label="Cargando">
					{#each Array(6) as _, i (i)}
						<div class="h-12 animate-pulse bg-ink-100" aria-hidden="true"></div>
					{/each}
				</div>
			{:else if error}
				<div class="flex flex-col gap-3">
					<ErrorBanner message={error} />
					<div><Button variant="secondary" size="sm" onclick={() => cargar()}>Reintentá</Button></div>
				</div>
			{:else if pestana === 'usuarios'}
				<EstadoVista
					cargando={loading}
					error={error}
					onreintentar={() => cargar()}
					vacio={visibles.length === 0}
					titleVacio="Nada que revisar. Buen trabajo."
					textVacio="No hay usuarios con esos filtros."
				>
					<div class="round-lg hidden overflow-x-auto border border-ink-200 bg-paper-raised sm:block">
						<table class="w-full border-collapse text-left text-body" aria-label="Usuarios">
							<thead class="sticky top-0 bg-paper-raised">
								<tr class="border-b border-ink-300 text-caption text-ink-600">
									<th scope="col" class="px-3 py-2 font-medium">Usuario</th>
									<th scope="col" class="px-3 py-2 font-medium">Email</th>
									<th scope="col" class="px-3 py-2 font-medium">Rol</th>
									<th scope="col" class="px-3 py-2 font-medium">Tipo</th>
									<th scope="col" class="px-3 py-2 font-medium">Estado</th>
									<th scope="col" class="px-3 py-2 font-medium">Alta</th>
									<th scope="col" class="px-3 py-2 font-medium"><span class="sr-only">Acciones</span></th>
								</tr>
							</thead>
							<tbody>
								{#each visibles as u, i (u.id)}
									<tr
										id={`fila-admin-${i}`}
										tabindex="0"
										aria-selected={detalleId === u.id}
										class="h-12 cursor-pointer border-b border-ink-200 last:border-0 hover:bg-ink-100 {detalleId === u.id ? 'bg-ink-100' : ''}"
										onclick={() => (detalleId = detalleId === u.id ? null : u.id)}
										onkeydown={(e) => teclaTabla(e, visibles.length)}
									>
										<td class="px-3 py-2 text-ink-900">@{u.username}</td>
										<td class="px-3 py-2 text-ink-700">{u.email}</td>
										<td class="px-3 py-2 text-ink-700">{u.role}</td>
										<td class="px-3 py-2 text-ink-700">{u.tipo_cuenta ?? '—'}</td>
										<td class="px-3 py-2 text-ink-700">{u.deleted ? 'Dada de baja' : 'Activa'}</td>
										<td class="px-3 py-2 whitespace-nowrap text-ink-600">{safeFormatDate(u.created_at)}</td>
										<td class="px-3 py-2" onclick={(e) => e.stopPropagation()}>
											<button type="button" class="inline-flex min-h-[24px] items-center text-caption underline hover:text-brand" onclick={() => (detalleId = u.id)}>
												Ver
											</button>
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
					<!-- Celular: una tarjeta por usuario. La tabla de 682 px no entra
					     en 390 sin arrastrarla de costado; acá se lee de corrido. -->
					<ul class="flex flex-col gap-2 sm:hidden">
						{#each visibles as u (u.id)}
							<li>
								<button
									type="button"
									class="round-lg w-full border border-ink-200 bg-paper-raised px-3 py-3 text-left {detalleId === u.id
										? 'border-brand'
										: ''}"
									aria-expanded={detalleId === u.id}
									onclick={() => (detalleId = detalleId === u.id ? null : u.id)}
								>
									<span class="flex items-center justify-between gap-2">
										<span class="truncate font-bold text-ink-900">@{u.username}</span>
										<span
											class="round-md shrink-0 px-2 py-0.5 text-caption font-bold {u.deleted
												? 'bg-ink-200 text-ink-700'
												: 'bg-brand-soft text-brand-ink'}"
										>
											{u.deleted ? 'De baja' : 'Activa'}
										</span>
									</span>
									<span class="mt-0.5 block truncate text-caption text-ink-600">{u.email}</span>
									<span class="mt-1 block text-caption text-ink-600">
										{u.role} · {u.tipo_cuenta ?? '—'} · {safeFormatDate(u.created_at)}
									</span>
								</button>
							</li>
						{/each}
					</ul>
				</EstadoVista>
			{:else if pestana === 'reportes'}
				<EstadoVista
					cargando={loading}
					error={error}
					onreintentar={() => cargar()}
					vacio={groups.length === 0}
					titleVacio="Nada que revisar. Buen trabajo."
					textVacio="No hay reportes pendientes."
				>
					<div class="round-lg hidden overflow-x-auto border border-ink-200 bg-paper-raised sm:block">
						<table class="w-full border-collapse text-left text-body" aria-label="Reportes">
							<thead class="sticky top-0 bg-paper-raised">
								<tr class="border-b border-ink-300 text-caption text-ink-600">
									<th scope="col" class="px-3 py-2 font-medium">Contenido</th>
									<th scope="col" class="px-3 py-2 font-medium">Vista previa</th>
									<th scope="col" class="px-3 py-2 font-medium">Motivo frecuente</th>
									<th scope="col" class="px-3 py-2 font-medium">Cantidad</th>
									<th scope="col" class="px-3 py-2 font-medium">Antigüedad</th>
								</tr>
							</thead>
							<tbody>
								{#each groups as g, i (`${g.objeto_tipo}:${g.objeto_id}`)}
									<tr
										id={`fila-admin-${i}`}
										tabindex="0"
										class="h-12 cursor-pointer border-b border-ink-200 last:border-0 hover:bg-ink-100"
										onclick={() => (detalleId = `${g.objeto_tipo}:${g.objeto_id}`)}
										onkeydown={(e) => teclaTabla(e, groups.length)}
									>
										<td class="px-3 py-2 text-ink-900">{objectLabel(g.objeto_tipo)} · {shortId(g.objeto_id, '')}</td>
										<td class="px-3 py-2 text-ink-700">{g.reports[0]?.details ?? '—'}</td>
										<td class="px-3 py-2 text-ink-700">{g.motivos[0] ?? '—'}</td>
										<td class="px-3 py-2 text-ink-700">{g.n_reportes}</td>
										<td class="px-3 py-2 whitespace-nowrap text-ink-600">{g.reports[0]?.createdAt ? safeFormatDate(g.reports[0].createdAt ?? '') : '—'}</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
					<ul class="flex flex-col gap-2 sm:hidden">
						{#each groups as g (`${g.objeto_tipo}:${g.objeto_id}`)}
							<li>
								<button
									type="button"
									class="round-lg w-full border border-ink-200 bg-paper-raised px-3 py-3 text-left"
									onclick={() => (detalleId = `${g.objeto_tipo}:${g.objeto_id}`)}
								>
									<span class="flex items-baseline justify-between gap-2">
										<span class="truncate font-bold text-ink-900">{objectLabel(g.objeto_tipo)} · {shortId(g.objeto_id, '')}</span>
										<span class="shrink-0 text-caption text-ink-600">{g.n_reportes} {g.n_reportes === 1 ? 'reporte' : 'reportes'}</span>
									</span>
									<span class="mt-0.5 block text-caption text-ink-600">{g.motivos[0] ?? '—'}</span>
									<span class="mt-1 block truncate text-caption text-ink-600">{g.reports[0]?.details ?? '—'}</span>
								</button>
							</li>
						{/each}
					</ul>
				</EstadoVista>
			{:else}
				<EstadoVista
					cargando={loading}
					error={error}
					onreintentar={() => cargar()}
					vacio={auditoria.length === 0}
					titleVacio="Nada que revisar. Buen trabajo."
					textVacio="No hay registros de auditoría con esos filtros."
				>
					<div class="round-lg hidden overflow-x-auto border border-ink-200 bg-paper-raised sm:block">
						<table class="w-full border-collapse text-left text-body" aria-label="Auditoría">
							<thead class="sticky top-0 bg-paper-raised">
								<tr class="border-b border-ink-300 text-caption text-ink-600">
									<th scope="col" class="px-3 py-2 font-medium">Actor</th>
									<th scope="col" class="px-3 py-2 font-medium">Acción</th>
									<th scope="col" class="px-3 py-2 font-medium">Contenido</th>
									<th scope="col" class="px-3 py-2 font-medium">IP</th>
									<th scope="col" class="px-3 py-2 font-medium">Fecha</th>
								</tr>
							</thead>
							<tbody>
								{#each auditoria as a, i (a.id)}
									<tr
										id={`fila-admin-${i}`}
										tabindex="0"
										class="h-12 cursor-pointer border-b border-ink-200 last:border-0 hover:bg-ink-100"
										onclick={() => (detalleId = a.id)}
										onkeydown={(e) => teclaTabla(e, auditoria.length)}
									>
										<td class="px-3 py-2 text-ink-700">{shortId(a.actor_id)}</td>
										<td class="px-3 py-2 text-ink-900">{a.accion}</td>
										<td class="px-3 py-2 text-ink-700">{objectLabel(a.objeto_tipo)} {shortId(a.objeto_id, '')}</td>
										<td class="px-3 py-2 text-ink-700">{a.ip ?? '—'}</td>
										<td class="px-3 py-2 whitespace-nowrap text-ink-600">{safeFormatDate(a.created_at)}</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
					<ul class="flex flex-col gap-2 sm:hidden">
						{#each auditoria as a (a.id)}
							<li>
								<button
									type="button"
									class="round-lg w-full border border-ink-200 bg-paper-raised px-3 py-3 text-left"
									onclick={() => (detalleId = a.id)}
								>
									<span class="flex items-baseline justify-between gap-2">
										<span class="truncate font-bold text-ink-900">{a.accion}</span>
										<span class="shrink-0 text-caption text-ink-600">{safeFormatDate(a.created_at)}</span>
									</span>
									<span class="mt-0.5 block text-caption text-ink-600">
										{objectLabel(a.objeto_tipo)} {shortId(a.objeto_id, '')} · {shortId(a.actor_id)}
									</span>
									<span class="mt-1 block text-caption text-ink-600">IP {a.ip ?? '—'}</span>
								</button>
							</li>
						{/each}
					</ul>
				</EstadoVista>
			{/if}

			<!-- BI+BC+BD: conteo, paginación y filas por página -->
			<div class="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
				<p class="text-caption text-ink-600" role="status">
					{rangoMostrado(offset, pestana === 'usuarios' ? visibles.length : pestana === 'reportes' ? groups.length : auditoria.length)}{hayMas ? '…' : ''}
				</p>
				<nav aria-label="Paginación" class="flex items-center gap-1">
					<Button variant="secondary" size="sm" disabled={pagina === 1 || loading} onclick={() => { pagina = 1; cargar(); }}>«</Button>
					<Button variant="secondary" size="sm" aria-label="Página anterior" disabled={pagina === 1 || loading} onclick={() => { pagina = Math.max(1, pagina - 1); cargar(); }}> <Icon name="ChevronLeft" /></Button>
					{#if pagina > 1}
						<Button variant="secondary" size="sm" disabled={loading} onclick={() => { pagina = pagina - 1; cargar(); }}>{pagina - 1}</Button>
					{/if}
					<span aria-current="page" class="bg-ink-900 px-2 py-1 text-caption text-paper">{pagina}</span>
					{#if hayMas}
						<Button variant="secondary" size="sm" disabled={loading} onclick={() => { pagina = pagina + 1; cargar(); }}>{pagina + 1}</Button>
					{/if}
					<Button variant="secondary" size="sm" aria-label="Página siguiente" disabled={!hayMas || loading} onclick={() => { pagina = pagina + 1; cargar(); }}> <Icon name="ChevronRight" /></Button>
				</nav>
				<label class="flex items-center gap-2 text-caption text-ink-600">
					Filas
					<select
						bind:value={byPage}
						onchange={() => {
							pagina = 1;
							cargar();
						}}
						class="round-md border border-ink-300 bg-paper px-2 py-1 text-body text-ink-900"
					>
						<option value={25}>25</option>
						<option value={50}>50</option>
						<option value={100}>100</option>
					</select>
				</label>
			</div>
		</div>

		<!-- CD: detalle de 400 px (pantalla completa en celular) -->
		{#if detalleUsuario ?? detalleGrupo ?? detalleAuditoria}
			<div
				role="dialog"
				tabindex="-1"
				class="fixed inset-0 z-hoja overflow-y-auto border border-ink-200 bg-paper-raised px-4 py-4 lg:static lg:z-auto lg:w-[400px] lg:shrink-0"
				aria-label="Detalle"
				onkeydown={(e) => {
					if (e.key === 'Escape') detalleId = null;
				}}
			>
				<div class="mb-3 flex items-center justify-between">
					<h2 class="font-display text-lg font-semibold text-ink-900">Detalle</h2>
					<button type="button" class="inline-flex min-h-[24px] items-center text-caption underline hover:text-brand" onclick={() => (detalleId = null)}>
						Cerrar
					</button>
				</div>
				{#if detalleUsuario}
					{@const u = detalleUsuario}
					<p class="text-body font-medium text-ink-900">@{u.username}</p>
					<p class="text-caption text-ink-600">{u.email}</p>
					<dl class="mt-3 flex flex-col gap-1 text-body text-ink-700">
						<div class="flex justify-between"><dt>Rol</dt><dd>{u.role}</dd></div>
						<div class="flex justify-between"><dt>Tipo</dt><dd>{u.tipo_cuenta ?? '—'}</dd></div>
						<div class="flex justify-between"><dt>Estado</dt><dd>{u.deleted ? 'Dada de baja' : 'Activa'}</dd></div>
						<div class="flex justify-between"><dt>Alta</dt><dd>{safeFormatDate(u.created_at)}</dd></div>
					</dl>
					<div class="mt-4 flex flex-col gap-2">
						<Button variant="secondary" size="sm" onclick={() => actionUsuario(u, 'rol')}>
							{u.role === 'admin' ? 'Pasar a user' : 'Cambiar rol a admin'}
						</Button>
						{#if u.deleted}
							<Button variant="secondary" size="sm" onclick={() => actionUsuario(u, 'restaurar')}>Restaurar</Button>
						{:else}
							<Button variant="danger" size="sm" onclick={() => actionUsuario(u, 'baja')}>Dar de baja</Button>
						{/if}
					</div>
				{:else if detalleGrupo}
					{@const g = detalleGrupo}
					<p class="text-body font-medium text-ink-900">{objectLabel(g.objeto_tipo)} · {g.n_reportes} reportes</p>
					<p class="text-caption text-ink-600">Motivos: {g.motivos.join(', ')}</p>
					<p class="text-caption text-ink-600">
						Autor: {shortId(g.autor_id)} · reportes previos: {g.historial.reportes_previos}{g.historial
							.suspendido_hasta
							? ` · suspendido hasta ${safeFormatDate(g.historial.suspendido_hasta)}`
							: ''}
					</p>
					<ul class="mt-3 flex flex-col gap-2">
						{#each g.reports as r, i (i)}
							<li class="round-md border border-ink-200 px-3 py-2 text-caption text-ink-700">
								{r.motivo}{r.details ? ` — ${r.details}` : ''}{r.createdAt ? ` · ${safeFormatDate(r.createdAt)}` : ''}
							</li>
						{/each}
					</ul>
					<div class="mt-4 flex flex-col gap-2">
						<Button variant="secondary" size="sm" onclick={() => g && actionReporte(g, 'descartar')}>Descartar</Button>
						<Button variant="secondary" size="sm" onclick={() => g && actionReporte(g, 'ocultar')}>Ocultar contenido</Button>
						<Button variant="secondary" size="sm" onclick={() => g && actionReporte(g, 'advertir')}>Advertir</Button>
						<Button variant="danger" size="sm" onclick={() => g && actionReporte(g, 'suspender')}>Suspender</Button>
						<Button variant="danger" size="sm" onclick={() => g && actionReporte(g, 'baja')}>Dar de baja</Button>
					</div>
				{:else if detalleAuditoria}
					{@const a = detalleAuditoria}
					<p class="text-body font-medium text-ink-900">{a.accion}</p>
					<dl class="mt-3 flex flex-col gap-1 text-body text-ink-700">
						<div class="flex justify-between"><dt>Actor</dt><dd>{shortId(a.actor_id)}</dd></div>
						<div class="flex justify-between"><dt>Contenido</dt><dd>{objectLabel(a.objeto_tipo)} {shortId(a.objeto_id, '')}</dd></div>
						<div class="flex justify-between"><dt>IP</dt><dd>{a.ip ?? '—'}</dd></div>
						<div class="flex justify-between"><dt>Fecha</dt><dd>{safeFormatDate(a.created_at)}</dd></div>
					</dl>
					{#if a.detalle}
						<dl class="mt-3 flex flex-col gap-1 text-caption text-ink-700">
							{#each Object.entries(a.detalle) as [k, v] (k)}
								<div class="flex justify-between gap-2"><dt>{k}</dt><dd class="text-right">{typeof v === 'object' ? JSON.stringify(v) : String(v ?? '—')}</dd></div>
							{/each}
						</dl>
					{/if}
				{/if}
			</div>
		{/if}
	</div>
</section>

<!-- Modal de acción destructiva con motivo obligatorio -->
<Modal open={modal !== null} title={modal?.titulo ?? ''} onclose={() => (modal = null)}>
	<p class="text-body text-ink-700">{modal?.consecuencia}</p>
	<p class="mt-2 text-caption text-ink-600">{textoAuditoria(actorAuditoria)}</p>
	{#if modal?.muestraDias}
		<label class="mt-3 flex flex-col gap-1 text-caption text-ink-600">
			Días de suspensión
			<input type="number" bind:value={dias} min="1" max="365" class="round-md border border-ink-300 bg-paper px-3 py-1.5 text-body text-ink-900" />
		</label>
	{/if}
	{#if modal?.pideMotivo}
		<label class="mt-3 flex flex-col gap-1 text-caption text-ink-600">
			Motivo (obligatorio)
			<input
				bind:value={motivo}
				maxlength="200"
				placeholder="Por qué se actúa"
				class="round-md border border-ink-300 bg-paper px-3 py-1.5 text-body text-ink-900"
			/>
		</label>
	{/if}
	{#if errorModal}
		<p class="mt-2 text-caption text-danger" role="alert">{errorModal}</p>
	{/if}
	{#snippet pie()}
		<Button variant="secondary" size="sm" onclick={() => (modal = null)}>Cancelar</Button>
		<Button variant={modal?.danger ? 'danger' : 'brand'} size="sm" loading={actuando} onclick={() => confirmarModal()}>
			{modal?.okLabel}
		</Button>
	{/snippet}
</Modal>

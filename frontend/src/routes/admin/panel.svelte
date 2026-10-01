<!--
TYPE: Functional
ROLE: Panel de administración — usuarios, reportes y auditoría en una pantalla
RESPONSIBILITY: Una sola pantalla densa con tabs, filtros, tabla, detalle y acciones
MAIN OPERATION: Panel carga cada pestaña contra adminApi y actúa con modal+motivo
-->
<script lang="ts">
	import { caida } from '$lib/voz/mensajes';
	/**
	 * @component Panel
	 * @description Panel admin sobrio (UI-17): AI título+tabs+buscador, CI filtros
	 *   de 220 px, CC tabla de 48 px con sticky+hover+multiselección, CD detalle
	 *   de 400 px, BI conteo+BC paginación+BD filas-por-página. En celular las
	 *   tablas son tarjetas, los filtros van en hoja y el detalle a pantalla
	 *   completa. Cada modal destructivo pide motivo y muestra qué actor queda
	 *   en la auditoría. Se carga diferido: solo el admin recibe este bundle.
	 */
	import { onMount } from 'svelte';
	import Icono from '$lib/design-system/primitives/Icono.svelte';
	import { page } from '$app/stores';
	import {
		adminApi,
		type AccionModeracion,
		type AdminRole,
		type AdminUserRow,
		type AuditoriaRow,
		type GrupoModeracion
	} from '$lib/features/admin/api';
	import { session } from '$lib/stores/session.svelte';
	import { ApiError } from '$lib/core/http';
	import { formatoFechaSeguro } from '$lib/utils/format';
	import { fechaPortada } from '$lib/utils/format';
	import Masthead from '$lib/features/postas/Masthead.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import ErrorBanner from '$lib/design-system/primitives/ErrorBanner.svelte';
	import EstadoVista from '$lib/design-system/primitives/EstadoVista.svelte';
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import {
		FILTROS_LOCALES_VACIOS,
		filtrarUsuariosLocal,
		moverIndice,
		pestanaDesdeParam,
		rangoMostrado,
		type FiltrosLocales,
		type PestanaAdmin
	} from './logica';

	const fecha = fechaPortada();
	const actorAuditoria = session.username ? `@${session.username}` : 'esta cuenta admin';

	let pestana = $state<PestanaAdmin>(pestanaDesdeParam($page.url.searchParams.get('tab')));

	// Buscador de la pestaña activa (AD).
	let q = $state('');
	// Filtros usuarios (CI): rol+estado van al backend; tipo+alta se filtran en cliente.
	let filtroRol = $state<'' | 'admin' | 'user'>('');
	let filtroEstado = $state<'' | 'activo' | 'baja'>('');
	let filtrosLocales = $state<FiltrosLocales>({ ...FILTROS_LOCALES_VACIOS });
	// Filtros auditoría.
	let filtroAccion = $state('');
	let filtroActor = $state('');
	let filtroDesde = $state('');
	let filtroHasta = $state('');

	// Paginación (BC+BD): página 1-based + filas por página 25/50/100.
	let pagina = $state(1);
	let porPagina = $state(25);
	let hayMas = $state(false);

	let usuarios = $state<AdminUserRow[]>([]);
	let grupos = $state<GrupoModeracion[]>([]);
	let auditoria = $state<AuditoriaRow[]>([]);
	let cargando = $state(false);
	let error = $state<string | null>(null);

	// Selección: índice con foco (teclado), fila en detalle (CD) y multiselección (CC).
	let foco = $state(-1);
	let detalleId = $state<string | null>(null);
	let seleccion = $state<Set<string>>(new Set());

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

	const visibles = $derived(
		pestana === 'usuarios' ? filtrarUsuariosLocal(usuarios, filtrosLocales) : []
	);
	const detalleUsuario = $derived(usuarios.find((u) => u.id === detalleId) ?? null);
	const detalleGrupo = $derived(
		grupos.find((g) => `${g.objeto_tipo}:${g.objeto_id}` === detalleId) ?? null
	);
	const detalleAuditoria = $derived(auditoria.find((a) => a.id === detalleId) ?? null);
	const offset = $derived((pagina - 1) * porPagina);

	// Propósito: lista la pestaña activa; 403 no llega acá (el gate ya filtró rol).
	async function cargar() {
		if (!session.autenticado) return;
		cargando = true;
		error = null;
		foco = -1;
		detalleId = null;
		seleccion = new Set();
		try {
			if (pestana === 'usuarios') {
				usuarios = await adminApi.listar(porPagina, offset, {
					...(q.trim() ? { q: q.trim() } : {}),
					...(filtroRol ? { rol: filtroRol } : {}),
					...(filtroEstado ? { estado: filtroEstado } : {})
				});
				hayMas = usuarios.length === porPagina;
			} else if (pestana === 'reportes') {
				const todos = await adminApi.colaModeracion();
				const query = q.trim().toLowerCase();
				grupos = query
					? todos.filter(
							(g) =>
								g.objeto_id.toLowerCase().includes(query) ||
								g.objeto_tipo.toLowerCase().includes(query) ||
								g.motivos.some((m) => m.toLowerCase().includes(query))
						)
					: todos;
				hayMas = false;
			} else {
				auditoria = await adminApi.listarAuditoria(porPagina, offset, {
					...(filtroAccion.trim() ? { accion: filtroAccion.trim() } : {}),
					...(filtroActor.trim() ? { actor: filtroActor.trim() } : {}),
					...(filtroDesde ? { desde: filtroDesde } : {}),
					...(filtroHasta ? { hasta: filtroHasta } : {})
				});
				hayMas = auditoria.length === porPagina;
			}
		} catch (e) {
			error = e instanceof Error ? e.message : 'Error inesperado';
		} finally {
			cargando = false;
		}
	}

	// Propósito: cambia de pestaña o de página volviendo al inicio del listado.
	function irAPestana(p: PestanaAdmin) {
		pestana = p;
		pagina = 1;
		cargar();
	}
	function buscar() {
		pagina = 1;
		cargar();
	}
	function limpiar() {
		q = '';
		filtroRol = '';
		filtroEstado = '';
		filtrosLocales = { ...FILTROS_LOCALES_VACIOS };
		filtroAccion = '';
		filtroActor = '';
		filtroDesde = '';
		filtroHasta = '';
		pagina = 1;
		cargar();
	}

	// Propósito: abre el modal de una acción; el motivo es obligatorio si se pide.
	function pedirAccion(input: {
		titulo: string;
		consecuencia: string;
		pideMotivo?: boolean;
		okLabel: string;
		danger?: boolean;
		muestraDias?: boolean;
		ejecutar: (motivo: string, dias: number) => Promise<void>;
	}) {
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
	async function confirmarModal() {
		if (!modal) return;
		if (modal.pideMotivo && !motivo.trim()) {
			errorModal = 'Escribí el motivo: queda registrado en la auditoría.';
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

	function accionUsuario(u: AdminUserRow, cual: 'rol' | 'baja' | 'restaurar') {
		if (cual === 'rol') {
			const nuevo: AdminRole = u.role === 'admin' ? 'user' : 'admin';
			pedirAccion({
				titulo: 'Cambiar rol',
				consecuencia: `«@${u.username}» pasa a rol ${nuevo}.`,
				okLabel: `Pasar a ${nuevo}`,
				ejecutar: async () => {
					await adminApi.cambiarRol(u.id, nuevo);
				}
			});
		} else if (cual === 'baja') {
			pedirAccion({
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
			pedirAccion({
				titulo: 'Restaurar',
				consecuencia: `«@${u.username}» vuelve a entrar y recupera su caja.`,
				okLabel: 'Restaurar',
				ejecutar: async () => {
					await adminApi.restaurar(u.id);
				}
			});
		}
	}

	function accionReporte(g: GrupoModeracion, accion: AccionModeracion) {
		const etiquetas: Record<AccionModeracion, string> = {
			descartar: 'Descartar',
			ocultar: 'Ocultar contenido',
			restaurar: 'Restaurar',
			advertir: 'Advertir',
			suspender: 'Suspender',
			baja: 'Dar de baja'
		};
		const destructiva = accion !== 'descartar' && accion !== 'restaurar';
		pedirAccion({
			titulo: `${etiquetas[accion]} — ${g.objeto_tipo}`,
			consecuencia: `Se cierran los ${g.n_reportes} reportes de este objeto. Motivos: ${g.motivos.join(', ')}.`,
			pideMotivo: destructiva,
			okLabel: etiquetas[accion],
			danger: destructiva,
			muestraDias: accion === 'suspender',
			ejecutar: async (m, d) => {
				await adminApi.actuarModeracion({
					objeto_tipo: g.objeto_tipo,
					objeto_id: g.objeto_id,
					accion,
					motivo: m || undefined,
					dias: accion === 'suspender' ? d : undefined
				});
			}
		});
	}

	// Propósito: teclado en la tabla — flechas mueven el foco, Enter abre el detalle.
	function teclaTabla(e: KeyboardEvent, total: number) {
		if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
			e.preventDefault();
			foco = moverIndice(foco, e.key === 'ArrowDown' ? 1 : -1, total);
			document.getElementById(`fila-admin-${foco}`)?.focus();
		} else if (e.key === 'Enter' && foco >= 0) {
			e.preventDefault();
			document.getElementById(`fila-admin-${foco}`)?.click();
		}
	}

	function alternarSeleccion(id: string) {
		const next = new Set(seleccion);
		if (next.has(id)) next.delete(id);
		else next.add(id);
		seleccion = next;
	}

	const placeholderBuscador = $derived(
		pestana === 'usuarios'
			? 'Buscar por usuario o email'
			: pestana === 'reportes'
				? 'Buscar por objeto o motivo'
				: 'La auditoría se filtra abajo'
	);

	onMount(cargar);
</script>

<svelte:head><title>Administración — Posta</title></svelte:head>

<Masthead {fecha} />

<main class="mx-auto w-full max-w-7xl px-4 py-6">
	<!-- AI: título · pestañas · buscador -->
	<div class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
		<h1 class="font-display text-2xl font-semibold tracking-wide text-ink-900">ADMINISTRACIÓN</h1>
		<nav aria-label="Secciones de administración" class="flex gap-1">
			<button
				type="button"
				aria-current={pestana === 'usuarios' ? 'page' : undefined}
				class="px-3 py-1.5 text-body {pestana === 'usuarios'
					? 'bg-ink-900 text-paper'
					: 'text-ink-700 hover:bg-ink-100'}"
				onclick={() => irAPestana('usuarios')}>Usuarios</button
			>
			<button
				type="button"
				aria-current={pestana === 'reportes' ? 'page' : undefined}
				class="px-3 py-1.5 text-body {pestana === 'reportes'
					? 'bg-ink-900 text-paper'
					: 'text-ink-700 hover:bg-ink-100'}"
				onclick={() => irAPestana('reportes')}>Reportes ({grupos.length})</button
			>
			<button
				type="button"
				aria-current={pestana === 'auditoria' ? 'page' : undefined}
				class="px-3 py-1.5 text-body {pestana === 'auditoria'
					? 'bg-ink-900 text-paper'
					: 'text-ink-700 hover:bg-ink-100'}"
				onclick={() => irAPestana('auditoria')}>Auditoría</button
			>
		</nav>
		<label class="flex flex-col gap-1 text-caption text-ink-600 lg:w-64">
			<span class="sr-only">{placeholderBuscador}</span>
			<input
				type="search"
				bind:value={q}
				placeholder={placeholderBuscador}
				disabled={pestana === 'auditoria'}
				class="border border-ink-300 bg-paper px-3 py-1.5 text-body text-ink-900 disabled:opacity-50"
				onkeydown={(e) => {
					if (e.key === 'Enter') buscar();
				}}
			/>
		</label>
	</div>

	<div class="mt-6 flex flex-col gap-6 lg:flex-row">
		<!-- CI: filtros verticales de 220 px (hoja en celular) -->
		<details class="border border-ink-200 bg-paper-raised lg:w-[220px] lg:shrink-0 lg:open">
			<summary class="cursor-pointer px-4 py-2 text-body font-medium text-ink-900 lg:hidden">Filtros</summary>
			<div class="flex flex-col gap-3 px-4 py-3">
				{#if pestana === 'usuarios'}
					<label class="flex flex-col gap-1 text-caption text-ink-600">
						Rol
						<select bind:value={filtroRol} class="border border-ink-300 bg-paper px-2 py-1.5 text-body text-ink-900">
							<option value="">Todos</option>
							<option value="admin">admin</option>
							<option value="user">user</option>
						</select>
					</label>
					<label class="flex flex-col gap-1 text-caption text-ink-600">
						Estado
						<select bind:value={filtroEstado} class="border border-ink-300 bg-paper px-2 py-1.5 text-body text-ink-900">
							<option value="">Todos</option>
							<option value="activo">Activa</option>
							<option value="baja">Dada de baja</option>
						</select>
					</label>
					<label class="flex flex-col gap-1 text-caption text-ink-600">
						Tipo de cuenta
						<select bind:value={filtrosLocales.tipo} class="border border-ink-300 bg-paper px-2 py-1.5 text-body text-ink-900">
							<option value="">Todos</option>
							<option value="persona">Persona</option>
							<option value="empresa">Empresa</option>
						</select>
					</label>
					<label class="flex flex-col gap-1 text-caption text-ink-600">
						Alta desde
						<input type="date" bind:value={filtrosLocales.altaDesde} class="border border-ink-300 bg-paper px-2 py-1.5 text-body text-ink-900" />
					</label>
					<label class="flex flex-col gap-1 text-caption text-ink-600">
						Alta hasta
						<input type="date" bind:value={filtrosLocales.altaHasta} class="border border-ink-300 bg-paper px-2 py-1.5 text-body text-ink-900" />
					</label>
				{:else if pestana === 'auditoria'}
					<label class="flex flex-col gap-1 text-caption text-ink-600">
						Acción
						<input type="text" bind:value={filtroAccion} placeholder="rol_cambiado…" class="border border-ink-300 bg-paper px-2 py-1.5 text-body text-ink-900" />
					</label>
					<label class="flex flex-col gap-1 text-caption text-ink-600">
						Actor (id)
						<input type="text" bind:value={filtroActor} placeholder="uuid del admin…" class="border border-ink-300 bg-paper px-2 py-1.5 text-body text-ink-900" />
					</label>
					<label class="flex flex-col gap-1 text-caption text-ink-600">
						Desde
						<input type="date" bind:value={filtroDesde} class="border border-ink-300 bg-paper px-2 py-1.5 text-body text-ink-900" />
					</label>
					<label class="flex flex-col gap-1 text-caption text-ink-600">
						Hasta
						<input type="date" bind:value={filtroHasta} class="border border-ink-300 bg-paper px-2 py-1.5 text-body text-ink-900" />
					</label>
				{:else}
					<p class="text-caption text-ink-600">Los reportes se agrupan por objeto; usá el buscador de arriba.</p>
				{/if}
				<div class="flex gap-2">
					<Button variant="secondary" size="sm" onclick={() => buscar()}>Aplicar</Button>
					<Button variant="secondary" size="sm" onclick={() => limpiar()}>Limpiar</Button>
				</div>
			</div>
		</details>

		<!-- CC: tabla central -->
		<div class="min-w-0 flex-1">
			{#if cargando && usuarios.length === 0 && grupos.length === 0 && auditoria.length === 0}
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
					cargando={false}
					error={null}
					vacio={visibles.length === 0}
					tituloVacio="Nada que revisar. Buen trabajo."
					textoVacio="No hay usuarios con esos filtros."
				>
					<div class="hidden overflow-x-auto border border-ink-200 bg-paper-raised md:block">
						<table class="w-full border-collapse text-left text-body" aria-label="Usuarios">
							<thead class="sticky top-0 bg-paper-raised">
								<tr class="border-b border-ink-300 text-caption text-ink-600">
									<th class="px-3 py-2 font-medium"><span class="sr-only">Seleccionar</span></th>
									<th class="px-3 py-2 font-medium">Usuario</th>
									<th class="px-3 py-2 font-medium">Email</th>
									<th class="px-3 py-2 font-medium">Rol</th>
									<th class="px-3 py-2 font-medium">Tipo</th>
									<th class="px-3 py-2 font-medium">Estado</th>
									<th class="px-3 py-2 font-medium">Alta</th>
									<th class="px-3 py-2 font-medium"><span class="sr-only">Acciones</span></th>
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
										<td class="px-3 py-2" onclick={(e) => e.stopPropagation()}>
											<input
												type="checkbox"
												checked={seleccion.has(u.id)}
												aria-label={`Seleccionar a ${u.username}`}
												onchange={() => alternarSeleccion(u.id)}
											/>
										</td>
										<td class="px-3 py-2 text-ink-900">@{u.username}</td>
										<td class="px-3 py-2 text-ink-700">{u.email}</td>
										<td class="px-3 py-2 text-ink-700">{u.role}</td>
										<td class="px-3 py-2 text-ink-700">{u.tipo_cuenta ?? '—'}</td>
										<td class="px-3 py-2 text-ink-700">{u.deleted ? 'Dada de baja' : 'Activa'}</td>
										<td class="px-3 py-2 text-ink-600">{formatoFechaSeguro(u.created_at)}</td>
										<td class="px-3 py-2" onclick={(e) => e.stopPropagation()}>
											<button type="button" class="text-caption underline hover:text-brand" onclick={() => (detalleId = u.id)}>
												Ver
											</button>
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
					<!-- Celular: tarjetas apiladas -->
					<ul class="flex flex-col gap-3 md:hidden">
						{#each visibles as u (u.id)}
							<li>
								<button
									type="button"
									class="w-full border border-ink-200 bg-paper-raised px-4 py-3 text-left"
									onclick={() => (detalleId = u.id)}
								>
									<p class="text-body font-medium text-ink-900">@{u.username}</p>
									<p class="text-caption text-ink-600">{u.email} · {u.role} · {u.deleted ? 'Dada de baja' : 'Activa'}</p>
								</button>
							</li>
						{/each}
					</ul>
					{#if seleccion.size > 0}
						<p class="mt-2 text-caption text-ink-600" role="status">{seleccion.size} seleccionados</p>
					{/if}
				</EstadoVista>
			{:else if pestana === 'reportes'}
				<EstadoVista
					cargando={false}
					error={null}
					vacio={grupos.length === 0}
					tituloVacio="Nada que revisar. Buen trabajo."
					textoVacio="No hay reportes pendientes."
				>
					<div class="hidden overflow-x-auto border border-ink-200 bg-paper-raised md:block">
						<table class="w-full border-collapse text-left text-body" aria-label="Reportes">
							<thead class="sticky top-0 bg-paper-raised">
								<tr class="border-b border-ink-300 text-caption text-ink-600">
									<th class="px-3 py-2 font-medium">Objeto</th>
									<th class="px-3 py-2 font-medium">Vista previa</th>
									<th class="px-3 py-2 font-medium">Motivo frecuente</th>
									<th class="px-3 py-2 font-medium">Cantidad</th>
									<th class="px-3 py-2 font-medium">Antigüedad</th>
								</tr>
							</thead>
							<tbody>
								{#each grupos as g, i (`${g.objeto_tipo}:${g.objeto_id}`)}
									<tr
										id={`fila-admin-${i}`}
										tabindex="0"
										class="h-12 cursor-pointer border-b border-ink-200 last:border-0 hover:bg-ink-100"
										onclick={() => (detalleId = `${g.objeto_tipo}:${g.objeto_id}`)}
										onkeydown={(e) => teclaTabla(e, grupos.length)}
									>
										<td class="px-3 py-2 text-ink-900">{g.objeto_tipo} · {g.objeto_id.slice(0, 8)}</td>
										<td class="px-3 py-2 text-ink-700">{g.reportes[0]?.detalle ?? g.reportes[0]?.motivo ?? '—'}</td>
										<td class="px-3 py-2 text-ink-700">{g.motivos[0] ?? '—'}</td>
										<td class="px-3 py-2 text-ink-700">{g.n_reportes}</td>
										<td class="px-3 py-2 text-ink-600">{g.reportes[0]?.createdAt ? formatoFechaSeguro(g.reportes[0].createdAt ?? '') : '—'}</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
					<ul class="flex flex-col gap-3 md:hidden">
						{#each grupos as g (`${g.objeto_tipo}:${g.objeto_id}`)}
							<li>
								<button
									type="button"
									class="w-full border border-ink-200 bg-paper-raised px-4 py-3 text-left"
									onclick={() => (detalleId = `${g.objeto_tipo}:${g.objeto_id}`)}
								>
									<p class="text-body font-medium text-ink-900">{g.objeto_tipo} · {g.n_reportes} reportes</p>
									<p class="text-caption text-ink-600">{g.motivos.join(', ')}</p>
								</button>
							</li>
						{/each}
					</ul>
				</EstadoVista>
			{:else}
				<EstadoVista
					cargando={false}
					error={null}
					vacio={auditoria.length === 0}
					tituloVacio="Nada que revisar. Buen trabajo."
					textoVacio="No hay registros de auditoría con esos filtros."
				>
					<div class="hidden overflow-x-auto border border-ink-200 bg-paper-raised md:block">
						<table class="w-full border-collapse text-left text-body" aria-label="Auditoría">
							<thead class="sticky top-0 bg-paper-raised">
								<tr class="border-b border-ink-300 text-caption text-ink-600">
									<th class="px-3 py-2 font-medium">Actor</th>
									<th class="px-3 py-2 font-medium">Acción</th>
									<th class="px-3 py-2 font-medium">Objeto</th>
									<th class="px-3 py-2 font-medium">IP</th>
									<th class="px-3 py-2 font-medium">Fecha</th>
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
										<td class="px-3 py-2 text-ink-700">{a.actor_id?.slice(0, 8) ?? '—'}</td>
										<td class="px-3 py-2 text-ink-900">{a.accion}</td>
										<td class="px-3 py-2 text-ink-700">{a.objeto_tipo ?? '—'} {a.objeto_id?.slice(0, 8) ?? ''}</td>
										<td class="px-3 py-2 text-ink-700">{a.ip ?? '—'}</td>
										<td class="px-3 py-2 text-ink-600">{formatoFechaSeguro(a.created_at)}</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
					<ul class="flex flex-col gap-3 md:hidden">
						{#each auditoria as a (a.id)}
							<li>
								<button
									type="button"
									class="w-full border border-ink-200 bg-paper-raised px-4 py-3 text-left"
									onclick={() => (detalleId = a.id)}
								>
									<p class="text-body font-medium text-ink-900">{a.accion}</p>
									<p class="text-caption text-ink-600">{formatoFechaSeguro(a.created_at)} · {a.ip ?? 'sin IP'}</p>
								</button>
							</li>
						{/each}
					</ul>
				</EstadoVista>
			{/if}

			<!-- BI+BC+BD: conteo, paginación y filas por página -->
			<div class="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
				<p class="text-caption text-ink-600" role="status">
					{rangoMostrado(offset, pestana === 'usuarios' ? visibles.length : pestana === 'reportes' ? grupos.length : auditoria.length)}{hayMas ? '…' : ''}
				</p>
				<nav aria-label="Paginación" class="flex items-center gap-1">
					<Button variant="secondary" size="sm" disabled={pagina === 1 || cargando} onclick={() => { pagina = 1; cargar(); }}>«</Button>
					<Button variant="secondary" size="sm" aria-label="Página anterior" disabled={pagina === 1 || cargando} onclick={() => { pagina = Math.max(1, pagina - 1); cargar(); }}> <Icono nombre="ChevronLeft" /></Button>
					{#if pagina > 1}
						<Button variant="secondary" size="sm" disabled={cargando} onclick={() => { pagina = pagina - 1; cargar(); }}>{pagina - 1}</Button>
					{/if}
					<span aria-current="page" class="bg-ink-900 px-2.5 py-1 text-caption text-paper">{pagina}</span>
					{#if hayMas}
						<Button variant="secondary" size="sm" disabled={cargando} onclick={() => { pagina = pagina + 1; cargar(); }}>{pagina + 1}</Button>
					{/if}
					<Button variant="secondary" size="sm" aria-label="Página siguiente" disabled={!hayMas || cargando} onclick={() => { pagina = pagina + 1; cargar(); }}> <Icono nombre="ChevronRight" /></Button>
				</nav>
				<label class="flex items-center gap-2 text-caption text-ink-600">
					Filas
					<select
						bind:value={porPagina}
						onchange={() => {
							pagina = 1;
							cargar();
						}}
						class="border border-ink-300 bg-paper px-2 py-1 text-body text-ink-900"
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
			<aside
				class="fixed inset-0 z-hoja overflow-y-auto border border-ink-200 bg-paper-raised px-5 py-4 lg:static lg:z-auto lg:w-[400px] lg:shrink-0"
				aria-label="Detalle"
			>
				<div class="mb-3 flex items-center justify-between">
					<h2 class="font-display text-lg font-semibold text-ink-900">Detalle</h2>
					<button type="button" class="text-caption underline hover:text-brand" onclick={() => (detalleId = null)}>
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
						<div class="flex justify-between"><dt>Alta</dt><dd>{formatoFechaSeguro(u.created_at)}</dd></div>
					</dl>
					<div class="mt-4 flex flex-col gap-2">
						<Button variant="secondary" size="sm" onclick={() => accionUsuario(u, 'rol')}>
							{u.role === 'admin' ? 'Pasar a user' : 'Cambiar rol a admin'}
						</Button>
						{#if u.deleted}
							<Button variant="secondary" size="sm" onclick={() => accionUsuario(u, 'restaurar')}>Restaurar</Button>
						{:else}
							<Button variant="danger" size="sm" onclick={() => accionUsuario(u, 'baja')}>Dar de baja</Button>
						{/if}
					</div>
				{:else if detalleGrupo}
					{@const g = detalleGrupo}
					<p class="text-body font-medium text-ink-900">{g.objeto_tipo} · {g.n_reportes} reportes</p>
					<p class="text-caption text-ink-600">Motivos: {g.motivos.join(', ')}</p>
					<p class="text-caption text-ink-600">
						Autor: {g.autor_id ?? '—'} · previos: {g.historial.reportes_previos}{g.historial
							.suspendido_hasta
							? ` · suspendido hasta ${g.historial.suspendido_hasta}`
							: ''}
					</p>
					<ul class="mt-3 flex flex-col gap-2">
						{#each g.reportes as r, i (i)}
							<li class="border border-ink-200 px-3 py-2 text-caption text-ink-700">
								{r.motivo}{r.detalle ? ` — ${r.detalle}` : ''}{r.createdAt ? ` · ${formatoFechaSeguro(r.createdAt)}` : ''}
							</li>
						{/each}
					</ul>
					<div class="mt-4 flex flex-col gap-2">
						<Button variant="secondary" size="sm" onclick={() => g && accionReporte(g, 'descartar')}>Descartar</Button>
						<Button variant="secondary" size="sm" onclick={() => g && accionReporte(g, 'ocultar')}>Ocultar contenido</Button>
						<Button variant="secondary" size="sm" onclick={() => g && accionReporte(g, 'advertir')}>Advertir</Button>
						<Button variant="danger" size="sm" onclick={() => g && accionReporte(g, 'suspender')}>Suspender</Button>
					</div>
				{:else if detalleAuditoria}
					{@const a = detalleAuditoria}
					<p class="text-body font-medium text-ink-900">{a.accion}</p>
					<dl class="mt-3 flex flex-col gap-1 text-body text-ink-700">
						<div class="flex justify-between"><dt>Actor</dt><dd>{a.actor_id ?? '—'}</dd></div>
						<div class="flex justify-between"><dt>Objeto</dt><dd>{a.objeto_tipo ?? '—'} {a.objeto_id ?? ''}</dd></div>
						<div class="flex justify-between"><dt>IP</dt><dd>{a.ip ?? '—'}</dd></div>
						<div class="flex justify-between"><dt>Fecha</dt><dd>{formatoFechaSeguro(a.created_at)}</dd></div>
					</dl>
					{#if a.detalle}
						<pre class="mt-3 overflow-x-auto border border-ink-200 bg-paper px-3 py-2 text-caption text-ink-700">{JSON.stringify(a.detalle, null, 2)}</pre>
					{/if}
				{/if}
			</aside>
		{/if}
	</div>
</main>

<!-- Modal de acción destructiva con motivo obligatorio -->
<Modal open={modal !== null} title={modal?.titulo ?? ''} onclose={() => (modal = null)}>
	<p class="text-body text-ink-700">{modal?.consecuencia}</p>
	<p class="mt-2 text-caption text-ink-600">Se registra en la auditoría como {actorAuditoria}.</p>
	{#if modal?.muestraDias}
		<label class="mt-3 flex flex-col gap-1 text-caption text-ink-600">
			Días de suspensión
			<input type="number" bind:value={dias} min="1" max="365" class="border border-ink-300 bg-paper px-3 py-1.5 text-body text-ink-900" />
		</label>
	{/if}
	{#if modal?.pideMotivo}
		<label class="mt-3 flex flex-col gap-1 text-caption text-ink-600">
			Motivo (obligatorio)
			<input
				bind:value={motivo}
				maxlength="200"
				placeholder="Por qué se actúa"
				class="border border-ink-300 bg-paper px-3 py-1.5 text-body text-ink-900"
			/>
		</label>
	{/if}
	{#if errorModal}
		<p class="mt-2 text-caption text-red-700" role="alert">{errorModal}</p>
	{/if}
	{#snippet pie()}
		<Button variant="secondary" size="sm" onclick={() => (modal = null)}>Cancelar</Button>
		<Button variant={modal?.danger ? 'danger' : 'brand'} size="sm" loading={actuando} onclick={() => confirmarModal()}>
			{modal?.okLabel}
		</Button>
	{/snippet}
</Modal>

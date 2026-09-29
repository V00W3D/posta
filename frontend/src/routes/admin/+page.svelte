<script lang="ts">
	/**
	 * @component Page
	 * @description Panel de administración — tabla de usuarios con paginado
	 *              simple, cambio de rol y baja lógica. Sin sesión muestra
	 *              aviso + link a /login sin llamar a la API; con sesión pero
	 *              sin rol el backend responde 403 y se muestra "sin permiso".
	 *              (El 401 de token vencido lo maneja http con logout y
	 *              redirect global a /login; no se duplica acá.)
	 */

	import { onMount } from 'svelte';
	import { adminApi, type AdminUserRow, type AdminRole, type Reporte } from '$lib/features/admin/api';
	import { session } from '$lib/stores/session.svelte';
	import { confirmDialog } from '$lib/design-system/primitives/confirm.svelte';
	import { createAction } from '$lib/core/async.svelte';
	import { ApiError } from '$lib/core/http';
	import { formatoFechaSeguro } from '$lib/utils/format';
	import { fechaPortada } from '$lib/utils/format';
	import Masthead from '$lib/features/postas/Masthead.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import ErrorBanner from '$lib/design-system/primitives/ErrorBanner.svelte';
	import Skeleton from '$lib/design-system/primitives/Skeleton.svelte';

	const LIMITE = 20;

	const fecha = fechaPortada();
	let usuarios = $state<AdminUserRow[]>([]);
	let cargando = $state(false);
	let error = $state<string | null>(null);
	let sinPermiso = $state(false);
	let offset = $state(0);
	let hayMas = $state(false);
	let q = $state('');
	let filtroRol = $state<'' | 'admin' | 'user'>('');
	let filtroEstado = $state<'' | 'activo' | 'baja'>('');
	let reportes = $state<Reporte[]>([]);
	let cargandoReportes = $state(false);
	let errorReportes = $state<string | null>(null);

	// Propósito: lista una página; 403 marca sin-permiso en vez de banner genérico.
	async function cargar() {
		if (!session.autenticado) return;
		cargando = true;
		error = null;
		sinPermiso = false;
		try {
			const filas = await adminApi.listar(LIMITE, offset, {
				...(q.trim() ? { q: q.trim() } : {}),
				...(filtroRol ? { rol: filtroRol } : {}),
				...(filtroEstado ? { estado: filtroEstado } : {})
			});
			usuarios = filas;
			hayMas = filas.length === LIMITE;
		} catch (e) {
			if (e instanceof ApiError && e.status === 403) sinPermiso = true;
			else error = e instanceof Error ? e.message : 'Error inesperado';
		} finally {
			cargando = false;
		}
	}

	const cambiarRol = createAction((id: string, role: AdminRole) => adminApi.cambiarRol(id, role), {
		ok: 'Rol actualizado',
		fallback: 'Error al cambiar el rol',
		onDone: () => cargar()
	});

	const darDeBaja = createAction((id: string) => adminApi.darDeBaja(id), {
		ok: 'Usuario dado de baja',
		fallback: 'Error al dar de baja',
		onDone: () => cargar()
	});

	const restaurar = createAction((id: string) => adminApi.restaurar(id), {
		ok: 'Usuario restaurado',
		fallback: 'Error al restaurar',
		onDone: () => cargar()
	});

	// Propósito: lista reportes pendientes; error propio sin pisar la tabla de users.
	async function cargarReportes() {
		if (!session.autenticado) return;
		cargandoReportes = true;
		errorReportes = null;
		try {
			const pagina = await adminApi.listarReportes(LIMITE, 0);
			reportes = pagina.items.filter((r) => r.estado === 'pendiente');
		} catch (e) {
			if (!(e instanceof ApiError && e.status === 403))
				errorReportes = e instanceof Error ? e.message : 'Error inesperado';
		} finally {
			cargandoReportes = false;
		}
	}

	const resolverReporte = createAction(
		(id: string, estado: 'revisado' | 'descartado') => adminApi.resolverReporte(id, estado),
		{
			ok: 'Reporte actualizado',
			fallback: 'Error al actualizar el reporte',
			onDone: () => cargarReportes()
		}
	);

	// Propósito: pide confirmación antes de cambiar el rol (admin <-> user).
	async function pedirCambioRol(u: AdminUserRow) {
		const nuevo: AdminRole = u.role === 'admin' ? 'user' : 'admin';
		let ok = false;
		try {
			ok = await confirmDialog.request({
				title: 'Cambiar rol',
				message: `¿Pasar a «${u.username}» a rol ${nuevo}?`,
				okLabel: `Pasar a ${nuevo}`
			});
		} catch {
			return;
		}
		if (ok) cambiarRol.run(u.id, nuevo);
	}

	// Propósito: pide confirmación danger antes de la baja lógica.
	async function pedirBaja(u: AdminUserRow) {
		let ok = false;
		try {
			ok = await confirmDialog.request({
				title: 'Dar de baja',
				message: `¿Dar de baja a «${u.username}»? No va a poder entrar más.`,
				okLabel: 'Dar de baja',
				danger: true
			});
		} catch {
			return;
		}
		if (ok) darDeBaja.run(u.id);
	}

	// Propósito: pide confirmación antes de restaurar una baja.
	async function pedirRestaurar(u: AdminUserRow) {
		let ok = false;
		try {
			ok = await confirmDialog.request({
				title: 'Restaurar',
				message: `¿Restaurar a «${u.username}»? Vuelve a entrar y recupera su caja.`,
				okLabel: 'Restaurar'
			});
		} catch {
			return;
		}
		if (ok) restaurar.run(u.id);
	}

	// Propósito: aplica buscador/filtros desde la primera página.
	function buscar() {
		offset = 0;
		cargar();
	}

	onMount(() => {
		cargar();
		cargarReportes();
	});
</script>

<svelte:head><title>Administración — Posta</title></svelte:head>

<Masthead {fecha} />

<main class="mx-auto max-w-5xl px-4 py-8">
	<h2 class="font-display text-2xl font-semibold text-ink-900">Administración</h2>
	<p class="mt-1 text-caption text-ink-600">Users y roles de Posta.</p>
	<p class="mt-1 text-caption text-ink-600"><a href="/admin/auditoria" class="underline hover:text-brand">Ver auditoría</a> · <a href="/admin/moderacion" class="underline hover:text-brand">Ver moderación</a></p>

	{#if !session.autenticado}
		<div class="mt-6 flex flex-col gap-3 border border-ink-200 bg-paper-raised px-5 py-6">
			<p class="text-body text-ink-700">
				Entrá con una cuenta de administración para ver esta página.
			</p>
			<a href="/login" class="text-caption underline hover:text-brand">Ir a Entrar</a>
		</div>
	{:else if sinPermiso}
		<div class="mt-6 flex flex-col gap-3 border border-ink-200 bg-paper-raised px-5 py-6">
			<p class="text-body text-ink-700">Tu cuenta no tiene permiso de administración.</p>
			<a href="/mapa" class="text-caption underline hover:text-brand">Volver al mundo</a>
		</div>
	{:else if cargando && usuarios.length === 0}
		<div class="mt-6 flex flex-col gap-3">
			{#each Array(5) as _}
				<Skeleton variant="rect" height="2.5rem" />
			{/each}
		</div>
	{:else}
		{#if error}
			<div class="mt-6 flex flex-col gap-3">
				<ErrorBanner message={error} />
				<div><Button variant="secondary" size="sm" onclick={() => cargar()}>Reintentá</Button></div>
			</div>
		{/if}
		<div class="mt-6 flex flex-col gap-3 sm:flex-row sm:items-end">
			<label class="flex flex-1 flex-col gap-1 text-caption text-ink-600">
				Buscar por usuario o correo
				<input
					type="search"
					bind:value={q}
					placeholder="nombre o correo…"
					class="border border-ink-300 bg-paper px-3 py-1.5 text-body text-ink-900"
					onkeydown={(e) => {
						if (e.key === 'Enter') buscar();
					}}
				/>
			</label>
			<label class="flex flex-col gap-1 text-caption text-ink-600">
				Rol
				<select bind:value={filtroRol} class="border border-ink-300 bg-paper px-3 py-1.5 text-body text-ink-900">
					<option value="">Todos</option>
					<option value="admin">admin</option>
					<option value="user">user</option>
				</select>
			</label>
			<label class="flex flex-col gap-1 text-caption text-ink-600">
				Estado
				<select bind:value={filtroEstado} class="border border-ink-300 bg-paper px-3 py-1.5 text-body text-ink-900">
					<option value="">Activos</option>
					<option value="activo">Activos</option>
					<option value="baja">Dados de baja</option>
				</select>
			</label>
			<Button variant="secondary" size="sm" onclick={() => buscar()}>Buscar</Button>
		</div>
		<div class="mt-6 overflow-x-auto border border-ink-200 bg-paper-raised">
			<table class="w-full border-collapse text-left text-body">
				<thead>
					<tr class="border-b border-ink-300 text-caption text-ink-600">
						<th class="px-4 py-2 font-medium">Usuario</th>
						<th class="px-4 py-2 font-medium">Correo</th>
						<th class="px-4 py-2 font-medium">Rol</th>
						<th class="px-4 py-2 font-medium">Tipo</th>
						<th class="px-4 py-2 font-medium">Creado</th>
						<th class="px-4 py-2 font-medium"><span class="sr-only">Acciones</span></th>
					</tr>
				</thead>
				<tbody>
					{#each usuarios as u (u.id)}
						<tr class="border-b border-ink-200 last:border-0">
							<td class="px-4 py-2 text-ink-900">{u.username}</td>
							<td class="px-4 py-2 text-ink-700">{u.email}</td>
							<td class="px-4 py-2 text-ink-700">{u.role}</td>
							<td class="px-4 py-2 text-ink-700">{u.tipo_cuenta ?? '—'}</td>
							<td class="px-4 py-2 text-ink-600">{formatoFechaSeguro(u.created_at)}</td>
							<td class="px-4 py-2">
								<div class="flex justify-end gap-2">
									<Button
										variant="secondary"
										size="sm"
										loading={cambiarRol.pending}
										onclick={() => pedirCambioRol(u)}
									>
										{u.role === 'admin' ? 'Pasar a user' : 'Pasar a admin'}
									</Button>
									{#if u.deleted}
										<Button
											variant="secondary"
											size="sm"
											loading={restaurar.pending}
											onclick={() => pedirRestaurar(u)}
										>
											Restaurar
										</Button>
									{:else}
										<Button
											variant="danger"
											size="sm"
											loading={darDeBaja.pending}
											onclick={() => pedirBaja(u)}
										>
											Dar de baja
										</Button>
									{/if}
								</div>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
			{#if usuarios.length === 0 && !error}
				<p class="px-4 py-6 text-center text-body text-ink-600">Todavía no hay usuarios.</p>
			{/if}
		</div>
		<div class="mt-4 flex items-center justify-between">
			<Button
				variant="secondary"
				size="sm"
				disabled={offset === 0 || cargando}
				onclick={() => {
					offset = Math.max(0, offset - LIMITE);
					cargar();
				}}
			>
				Anterior
			</Button>
			<p class="text-caption text-ink-600" role="status">Mostrando desde el {offset + 1}</p>
			<Button
				variant="secondary"
				size="sm"
				disabled={!hayMas || cargando}
				onclick={() => {
					offset = offset + LIMITE;
					cargar();
				}}
			>
				Siguiente
			</Button>
		</div>
		<section aria-label="Reportes pendientes" class="mt-10">
			<h3 class="font-display text-xl font-semibold text-ink-900">Reportes</h3>
			<p class="mt-1 text-caption text-ink-600">Pendientes de revisión.</p>
			{#if cargandoReportes && reportes.length === 0}
				<div class="mt-4 flex flex-col gap-3">
					{#each Array(3) as _}
						<Skeleton variant="rect" height="2.5rem" />
					{/each}
				</div>
			{:else if errorReportes}
				<div class="mt-4 flex flex-col gap-3">
					<ErrorBanner message={errorReportes} />
					<div><Button variant="secondary" size="sm" onclick={() => cargarReportes()}>Reintentá</Button></div>
				</div>
			{:else if reportes.length === 0}
				<p class="mt-4 border border-dashed border-ink-300 bg-paper-raised px-4 py-6 text-center text-body text-ink-600">
					No hay reportes pendientes.
				</p>
			{:else}
				<div class="mt-4 overflow-x-auto border border-ink-200 bg-paper-raised">
					<table class="w-full border-collapse text-left text-body">
						<thead>
							<tr class="border-b border-ink-300 text-caption text-ink-600">
								<th class="px-4 py-2 font-medium">Posta</th>
								<th class="px-4 py-2 font-medium">Reportero</th>
								<th class="px-4 py-2 font-medium">Motivo</th>
								<th class="px-4 py-2 font-medium">Fecha</th>
								<th class="px-4 py-2 font-medium"><span class="sr-only">Acciones</span></th>
							</tr>
						</thead>
						<tbody>
							{#each reportes as r (r.id)}
								<tr class="border-b border-ink-200 last:border-0">
									<td class="px-4 py-2 text-ink-900">
										<a href={`/postas/${r.posta_id}`} class="underline hover:text-brand">{r.posta_titulo}</a>
									</td>
									<td class="px-4 py-2 text-ink-700">{r.reporter_username}</td>
									<td class="px-4 py-2 text-ink-700">{r.motivo}</td>
									<td class="px-4 py-2 text-ink-600">{formatoFechaSeguro(r.created_at)}</td>
									<td class="px-4 py-2">
										<div class="flex justify-end gap-2">
											<Button
												variant="secondary"
												size="sm"
												loading={resolverReporte.pending}
												onclick={() => resolverReporte.run(r.id, 'revisado')}
											>
												Revisado
											</Button>
											<Button
												variant="secondary"
												size="sm"
												loading={resolverReporte.pending}
												onclick={() => resolverReporte.run(r.id, 'descartado')}
											>
												Descartado
											</Button>
										</div>
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{/if}
		</section>
	{/if}
</main>

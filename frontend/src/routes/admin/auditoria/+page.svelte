<script lang="ts">
	/**
	 * @component Page
	 * @description Auditoría de acciones administrativas — lista paginada con
	 *              filtros por acción, actor y fecha. Sin sesión muestra aviso;
	 *              sin rol el backend responde 403 y se muestra "sin permiso".
	 */

	import { onMount } from 'svelte';
	import { adminApi, type AuditoriaRow } from '$lib/features/admin/api';
	import { session } from '$lib/stores/session.svelte';
	import { ApiError } from '$lib/core/http';
	import { formatoFechaSeguro } from '$lib/utils/format';
	import { fechaPortada } from '$lib/utils/format';
	import Masthead from '$lib/features/postas/Masthead.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import ErrorBanner from '$lib/design-system/primitives/ErrorBanner.svelte';
	import Skeleton from '$lib/design-system/primitives/Skeleton.svelte';

	const LIMITE = 20;

	const fecha = fechaPortada();
	let filas = $state<AuditoriaRow[]>([]);
	let cargando = $state(false);
	let error = $state<string | null>(null);
	let sinPermiso = $state(false);
	let offset = $state(0);
	let hayMas = $state(false);
	let filtroAccion = $state('');
	let filtroActor = $state('');
	let filtroDesde = $state('');
	let filtroHasta = $state('');

	// Propósito: lista una página con los filtros; 403 marca sin-permiso.
	async function cargar() {
		if (!session.autenticado) return;
		cargando = true;
		error = null;
		sinPermiso = false;
		try {
			filas = await adminApi.listarAuditoria(LIMITE, offset, {
				...(filtroAccion.trim() ? { accion: filtroAccion.trim() } : {}),
				...(filtroActor.trim() ? { actor: filtroActor.trim() } : {}),
				...(filtroDesde ? { desde: filtroDesde } : {}),
				...(filtroHasta ? { hasta: filtroHasta } : {})
			});
			hayMas = filas.length === LIMITE;
		} catch (e) {
			if (e instanceof ApiError && e.status === 403) sinPermiso = true;
			else error = e instanceof Error ? e.message : 'Error inesperado';
		} finally {
			cargando = false;
		}
	}

	// Propósito: aplica filtros desde la primera página.
	function buscar() {
		offset = 0;
		cargar();
	}

	onMount(() => {
		cargar();
	});
</script>

<svelte:head><title>Auditoría — Posta</title></svelte:head>

<Masthead {fecha} />

<main class="mx-auto max-w-5xl px-4 py-8">
	<h2 class="font-display text-2xl font-semibold text-ink-900">Auditoría</h2>
	<p class="mt-1 text-caption text-ink-600">Quién hizo qué, sobre quién, cuándo y desde qué IP.</p>
	<p class="mt-1 text-caption text-ink-600"><a href="/admin" class="underline hover:text-brand">Volver a Administración</a></p>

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
	{:else if cargando && filas.length === 0}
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
				Acción
				<input
					type="text"
					bind:value={filtroAccion}
					placeholder="rol_cambiado…"
					class="border border-ink-300 bg-paper px-3 py-1.5 text-body text-ink-900"
					onkeydown={(e) => {
						if (e.key === 'Enter') buscar();
					}}
				/>
			</label>
			<label class="flex flex-1 flex-col gap-1 text-caption text-ink-600">
				Actor (id)
				<input
					type="text"
					bind:value={filtroActor}
					placeholder="uuid del admin…"
					class="border border-ink-300 bg-paper px-3 py-1.5 text-body text-ink-900"
					onkeydown={(e) => {
						if (e.key === 'Enter') buscar();
					}}
				/>
			</label>
			<label class="flex flex-col gap-1 text-caption text-ink-600">
				Desde
				<input
					type="date"
					bind:value={filtroDesde}
					class="border border-ink-300 bg-paper px-3 py-1.5 text-body text-ink-900"
				/>
			</label>
			<label class="flex flex-col gap-1 text-caption text-ink-600">
				Hasta
				<input
					type="date"
					bind:value={filtroHasta}
					class="border border-ink-300 bg-paper px-3 py-1.5 text-body text-ink-900"
				/>
			</label>
			<Button variant="secondary" size="sm" onclick={() => buscar()}>Buscar</Button>
		</div>
		<div class="mt-6 overflow-x-auto border border-ink-200 bg-paper-raised">
			<table class="w-full border-collapse text-left text-body">
				<thead>
					<tr class="border-b border-ink-300 text-caption text-ink-600">
						<th class="px-4 py-2 font-medium">Acción</th>
						<th class="px-4 py-2 font-medium">Objeto</th>
						<th class="px-4 py-2 font-medium">Actor</th>
						<th class="px-4 py-2 font-medium">IP</th>
						<th class="px-4 py-2 font-medium">Fecha</th>
					</tr>
				</thead>
				<tbody>
					{#each filas as f (f.id)}
						<tr class="border-b border-ink-200 last:border-0">
							<td class="px-4 py-2 text-ink-900">{f.accion}</td>
							<td class="px-4 py-2 text-ink-700">{f.objeto_tipo ?? '—'} {f.objeto_id ?? ''}</td>
							<td class="px-4 py-2 text-ink-700">{f.actor_id ?? '—'}</td>
							<td class="px-4 py-2 text-ink-700">{f.ip ?? '—'}</td>
							<td class="px-4 py-2 text-ink-600">{formatoFechaSeguro(f.created_at)}</td>
						</tr>
					{/each}
				</tbody>
			</table>
			{#if filas.length === 0 && !error}
				<p class="px-4 py-6 text-center text-body text-ink-600">Todavía no hay registros.</p>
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
	{/if}
</main>

<script lang="ts">
	/**
	 * @component Page
	 * @description Cola de moderación — reportes pendientes agrupados por
	 *              objeto con historial del autor y acciones (descartar,
	 *              ocultar, restaurar, advertir, suspender, baja). Solo admin:
	 *              sin sesión muestra aviso + link a /login; con rol común el
	 *              backend responde 403 y se muestra "sin permiso".
	 */

	import { onMount } from 'svelte';
	import { adminApi, type AccionModeracion, type GrupoModeracion } from '$lib/features/admin/api';
	import { session } from '$lib/stores/session.svelte';
	import { confirmDialog } from '$lib/design-system/primitives/confirm.svelte';
	import { ApiError } from '$lib/core/http';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import ErrorBanner from '$lib/design-system/primitives/ErrorBanner.svelte';
	import EstadoVista from '$lib/design-system/primitives/EstadoVista.svelte';
	import Masthead from '$lib/features/postas/Masthead.svelte';
	import { fechaPortada } from '$lib/utils/format';

	const fecha = fechaPortada();

	let grupos = $state<GrupoModeracion[]>([]);
	let cargando = $state(false);
	let error = $state<string | null>(null);
	let sinPermiso = $state(false);
	let accionando = $state<string | null>(null);
	let motivo = $state('');
	let dias = $state(7);

	const ACCIONES: { id: AccionModeracion; etiqueta: string; pideMotivo: boolean }[] = [
		{ id: 'descartar', etiqueta: 'Descartar', pideMotivo: false },
		{ id: 'ocultar', etiqueta: 'Ocultar', pideMotivo: false },
		{ id: 'restaurar', etiqueta: 'Restaurar', pideMotivo: false },
		{ id: 'advertir', etiqueta: 'Advertir', pideMotivo: true },
		{ id: 'suspender', etiqueta: 'Suspender', pideMotivo: true },
		{ id: 'baja', etiqueta: 'Dar de baja', pideMotivo: true }
	];

	async function cargar() {
		if (!session.autenticado) return;
		cargando = true;
		error = null;
		sinPermiso = false;
		try {
			grupos = await adminApi.colaModeracion();
		} catch (e) {
			if (e instanceof ApiError && e.status === 403) sinPermiso = true;
			else error = e instanceof Error ? e.message : 'No se pudo cargar la cola';
		} finally {
			cargando = false;
		}
	}

	async function actuar(g: GrupoModeracion, accion: AccionModeracion) {
		const pide = ACCIONES.find((a) => a.id === accion)?.pideMotivo;
		if (pide && !motivo.trim()) {
			error = 'Escribí el motivo antes de actuar';
			return;
		}
		const ok = await confirmDialog.request({
			title: `${accion} — ${g.objeto_tipo}`,
			message: `Se cierran los ${g.n_reportes} reportes de este objeto. ¿Seguís?`,
			okLabel: 'Sí, actuar'
		});
		if (!ok) return;
		accionando = `${g.objeto_tipo}:${g.objeto_id}:${accion}`;
		try {
			await adminApi.actuarModeracion({
				objeto_tipo: g.objeto_tipo,
				objeto_id: g.objeto_id,
				accion,
				motivo: motivo.trim() || undefined,
				dias: accion === 'suspender' ? dias : undefined
			});
			motivo = '';
			await cargar();
		} catch (e) {
			error = e instanceof Error ? e.message : 'No se pudo aplicar la acción';
		} finally {
			accionando = null;
		}
	}

	onMount(cargar);
</script>

<Masthead {fecha} />

<main class="mx-auto max-w-3xl px-4 py-6">
	<div class="mb-4 flex items-baseline justify-between">
		<h1 class="text-xl font-bold">Moderación</h1>
		<a class="text-sm underline" href="/admin">Usuarios</a>
	</div>

	{#if !session.autenticado}
		<p>Tenés que <a class="underline" href="/login?redirect=/admin/moderacion">iniciar sesión</a>.</p>
	{:else if sinPermiso}
		<p>Solo el admin ve esta cola.</p>
	{:else if cargando}
		<EstadoVista cargando={true} error={null} vacio={false} tituloVacio="" textoVacio="">
			<span></span>
		</EstadoVista>
	{:else}
		{#if error}
			<ErrorBanner message={error} />
			<div><Button variant="secondary" size="sm" onclick={() => cargar()}>Reintentá</Button></div>
		{/if}
		<label class="mb-2 block text-sm">
			Motivo (obligatorio para advertir, suspender y baja)
			<input
				class="mt-1 w-full rounded border px-2 py-1"
				bind:value={motivo}
				placeholder="Por qué se actúa"
				maxlength="200"
			/>
		</label>
		<label class="mb-4 block text-sm">
			Días de suspensión
			<input class="mt-1 w-24 rounded border px-2 py-1" type="number" bind:value={dias} min="1" max="365" />
		</label>
		{#if grupos.length === 0}
			<p class="text-sm">No hay reportes pendientes. Buen momento.</p>
		{/if}
		<ul class="space-y-4">
			{#each grupos as g (g.objeto_tipo + ':' + g.objeto_id)}
				<li class="rounded border p-3">
					<p class="text-sm font-semibold">
						{g.objeto_tipo} · {g.n_reportes} reporte{g.n_reportes === 1 ? '' : 's'}
					</p>
					<p class="text-xs">Motivos: {g.motivos.join(', ')}</p>
					<p class="text-xs">
						Autor: {g.autor_id ?? '—'} · previos: {g.historial.reportes_previos}{g.historial
							.suspendido_hasta
							? ` · suspendido hasta ${g.historial.suspendido_hasta}`
							: ''}
					</p>
					<div class="mt-2 flex flex-wrap gap-2">
						{#each ACCIONES as a (a.id)}
							<Button
								disabled={accionando !== null}
								onclick={() => actuar(g, a.id)}
							>
								{accionando === `${g.objeto_tipo}:${g.objeto_id}:${a.id}` ? 'Actuando…' : a.etiqueta}
							</Button>
						{/each}
					</div>
				</li>
			{/each}
		</ul>
	{/if}
</main>

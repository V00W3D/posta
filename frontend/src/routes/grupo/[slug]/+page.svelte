<script lang="ts">
	/**
	 * @component GrupoPage
	 * @description Página pública del grupo: reusa la vista de perfil
	 *              (nombre visible, foto, bio, atributos visibles y parcela).
	 *              404 honesto si no existe o fue dado de baja.
	 */
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { worldApi } from '$lib/features/world/api';
	import { session } from '$lib/stores/session.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Skeleton from '$lib/design-system/primitives/Skeleton.svelte';
	import PerfilVista from '$lib/features/world/PerfilVista.svelte';
	import SubirFoto from '$lib/features/medios/SubirFoto.svelte';
	import ReportarModal from '$lib/features/postas/ReportarModal.svelte';

	let slug = $derived(page.params.slug ?? '');
	let grupo = $state<Awaited<ReturnType<typeof worldApi.grupoDe>> | null>(null);
	let modalReporte = $state(false);
	let reportarRef = $state<{ abrir: () => void } | null>(null);
	let cargando = $state(true);
	let noExiste = $state(false);
	let falloRed = $state(false);
	let membresia = $state<{ rol: string; estado: string } | null>(null);
	let miembros = $state<Array<{ username: string; rol: string; estado: string }>>([]);
	let gestionando = $state(false);
	let invitarNombre = $state('');
	let transferirNombre = $state('');
	let accionando = $state(false);
	let fotoGrupo = $state('');

	async function cargar() {
		cargando = true;
		noExiste = false;
		falloRed = false;
		try {
			grupo = await worldApi.grupoDe(slug);
		} catch (e) {
			grupo = null;
			if (e instanceof Error && 'status' in e && (e as { status: number }).status === 404)
				noExiste = true;
			else falloRed = true;
		} finally {
			cargando = false;
		}
		if (grupo && session.autenticado) await cargarMembresia();
		if (grupo) fotoGrupo = grupo.foto_url ?? '';
	}

	// Propósito: traer el vínculo propio y, si gestiona, la lista de miembros.
	async function cargarMembresia() {
		try {
			const r = await worldApi.membresiaDe(slug);
			membresia = r.membresia;
		} catch {
			membresia = null;
		}
		if (membresia?.estado === 'activo' && (membresia.rol === 'owner' || membresia.rol === 'admin')) {
			try {
				miembros = await worldApi.miembrosDe(slug);
			} catch {
				miembros = [];
			}
		}
	}

	async function correr(fn: () => Promise<unknown>, ok: string, mal: string) {
		accionando = true;
		try {
			await fn();
			toast.show('success', ok);
			await cargarMembresia();
		} catch {
			toast.show('error', mal);
		} finally {
			accionando = false;
		}
	}

	onMount(() => void cargar());
</script>

<svelte:head><title>Grupo {slug} — Posta</title></svelte:head>

<main class="mx-auto w-full max-w-xl px-3 py-4">
	<button type="button" class="cursor-pointer text-caption font-bold underline hover:text-brand" onclick={() => goto('/mapa')}>
		← Volver al mapa
	</button>
	{#if cargando}
		<div class="mt-3 flex flex-col gap-3" aria-busy="true">
			<Skeleton variant="rect" height="120px" />
		</div>
	{:else if falloRed}
		<div class="mt-3 rounded-md border border-ink-300 bg-paper-raised p-8 text-center">
			<p class="font-display text-lg font-bold text-ink-900">No se pudo cargar el grupo</p>
			<div class="mt-4 flex justify-center"><Button variant="brand" onclick={() => cargar()}>Reintentar</Button></div>
		</div>
	{:else if noExiste || !grupo}
		<div class="mt-3 rounded-md border border-ink-300 bg-paper-raised p-8 text-center">
			<p class="font-display text-lg font-bold text-ink-900">Acá no hay ningún grupo</p>
			<div class="mt-4 flex justify-center"><Button variant="brand" onclick={() => goto('/mapa')}>Recorrer el mapa</Button></div>
		</div>
	{:else}
		<PerfilVista
			titulo={grupo.nombre}
			subtitulo={grupo.slug}
			foto_url={grupo.foto_url}
			bio={grupo.bio}
			atributos={grupo.atributos}
			insignia="grupo"
		/>
		<section class="mt-3" aria-label="Membresía del grupo">
			{#if session.autenticado}
				<div class="mt-2 flex flex-wrap items-center gap-2">
					<button
						type="button"
						class="min-h-[44px] cursor-pointer px-2 text-caption font-bold underline hover:text-brand"
						onclick={() => reportarRef?.abrir()}
					>
						Reportar grupo
					</button>
				</div>
				<div class="mt-4 flex flex-wrap items-center gap-2">
					{#if !membresia}
						<Button variant="brand" disabled={accionando} onclick={() => correr(() => worldApi.solicitarGrupo(slug), 'Solicitud enviada', 'No se pudo enviar la solicitud')}>Unirme</Button>
					{:else if membresia.estado === 'solicitud'}
						<p class="text-caption text-ink-600">Solicitud pendiente de aprobación.</p>
					{:else if membresia.estado === 'invitado'}
						<Button variant="brand" disabled={accionando} onclick={() => correr(() => worldApi.aceptarInvitacion(slug), 'Bienvenidx al grupo', 'No se pudo aceptar')}>Aceptar invitación</Button>
					{:else if membresia.rol === 'owner' || membresia.rol === 'admin'}
						<Button variant="secondary" onclick={() => (gestionando = !gestionando)}>{gestionando ? 'Ocultar gestión' : 'Gestionar miembros'}</Button>
						<Button variant="ghost" disabled={accionando} onclick={() => correr(() => worldApi.salirGrupo(slug), 'Saliste del grupo', 'No se pudo salir')}>Salir</Button>
					{:else}
						<Button variant="ghost" disabled={accionando} onclick={() => correr(() => worldApi.salirGrupo(slug), 'Saliste del grupo', 'No se pudo salir')}>Salir</Button>
					{/if}
				</div>
				{#if gestionando && membresia?.estado === 'activo' && (membresia.rol === 'owner' || membresia.rol === 'admin')}
					<section class="mt-3 rounded-md border border-ink-300 bg-paper p-4" aria-label="Foto del grupo">
						<h3 class="font-display text-sm font-bold text-ink-900">Foto del grupo</h3>
						<div class="mt-2">
							<SubirFoto value={fotoGrupo} onchange={(u) => (fotoGrupo = u)} />
						</div>
						<div class="mt-2">
							<Button variant="secondary" disabled={accionando} onclick={() => correr(() => worldApi.fotoGrupo(slug, fotoGrupo).then(() => cargar()), 'Foto del grupo guardada', 'No se pudo guardar la foto')}>Guardar foto</Button>
						</div>
					</section>
					<section class="mt-3 rounded-md border border-ink-300 bg-paper p-4" aria-label="Gestionar miembros">
						<form class="flex gap-2" onsubmit={(e) => { e.preventDefault(); const n = invitarNombre.trim(); if (n) correr(() => worldApi.invitarA(slug, n).then(async () => { invitarNombre = ''; miembros = await worldApi.miembrosDe(slug); }), 'Invitación enviada', 'No se pudo invitar'); }}>
							<label class="sr-only" for="invitar-nombre">Nombre de usuarix a invitar</label>
							<input id="invitar-nombre" class="min-w-0 flex-1 rounded-md border border-ink-300 bg-paper-raised px-2 py-1 text-body" placeholder="usuarix a invitar" bind:value={invitarNombre} />
							<Button variant="secondary" disabled={accionando || !invitarNombre.trim()}>Invitar</Button>
						</form>
						<ul class="mt-3 flex flex-col gap-2">
							{#each miembros as m (m.username)}
								<li class="flex flex-wrap items-center gap-2 text-body">
									<span class="font-bold">{m.username}</span>
									<span class="text-caption text-ink-600">{m.rol} · {m.estado}</span>
									{#if m.estado !== 'activo'}
										<Button variant="secondary" disabled={accionando} onclick={() => correr(() => worldApi.aceptarA(slug, m.username).then(async () => { miembros = await worldApi.miembrosDe(slug); }), 'Aceptadx', 'No se pudo aceptar')}>Aceptar</Button>
										<Button variant="ghost" disabled={accionando} onclick={() => correr(() => worldApi.rechazarA(slug, m.username).then(async () => { miembros = await worldApi.miembrosDe(slug); }), 'Rechazadx', 'No se pudo rechazar')}>Rechazar</Button>
									{:else if m.username !== session.username}
										{#if membresia.rol === 'owner'}
											<Button variant="ghost" disabled={accionando} onclick={() => correr(() => worldApi.rolDe(slug, m.username, m.rol === 'admin' ? 'miembro' : 'admin').then(async () => { miembros = await worldApi.miembrosDe(slug); }), 'Rol cambiado', 'No se pudo cambiar el rol')}>{m.rol === 'admin' ? 'Quitar admin' : 'Hacer admin'}</Button>
										{/if}
										<Button variant="ghost" disabled={accionando} onclick={() => correr(() => worldApi.quitarDe(slug, m.username).then(async () => { miembros = await worldApi.miembrosDe(slug); }), 'Miembro quitadx', 'No se pudo quitar')}>Quitar</Button>
									{/if}
								</li>
							{/each}
						</ul>
						{#if membresia.rol === 'owner'}
							<form class="mt-3 flex gap-2" onsubmit={(e) => { e.preventDefault(); const n = transferirNombre.trim(); if (n) correr(() => worldApi.transferirGrupo(slug, n), 'Propiedad transferida', 'No se pudo transferir'); }}>
								<label class="sr-only" for="transferir-nombre">Transferir propiedad a</label>
								<input id="transferir-nombre" class="min-w-0 flex-1 rounded-md border border-ink-300 bg-paper-raised px-2 py-1 text-body" placeholder="transferir propiedad a…" bind:value={transferirNombre} />
								<Button variant="secondary" disabled={accionando || !transferirNombre.trim()}>Transferir</Button>
							</form>
						{/if}
					</section>
				{/if}
			{/if}
		</section>
		{#if grupo && 'id' in grupo && typeof (grupo as { id?: unknown }).id === 'string'}
			<ReportarModal
				bind:this={reportarRef}
				bind:open={modalReporte}
				objetoTipo="grupo"
				objetoId={(grupo as { id: string }).id}
				titulo="Reportar grupo"
			/>
		{/if}
	{/if}
</main>

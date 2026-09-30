<script lang="ts">
	/**
	 * @component UserCasaPage
	 * @description Casa de un user desde el perfil público único: foto,
	 *              username, bio, atributos visibles y postas del autor.
	 *              404 honesto si no existe o está borrado.
	 */
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { worldApi, type PerfilPublico } from '$lib/features/world/api';
	import type { Posta } from '$lib/domain/posta';
	import FeedCard from '$lib/features/world/FeedCard.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import EstadoVista from '$lib/design-system/primitives/EstadoVista.svelte';
	import PerfilVista from '$lib/features/world/PerfilVista.svelte';
	import BotonSeguir from '$lib/features/world/BotonSeguir.svelte';
	import BotonBloquear from '$lib/features/world/BotonBloquear.svelte';
	import ListaRed from '$lib/features/world/ListaRed.svelte';
	import EditarPerfil from '$lib/features/world/EditarPerfil.svelte';
	import ReportarModal from '$lib/features/postas/ReportarModal.svelte';
	import { session } from '$lib/stores/session.svelte';

	let username = $derived(page.params.username ?? '');
	let perfil = $state<PerfilPublico | null>(null);
	let cargando = $state(true);
	let noExiste = $state(false);
	let falloRed = $state(false);
	let postas: Posta[] = $state([]);
	let cargandoPostas = $state(true);
	let modalReporte = $state(false);
	let reportarRef = $state<{ abrir: () => void } | null>(null);
	let esAjeno = $derived(
		perfil !== null &&
			session.autenticado &&
			session.username.toLowerCase() !== perfil.username.toLowerCase()
	);

	// Propósito: un solo perfilPublicoDe trae foto, bio y visibles; decide
	// 404 (no existe/borrado) vs reintento (red). Si falla, nada se muestra.
	async function cargarPerfil() {
		cargando = true;
		noExiste = false;
		falloRed = false;
		try {
			perfil = await worldApi.perfilDe(username);
		} catch (e) {
			perfil = null;
			if (e instanceof Error && 'status' in e && (e as { status: number }).status === 404)
				noExiste = true;
			else falloRed = true;
		} finally {
			cargando = false;
		}
	}

	// Propósito: las postas del autor salen de buscarPostas (?autor=) con
	// paginado del backend. Si falla, la casa igual se muestra.
	async function cargarPostas() {
		cargandoPostas = true;
		try {
			postas = await worldApi.feed(50, 0, { autor: username });
		} catch {
			postas = [];
		} finally {
			cargandoPostas = false;
		}
	}

	onMount(() => {
		void cargarPerfil().then(() => {
			if (perfil) void cargarPostas();
			else cargandoPostas = false;
		});
	});
</script>

<svelte:head><title>Casa de {username} — Posta</title></svelte:head>

<main class="mx-auto w-full max-w-xl px-3 py-4">
	<button
		type="button"
		class="cursor-pointer text-caption font-bold underline hover:text-brand"
		onclick={() => goto('/mapa')}
	>
		← Volver al mapa
	</button>

	<EstadoVista
		cargando={cargando}
		error={falloRed ? 'No se pudo cargar el perfil. Revisá tu conexión y probá de nuevo.' : null}
		vacio={noExiste || !perfil}
		tituloVacio="Acá no hay ninguna casa"
		textoVacio="Nadie publica con ese nombre en la ciudad. Revisá cómo está escrito o recorré el mapa para conocer a la gente."
		etiquetaAccionVacio="Recorrer el mapa"
		onaccionVacio={() => goto('/mapa')}
		onreintentar={() => cargarPerfil()}
	>
		{#if perfil}
		{#if perfil.privado}
			<EstadoVista
				cargando={false}
				error={null}
				vacio={false}
				tituloVacio=""
				textoVacio=""
				sinPermiso={true}
				textoSinPermiso="{perfil.username} decidió mostrar su casa solo a sus seguidores."
			>
				<span></span>
			</EstadoVista>
			<div class="mt-3 rounded-md border border-ink-300 bg-paper-raised p-8 text-center">
				<div class="mt-4 flex flex-col items-center gap-2">
					<BotonSeguir username={perfil.username} />
					<BotonBloquear username={perfil.username} />
				</div>
			</div>
		{:else}
			<PerfilVista
				titulo={perfil.username}
				foto_url={perfil.foto_url}
				bio={perfil.bio}
			atributos={perfil.atributos}
			insignia={perfil.tipo_cuenta}
			verificado={Boolean(perfil.email_verificado || perfil.telefono_verificado)}
		/>
		<div class="mt-3 flex flex-col gap-2">
			<BotonSeguir username={perfil.username} />
			<BotonBloquear username={perfil.username} />
			{#if esAjeno}
				{@const destino = perfil?.username ?? ''}
				<Button variant="ghost" onclick={() => goto(`/mensajes?para=${destino}`)}>Enviar mensaje</Button>
			{/if}
			{#if esAjeno}
				<button
					type="button"
					class="min-h-[44px] cursor-pointer self-start px-2 text-caption font-bold underline hover:text-brand"
					onclick={() => reportarRef?.abrir()}
				>
					Reportar perfil
				</button>
				<ReportarModal
					bind:this={reportarRef}
					bind:open={modalReporte}
					objetoTipo="perfil"
					objetoId={perfil.user_id}
					titulo="Reportar perfil"
				/>
			{/if}
		</div>
		<p class="mt-3 text-body text-ink-700" aria-live="polite">
			{#key `${perfil.n_seguidores ?? 0}-${perfil.n_seguidos ?? 0}`}
			<span class="dis07-rodillo">{perfil.n_seguidores ?? 0} seguidores · {perfil.n_seguidos ?? 0} seguidos</span>
			{/key}
		</p>
		<details class="mt-3 rounded-md border border-ink-300 bg-paper-raised p-3">
			<summary class="cursor-pointer text-body font-bold">Seguidores</summary>
			<div class="mt-2">
				<ListaRed username={perfil.username} lado="seguidores" />
			</div>
		</details>
		<details class="mt-2 rounded-md border border-ink-300 bg-paper-raised p-3">
			<summary class="cursor-pointer text-body font-bold">Seguidos</summary>
			<div class="mt-2">
				<ListaRed username={perfil.username} lado="seguidos" />
			</div>
		</details>
		{#if postas.length > 0}
			<p class="mt-3 text-body text-ink-700">
				Para hablarle, abrí una de sus postas y escribile en el chat de ahí.
			</p>
		{:else if !cargandoPostas}
			<p class="mt-3 text-body text-ink-700">
				Todavía no publicó postas: cuando publique una, vas a poder escribirle en su chat.
			</p>
		{/if}

		<h2 id="postas" class="mt-5 mb-2 font-display text-lg font-bold text-ink-900">
			Postas de {perfil.username}
		</h2>
		<EstadoVista
			cargando={cargandoPostas}
			error={null}
			vacio={postas.length === 0}
			tituloVacio="Sin postas todavía"
			textoVacio="{perfil.username} todavía no publicó nada."
		>
			<div class="flex flex-col gap-3">
				{#each postas as p (p.id)}
					<FeedCard posta={p} />
				{/each}
			</div>
		</EstadoVista>
		{#if perfil && session.autenticado && session.username.toLowerCase() === perfil.username.toLowerCase()}
			<div class="mt-5 flex flex-col gap-3">
				<a
					href="/sesiones"
					class="text-caption font-bold underline hover:text-brand"
				>
					Ver mis sesiones abiertas
				</a>
				<a href="/bloqueados" class="text-caption font-bold underline hover:text-brand">
					Ver mis bloqueados y silenciados
				</a>
				<EditarPerfil />
			</div>
		{/if}
		{/if}
		{/if}
	</EstadoVista>
</main>

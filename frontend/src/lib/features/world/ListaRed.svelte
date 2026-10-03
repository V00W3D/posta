<!--
  @component ListaRed
  @description Lista paginada de seguidores o seguidos: filas con avatar,
  bio y vínculo; buscador fijo que filtra lo cargado; esqueleto al cargar,
  candado ante lista privada ajena y vacío por pestaña.
-->
<script lang="ts">
	import { caida } from '$lib/voz/mensajes';
	import { worldApi, type RenglonRed } from '$lib/features/world/api';
	import { filtrarRed, textoBuscadorRed } from '$lib/features/world/red';
	import FilaRed from '$lib/features/world/FilaRed.svelte';
	import EstadoVista from '$lib/design-system/primitives/EstadoVista.svelte';
	import ListaInfinita from '$lib/design-system/primitives/ListaInfinita.svelte';
	import { session } from '$lib/stores/session.svelte';
	import { untrack } from 'svelte';
	import { PAGINACION_LIMITS } from 'posta-shared';

	type Props = {
		username: string;
		lado: 'seguidores' | 'seguidos';
	};

	let { username, lado }: Props = $props();
	let filas = $state<RenglonRed[]>([]);
	let cargando = $state(true);
	let privada = $state(false);
	let fallo = $state(false);
	let offset = $state(0);
	let consulta = $state('');
	const LIMITE = PAGINACION_LIMITS.feed.defecto;
	let hayMas = $state(true);

	let visibles = $derived(filtrarRed(filas, consulta));
	let esPropia = $derived(
		session.getAutenticado() && session.getUsername().toLowerCase() === username.toLowerCase()
	);

	// Propósito: trae un lote y lo suma; un 404 significa red privada ajena y
	// se muestra el candado. Si falla la red, se ofrece reintentar.
	// Recibe usuario y lado por parámetro para no crear dependencias
	// reactivas cuando se la llama desde el efecto de reinicio.
	const cargarMasEn = async (u: string, l: 'seguidores' | 'seguidos') => {
		cargando = true;
		fallo = false;
		try {
			const lote =
				l === 'seguidores'
					? await worldApi.seguidoresDe(u, LIMITE, offset)
					: await worldApi.seguidosDe(u, LIMITE, offset);
			filas = [...filas, ...lote];
			offset += lote.length;
			hayMas = lote.length === LIMITE;
		} catch (e) {
			if (e instanceof Error && 'status' in e && (e as { status: number }).status === 404)
				privada = true;
			else fallo = true;
		} finally {
			cargando = false;
		}
	}

	// Propósito: página siguiente del scroll infinito (reusa el usuario y
	// lado vigentes sin reiniciar la lista).
	const cargarMas = () => {
		void cargarMasEn(username, lado);
	}

	// Propósito: al cambiar de usuario o de lado se reinicia; la carga corre
	// fuera del rastreo para que sus propias lecturas no re-disparen el efecto.
	$effect(() => {
		const u = username;
		const l = lado;
		untrack(() => {
			filas = [];
			offset = 0;
			hayMas = true;
			privada = false;
			consulta = '';
			void cargarMasEn(u, l);
		});
	});
</script>

{#if privada}
	<EstadoVista
		cargando={false}
		error={null}
		vacio={false}
		tituloVacio=""
		textoVacio=""
		sinPermiso={true}
		textoSinPermiso="Esta lista es privada."
	>
		<span></span>
	</EstadoVista>
{:else}
	<div class="sticky top-0 z-mapa-overlay bg-paper-raised pb-2">
		<input
			type="search"
			class="w-full rounded-md border border-ink-300 bg-paper px-3 py-2 text-body"
			placeholder={textoBuscadorRed(lado, filas.length)}
			aria-label={textoBuscadorRed(lado, filas.length)}
			bind:value={consulta}
		/>
	</div>
	<EstadoVista
		cargando={cargando && filas.length === 0}
		error={fallo && filas.length === 0 ? caida('cargar la lista.') : null}
		vacio={filas.length === 0 && !cargando && !fallo}
		tituloVacio="Lista vacía"
		textoVacio={esPropia
			? lado === 'seguidores'
				? 'Todavía no tenés seguidores.'
				: 'Todavía no seguís a nadie.'
			: `${username} todavía no tiene ${lado === 'seguidores' ? 'seguidores' : 'seguidos'}.`}
		onreintentar={() => cargarMas()}
	>
		{#if cargando && filas.length === 0}
			<ul class="flex flex-col gap-2" aria-hidden="true">
				{#each [0, 1, 2] as i (i)}
					<li class="flex animate-pulse items-center gap-2 rounded-md border border-ink-200 p-2">
						<span class="h-10 w-10 shrink-0 rounded-full bg-ink-200"></span>
						<span class="flex-1">
							<span class="block h-3 w-1/3 rounded bg-ink-200"></span>
							<span class="mt-1 block h-3 w-2/3 rounded bg-ink-200"></span>
						</span>
						<span class="h-8 w-20 rounded bg-ink-200"></span>
					</li>
				{/each}
			</ul>
		{:else}
			<ListaInfinita cargandoMas={cargando} hayMas={hayMas && !consulta.trim()} errorMas={fallo ? 'fallo' : null} onmas={() => cargarMas()} onreintentar={() => cargarMas()}>
				<ul class="flex flex-col gap-2">
					{#each visibles as f (f.username)}
						<FilaRed fila={f} />
					{/each}
				</ul>
			</ListaInfinita>
			{#if consulta.trim() && visibles.length === 0}
				<p class="mt-2 text-caption text-ink-600">Sin coincidencias para «{consulta.trim()}».</p>
			{/if}
		{/if}
	</EstadoVista>
{/if}

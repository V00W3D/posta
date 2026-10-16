<!--
 @component ListaRed
 @description Lista paginada de seguidores o seguidos: filas con avatar,
 bio y vínculo; buscador fijo que filtra lo cargado; esqueleto al cargar,
 candado ante lista privada ajena y vacío por pestaña.
-->
<script lang="ts">
	import { caida } from '$lib/voz/messages';
	import { worldApi, type RenglonRed } from '$lib/features/world/api';
	import { filtrarRed, textBuscadorRed } from '$lib/features/world/logic';
	import FilaRed from '$lib/features/world/FilaRed.svelte';
	import EstadoVista from '$lib/design-system/primitives/ViewState.svelte';
	import ListaInfinita from '$lib/design-system/primitives/ListaInfinita.svelte';
	import { session } from '$lib/stores.svelte';
	import { untrack } from 'svelte';
	import { PAGINATION_LIMITS } from '../../contracts/limits.ts';

	type Props = {
		username: string;
		lado: 'seguidores' | 'seguidos';
	};

	let { username, lado }: Props = $props();
	let rows = $state<RenglonRed[]>([]);
	let loading = $state(true);
	let privada = $state(false);
	let fallo = $state(false);
	let offset = $state(0);
	let consulta = $state('');
	const LIMITE = PAGINATION_LIMITS.feed.defecto;
	let hayMas = $state(true);

	let visibles = $derived(filtrarRed(rows, consulta));
	let esPropia = $derived(
		session.isAuthenticated() && session.getUsername().toLowerCase() === username.toLowerCase()
	);

	// Propósito: trae un lote y lo suma; un 404 significa red privada ajena y
	// se muestra el candado. Si falla la red, se ofrece reintentar.
	// Recibe usuario y lado por parámetro para no crear dependencias
	// reactivas cuando se la llama desde el efecto de reinicio.
	const cargarMasEn = async (u: string, l: 'seguidores' | 'seguidos') => {
		loading = true;
		fallo = false;
		try {
			const lote =
				l === 'seguidores' ? await worldApi.seguidoresDe(u) : await worldApi.seguidosDe(u);
			rows = [...rows, ...lote];
			offset += lote.length;
			hayMas = false;
		} catch (e) {
			if (e instanceof Error && 'status' in e && (e as { status: number }).status === 404)
				privada = true;
			else fallo = true;
		} finally {
			loading = false;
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
			rows = [];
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
		titleVacio=""
		textVacio=""
		sinPermiso={true}
		textSinPermiso="Esta lista es privada."
	>
		<span></span>
	</EstadoVista>
{:else}
	<div class="sticky top-0 z-flotante bg-paper-raised pb-2">
		<input
			type="search"
			class="round-md w-full border border-ink-300 bg-paper px-3 py-2 text-body"
			placeholder={textBuscadorRed(lado, rows.length)}
			aria-label={textBuscadorRed(lado, rows.length)}
			bind:value={consulta}
		/>
	</div>
	<EstadoVista
		cargando={loading && rows.length === 0}
		error={fallo && rows.length === 0 ? caida('cargar la lista.') : null}
		vacio={rows.length === 0 && !loading && !fallo}
		titleVacio={esPropia
			? lado === 'seguidores'
				? 'Todavía no tenés seguidores.'
				: 'Todavía no seguís a nadie.'
			: `Acá van ${lado === 'seguidores' ? 'los seguidores' : 'los seguidos'} de ${username}.`}
		textVacio={esPropia
			? lado === 'seguidores'
				? 'Cuando alguien te siga, aparece en esta lista.'
				: 'Recorré el feed y seguí a la gente que te interese.'
			: `${username} todavía no tiene ${lado === 'seguidores' ? 'seguidores' : 'seguidos'}.`}
		onreintentar={() => cargarMas()}
	>
		{#if loading && rows.length === 0}
			<ul class="flex flex-col gap-2" aria-hidden="true">
				{#each [0, 1, 2] as i (i)}
					<li class="round-md flex animate-pulse items-center gap-2 border border-ink-200 p-2">
						<span class="h-10 w-10 shrink-0  bg-ink-200"></span>
						<span class="flex-1">
							<span class="block h-3 w-1/3 bg-ink-200"></span>
							<span class="mt-1 block h-3 w-2/3 bg-ink-200"></span>
						</span>
						<span class="h-8 w-20 bg-ink-200"></span>
					</li>
				{/each}
			</ul>
		{:else}
			<ListaInfinita cargandoMas={loading} hayMas={hayMas && !consulta.trim()} errorMas={fallo ? 'fallo' : null} onmas={() => cargarMas()} onreintentar={() => cargarMas()} listKey="{username}:{lado}">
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

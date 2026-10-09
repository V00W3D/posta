<!--
TYPE: Functional
ROLE: Exportación imprimible de un chat directo (EXP-03)
RESPONSIBILITY: Cargar el hilo y volcarlo como documento sobrio (participantes,
fecha, mensajes cronológicos con autor yo/otro).
MAIN OPERATION: GET chat (50/200 mensajes); 404 honesto si no existe o no es propio.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import HojaExportar from '../../HojaExportar.svelte';
	import EstadoVista from '$lib/design-system/primitives/ViewState.svelte';
	import { mensajesApi, type MensajeDirecto } from '$lib/features/messages/api';
	import { session } from '$lib/stores/session.svelte';
	import { cardDate } from '$lib/utils/format';

	const id = $derived(page.params.id ?? '');
	let con = $state('');
	let mensajes: MensajeDirecto[] = $state([]);
	let estado: 'cargando' | 'lista' | 'falta' | 'fallo' = $state('cargando');
	const hoy = new Date().toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' });
	const yo = session.getUserId();

	onMount(async () => {
		try {
			let antes: string | null = null;
			let todos: MensajeDirecto[] = [];
			for (let i = 0; i < 4; i++) {
				const r = await mensajesApi.chat(id, 50, antes);
				con = r.con;
				todos = [...r.mensajes, ...todos];
				if (!r.tiene_mas || !r.mensajes.length) break;
				antes = r.mensajes[0]?.id ?? null;
			}
			mensajes = todos;
			estado = 'lista';
		} catch (e) {
			const s = (e as { status?: number })?.status;
			estado = s === 404 || s === 403 ? 'falta' : 'fallo';
		}
	});
</script>

<svelte:head><title>Exportar chat · Posta</title></svelte:head>

<EstadoVista cargando={estado === 'cargando'} error={estado === 'fallo' ? 'No se pudo cargar el chat.' : null} vacio={estado === 'falta'} titleVacio="Ese chat no existe" textVacio="Puede no ser tuyo o haber sido borrado.">
	{#if estado === 'lista'}
		<HojaExportar title={`Chat con @${con}`} when={hoy}>
			{#if mensajes.length}
				<ol class="hilo">
					{#each mensajes as m (m.id)}
						<li>
							<p class="meta"><strong>{m.author_id === yo ? 'Yo' : `@${con}`}</strong> · {cardDate(m.created_at)}{m.editado_at ? ' · editado' : ''}</p>
							<p class="cuerpo">{m.cuerpo}</p>
						</li>
					{/each}
				</ol>
			{:else}
				<p class="meta">Sin mensajes.</p>
			{/if}
		</HojaExportar>
	{/if}
</EstadoVista>

<style>
	.hilo {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}
	.meta {
		font-size: 0.85rem;
		color: var(--color-ink-600);
		margin-bottom: 0.25rem;
	}
	.cuerpo {
		line-height: 1.55;
		white-space: pre-wrap;
	}
</style>

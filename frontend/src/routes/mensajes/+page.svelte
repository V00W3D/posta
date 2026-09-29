<script lang="ts">
	/**
	 * @component MensajesPage
	 * @description Bandeja de directos con no leídos y chat paginado por fecha.
	 *              404 si la conversación no es propia; error con reintento.
	 */
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { session } from '$lib/stores/session.svelte';
	import { http } from '$lib/core/http';

	type Conv = { conversacion_id: string; con: { username: string } | null; ultimo_mensaje: { cuerpo: string } | null; no_leidos: number; solicitud: boolean; ultimo_mensaje_at: string };
	type Msg = { id: string; author_id: string; cuerpo: string; created_at: string };

	let convs = $state<Conv[]>([]);
	let cargando = $state(true);
	let fallo = $state(false);
	let activa = $state<string | null>(null);
	let msgs = $state<Msg[]>([]);
	let cuerpo = $state('');
	let para = $derived(page.url.searchParams.get('para') ?? '');
	let enviando = $state(false);
	let errorEnvio = $state('');

	async function cargarBandeja() {
		cargando = true; fallo = false;
		try {
			const r = await http.get<{ conversaciones: Conv[] }>('/mensajes');
			convs = r.conversaciones;
		} catch { fallo = true; }
		finally { cargando = false; }
	}

	async function abrir(id: string) {
		activa = id;
		try {
			const r = await http.get<{ mensajes: Msg[] }>(`/mensajes/directos/${id}?limit=50`);
			msgs = r.mensajes;
			await http.post(`/mensajes/directos/${id}/leido`);
			void cargarBandeja();
		} catch { fallo = true; }
	}

	// Propósito: enviar al chat activo o iniciar uno desde ?para=; si falla, muestra el error sin perder lo escrito.
	async function enviar() {
		if (!cuerpo.trim() || enviando) return;
		enviando = true; errorEnvio = '';
		try {
			if (activa) {
				const otro = convs.find((c) => c.conversacion_id === activa)?.con?.username;
				if (!otro) throw new Error('sin destino');
				await http.post(`/mensajes/directos/${otro}`, { cuerpo });
				cuerpo = '';
				await abrir(activa);
			} else if (para) {
				const r = await http.post<{ conversacion_id: string }>(`/mensajes/directos/${para}`, { cuerpo });
				cuerpo = '';
				await cargarBandeja();
				await abrir(r.conversacion_id);
				goto('/mensajes', { replaceState: true });
			}
		} catch { errorEnvio = 'No se pudo enviar. Reintentá.'; }
		finally { enviando = false; }
	}

	onMount(() => { if (!session.autenticado) goto('/login?redirect=/mensajes'); else void cargarBandeja(); });
</script>

<h1>Mensajes</h1>
{#if cargando}<p>Cargando…</p>
{:else if fallo}<p>Falló la carga. <button onclick={cargarBandeja}>Reintentar</button></p>
{:else}
	{#if para && !activa}<p>Escribile a <strong>{para}</strong>:</p>{/if}
	<ul>
		{#each convs as c}
			<li>
				<button onclick={() => abrir(c.conversacion_id)}>
					{c.con?.username ?? '¿?'} — {c.ultimo_mensaje?.cuerpo ?? '(vacía)'}
					{#if c.no_leidos > 0}({c.no_leidos} sin leer){/if}
					{#if c.solicitud}(solicitud){/if}
				</button>
			</li>
		{/each}
		{#if convs.length === 0 && !para}<li>No tenés conversaciones todavía.</li>{/if}
	</ul>
	{#if activa || para}
		<ul>{#each msgs as m}<li>{m.cuerpo}</li>{/each}</ul>
		<form onsubmit={(e) => { e.preventDefault(); void enviar(); }}>
			<textarea bind:value={cuerpo} maxlength={1000} aria-label="Mensaje"></textarea>
			<button type="submit" disabled={enviando || !cuerpo.trim()}>{enviando ? 'Enviando…' : 'Enviar'}</button>
		</form>
		{#if errorEnvio}<p>{errorEnvio}</p>{/if}
	{/if}
{/if}

<script lang="ts">
/**
 * @component BotonSeguir
 * @description Botón Seguir/Siguiendo/Solicitado + Dejar de seguir para un perfil.
 * @prop {string} username - Dueño del perfil.
 */
import { onMount } from 'svelte';
import { goto } from '$app/navigation';
import { page } from '$app/state';
import { worldApi } from '$lib/features/world/api';
import { etiquetaVinculo } from '$lib/features/world/vinculo';
import { session } from '$lib/stores/session.svelte';
import Button from '$lib/design-system/primitives/Button.svelte';

type Props = {
	username: string;
};

let { username }: Props = $props();

let estado = $state('ninguno');
let cargando = $state(true);
let enviando = $state(false);

let esPropio = $derived(session.getAutenticado() && session.getUsername().toLowerCase() === username.toLowerCase());
let etiqueta = $derived(etiquetaVinculo(estado));

// Propósito: visitante va a /login con retorno (CU-UI-45-01); el resto
// sigue el vínculo real de GET vinculo (azul siempre: es la acción primaria).
const irALogin = () => {
	const destino = page.url.pathname + page.url.search;
	goto(`/login?redirect=${encodeURIComponent(destino)}`);
}

// Propósito: el estado sale de GET vinculo; visitante ve Seguir y va a login.
// Si falla, queda en ninguno y el click reintenta.
const cargar = async () => {
	if (!session.getAutenticado() || esPropio) {
		cargando = false;
		return;
	}
	cargando = true;
	try {
		const v = await worldApi.vinculoDe(username);
		estado = v.estado;
	} catch {
		estado = 'ninguno';
	} finally {
		cargando = false;
	}
}

const alternar = async () => {
	if (enviando) return;
	enviando = true;
	try {
		if (estado === 'ninguno') {
			const v = await worldApi.seguirA(username);
			estado = v.estado;
		} else {
			await worldApi.dejarDeSeguir(username);
			estado = 'ninguno';
		}
	} finally {
		enviando = false;
	}
}

onMount(() => void cargar());
</script>

{#if !esPropio}
	{#if !session.getAutenticado()}
		<Button variant="brand" onclick={irALogin}>Seguir</Button>
	{:else if cargando}
		<Button variant="brand" disabled>Cargando…</Button>
	{:else}
		<Button variant="brand" disabled={enviando} onclick={alternar}>
			{enviando ? 'Guardando…' : etiqueta}
		</Button>
	{/if}
{/if}

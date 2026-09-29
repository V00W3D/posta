<script lang="ts">
/**
 * @component BotonSeguir
 * @description Botón Seguir/Seguido/Solicitado + Dejar de seguir para un perfil.
 * @prop {string} username - Dueño del perfil.
 */
import { onMount } from 'svelte';
import { worldApi } from '$lib/features/world/api';
import { session } from '$lib/stores/session.svelte';
import Button from '$lib/design-system/primitives/Button.svelte';

interface Props {
	username: string;
}

let { username }: Props = $props();

let estado = $state('ninguno');
let cargando = $state(true);
let enviando = $state(false);

let esPropio = $derived(session.autenticado && session.username.toLowerCase() === username.toLowerCase());
let etiqueta = $derived(estado === 'sigue' ? 'Seguido' : estado === 'pendiente' ? 'Solicitado' : 'Seguir');

// Propósito: el estado sale de GET vinculo; sin sesión no se muestra.
// Si falla, queda en ninguno y el click reintenta.
async function cargar() {
	if (!session.autenticado || esPropio) {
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

async function alternar() {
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

{#if session.autenticado && !esPropio}
	{#if cargando}
		<Button variant="ghost" disabled>Cargando…</Button>
	{:else}
		<Button variant={estado === 'ninguno' ? 'brand' : 'ghost'} disabled={enviando} onclick={alternar}>
			{enviando ? 'Guardando…' : etiqueta}
		</Button>
	{/if}
{/if}

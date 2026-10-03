<script lang="ts">
/**
 * @component BotonBloquear
 * @description Bloquear/desbloquear + silenciar/desilenciar a un usuario con toast.
 * @prop {string} username - Dueño del perfil ajeno.
 */
import { onMount } from 'svelte';
import { worldApi } from '$lib/features/world/api';
import { session } from '$lib/stores/session.svelte';
import { toast } from '$lib/stores/toast.svelte';
import Button from '$lib/design-system/primitives/Button.svelte';

type Props = {
	username: string;
};

let { username }: Props = $props();

let bloqueado = $state(false);
let silenciado = $state(false);
let cargando = $state(true);
let enviando = $state(false);

let esPropio = $derived(
	session.getAutenticado() && session.getUsername().toLowerCase() === username.toLowerCase()
);

// Propósito: el estado sale de mis listas; sin sesión o perfil propio no se muestra.
// Si falla, se asume no bloqueado y cada acción reintenta.
const cargar = async () => {
	if (!session.getAutenticado() || esPropio) {
		cargando = false;
		return;
	}
	cargando = true;
	try {
		const [b, s] = await Promise.all([worldApi.misBloqueados(), worldApi.misSilenciados()]);
		const n = username.toLowerCase();
		bloqueado = b.some((x) => x.username.toLowerCase() === n);
		silenciado = s.some((x) => x.username.toLowerCase() === n);
	} catch {
		bloqueado = false;
		silenciado = false;
	} finally {
		cargando = false;
	}
}

const alternarBloqueo = async () => {
	if (enviando) return;
	enviando = true;
	try {
		if (bloqueado) {
			await worldApi.desbloquearA(username);
			bloqueado = false;
			toast.show('success', `Desbloqueaste a @${username}`);
		} else {
			await worldApi.bloquearA(username);
			bloqueado = true;
			toast.show('success', `Bloqueaste a @${username}`);
		}
	} finally {
		enviando = false;
	}
}

const alternarSilencio = async () => {
	if (enviando) return;
	enviando = true;
	try {
		if (silenciado) {
			await worldApi.desilenciarA(username);
			silenciado = false;
			toast.show('success', `Dejaste de silenciar a @${username}`);
		} else {
			await worldApi.silenciarA(username);
			silenciado = true;
			toast.show('success', `Silenciaste a @${username}`);
		}
	} finally {
		enviando = false;
	}
}

onMount(() => void cargar());
</script>

{#if session.getAutenticado() && !esPropio && !cargando}
	<div class="flex flex-wrap gap-2">
		<Button variant="ghost" disabled={enviando} onclick={alternarBloqueo}>
			{enviando ? 'Guardando…' : bloqueado ? 'Desbloquear' : 'Bloquear'}
		</Button>
		<Button variant="ghost" disabled={enviando} onclick={alternarSilencio}>
			{enviando ? 'Guardando…' : silenciado ? 'Dejar de silenciar' : 'Silenciar'}
		</Button>
	</div>
{/if}

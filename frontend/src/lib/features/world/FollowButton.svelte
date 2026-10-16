<script lang="ts">
/**
 * @component BotonSeguir
 * @description Botón Seguir/Siguiendo/Solicitado + Dejar de seguir para un perfil.
 * @prop {string} username - Dueño del perfil.
 * @prop {() => void} [onChange] - Aviso tras seguir/dejar (para releer contadores).
 */
import { goto } from '$app/navigation';
import { page } from '$app/state';
import { askConfirm } from '$lib/design-system/primitives/confirm.svelte';
import { worldApi } from '$lib/features/world/api';
import { labelVinculo } from '$lib/features/world/logic';
import { session } from '$lib/stores.svelte';
import { loginUrl } from '$lib/features/posts';
import Button from '$lib/design-system/primitives/Button.svelte';

type Props = {
	username: string;
	onChange?: () => void;
};

let { username, onChange }: Props = $props();

let status = $state('ninguno');
let bond = $state('nada');
let reves = $state('nada');
let loading = $state(true);
let enviando = $state(false);

let esPropio = $derived(session.isAuthenticated() && session.getUsername().toLowerCase() === username.toLowerCase());
let etiqueta = $derived(labelVinculo(status));

// Propósito: visitante va a /login con retorno (CU-UI-45-01); el resto
// sigue el vínculo real de GET vinculo (azul siempre: es la acción primaria).
const irALogin = () => {
	const target = page.url.pathname + page.url.search;
	goto(loginUrl(target));
}

// Propósito: el estado sale de GET vinculo; visitante ve Seguir y va a login.
// Si falla, queda en ninguno y el click reintenta.
const cargar = async () => {
	if (!session.isAuthenticated() || esPropio) {
		loading = false;
		return;
	}
	loading = true;
	try {
		const v = await worldApi.vinculoDe(username);
		status = v.estado;
		bond = v.lazo;
		reves = v.reves;
	} catch {
		status = 'ninguno';
	} finally {
		loading = false;
	}
}

const alternar = async () => {
	if (enviando) return;
	enviando = true;
	try {
		if (status === 'ninguno') {
			const v = await worldApi.seguirA(username);
			status = v.estado;
			bond = v.lazo;
			reves = v.reves ?? reves;
		} else if (status === 'sigue') {
			const ok = await askConfirm({
				title: `Dejar de seguir a @${username}`,
				message: 'Vas a dejar de ver sus postas. Podés volver a seguirla cuando quieras.',
				okLabel: 'Dejar de seguir',
				danger: true
			});
			if (!ok) return;
			await worldApi.dejarDeSeguir(username);
			// Relee: dejar de seguir no rompe amistad/pareja, el lazo puede seguir.
			const v = await worldApi.vinculoDe(username);
			status = v.estado;
			bond = v.lazo;
			reves = v.reves;
		} else if (status === 'pendiente') {
			await worldApi.dejarDeSeguir(username);
			status = 'ninguno';
		}
		onChange?.();
	} finally {
		enviando = false;
	}
}

// Proposito: espera a que la sesion este lista (CA-UI-14 carrera onMount):
// en frio el store arranca no-autenticado hasta que el layout refresca.
$effect(() => {
	if (!session.isLoading()) void cargar();
});
</script>

{#if !esPropio}
	{#if !session.isAuthenticated()}
		<Button variant="brand" onclick={irALogin}>Seguir</Button>
	{:else if loading}
		<Button variant="brand" disabled>Cargando…</Button>
	{:else if bond !== 'nada'}
		<span class="border border-ink-200 bg-paper px-3 py-2 text-body font-semibold text-ink-900">
			{bond === 'pareja' ? 'En pareja' : bond === 'mejores' ? 'Mejores amigos' : 'Amigos'}
		</span>
	{:else}
		<div class="flex flex-col items-stretch gap-1">
			<Button variant="brand" disabled={enviando} onclick={alternar}>
				{enviando ? 'Guardando…' : etiqueta}
			</Button>
			{#if reves === 'sigue' && status === 'ninguno'}
				<span class="text-center text-caption text-ink-600">Te sigue</span>
			{/if}
		</div>
	{/if}
{/if}

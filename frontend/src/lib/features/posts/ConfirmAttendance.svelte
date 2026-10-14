<!--
TYPE: Functional
ROLE: Botón "Confirmar asistencia" de eventos (AUD-eventos).
RESPONSIBILITY: Confirmar/cancelar asistencia propia; muestra pendiente/confirmada.
MAIN OPERATION: Ninguna propia; sale por attendanceApi, sin sesión va a login.
-->
<script lang="ts">
	import { goto } from '$app/navigation';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import { attendanceApi, loginRedirect } from '$lib/features/posts';
	import { session, toast } from '$lib/stores.svelte';
	import type { Post } from '$lib/domain/post';

	type Props = {
		post: Post;
	};

	let { post }: Props = $props();

	let local = $state<string | null | undefined>(undefined);
	const status = $derived(local ?? post.mi_asistencia ?? null);
	let ocupado = $state(false);

	const parar = (e: Event): void => {
		e.stopPropagation();
	};

	const confirm = async (e: Event): Promise<void> => {
		parar(e);
		if (!session.isAuthenticated()) {
			await goto(loginRedirect(post.id));
			return;
		}
		if (ocupado) return;
		ocupado = true;
		try {
			if (status === 'confirmada' || status === 'pendiente') {
				await attendanceApi.cancel(post.id);
				local = null;
			} else {
				const r = await attendanceApi.confirm(post.id);
				local = r.estado;
			}
		} catch (err) {
			toast.error(err, 'confirmar la asistencia.');
		} finally {
			ocupado = false;
		}
	};
</script>

{#if !post.resolved}
	{#if status === 'confirmada'}
		<button type="button" class="bd-conteo como-boton" title="Tocá para cancelar" onclick={confirm} disabled={ocupado}><Icon name="Check" /> Vas</button>
	{:else if status === 'pendiente'}
		<button type="button" class="bd-conteo como-boton" title="Tocá para cancelar la solicitud" onclick={confirm} disabled={ocupado}><Icon name="Ellipsis" /> Pendiente</button>
	{:else if status === 'rechazada'}
		<span class="bd-conteo" title="El autor no aprobó tu entrada"><Icon name="X" /> Sin lugar</span>
	{:else}
		<button type="button" class="bd-conteo como-boton" onclick={confirm} disabled={ocupado}><Icon name="Check" /> Confirmar asistencia</button>
	{/if}
{/if}

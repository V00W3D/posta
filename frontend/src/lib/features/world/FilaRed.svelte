<!--
 @component FilaRed
 @description Fila de la lista de red: avatar 40 con insignia, name,
 @usuario y bio de una línea; botón de vínculo y menú [icono: Ellipsis] (cercano,
 silenciar, bloquear).
-->
<script lang="ts">
	import { caida } from '$lib/voz/messages';
	import { worldApi, type RenglonRed } from '$lib/features/world/api';
	import BotonSeguir from '$lib/features/world/FollowButton.svelte';
	import EmpresaBadge from '$lib/features/world/BusinessBadge.svelte';
	import Menu from '$lib/design-system/primitives/Menu.svelte';
	import Avatar from '$lib/design-system/primitives/Avatar.svelte';
	import { toast } from '$lib/stores.svelte';
	import { session } from '$lib/stores.svelte';

	type Props = {
		fila: RenglonRed;
		/** Solo el dueño ve Aceptar/Rechazar; se usa en /solicitudes. */
		solicitud?: boolean;
		onresuelta?: (username: string, aceptada: boolean) => void;
	};

	let { fila, solicitud = false, onresuelta }: Props = $props();
	let enviando = $state(false);

	let esPropio = $derived(
		session.isAuthenticated() && session.getUsername().toLowerCase() === fila.username.toLowerCase()
	);
	// Propósito: una sola acción de menú por vez; el error se avisa con toast
	// y el menú se cierra igual. Si falla, la fila queda como estaba.
	const actionar = async (fn: () => Promise<unknown>, ok: string, mal: string) => {
		if (enviando) return;
		enviando = true;
		try {
			await fn();
			toast.show('success', ok);
		} catch {
			toast.show('error', mal);
		} finally {
			enviando = false;
		}
	}

	const resolver = async (aceptada: boolean) => {
		if (enviando) return;
		enviando = true;
		try {
			if (aceptada) await worldApi.aceptarSolicitud(fila.username);
			else await worldApi.rechazarSolicitud(fila.username);
			onresuelta?.(fila.username, aceptada);
		} catch {
			toast.show('error', caida('responder la solicitud. Reintentá.'));
		} finally {
			enviando = false;
		}
	}
</script>

<li class="round-md flex items-center gap-2 border border-ink-300 bg-paper-raised p-2">
<Avatar username={fila.username} fotoUrl={fila.foto_url} tamano={40} esPropio={esPropio} insignia={fila.tipo_cuenta === 'empresa' ? 'empresa' : null} />
	<div class="min-w-0 flex-1">
		<p class="flex min-w-0 items-center gap-1 truncate text-body font-bold text-ink-900">
			<a href="/user/{fila.username}" class="truncate underline hover:text-brand">{fila.username}</a>
			<EmpresaBadge tipo={fila.tipo_cuenta} />
		</p>
		<p class="truncate text-caption text-ink-600">@{fila.username}</p>
		{#if fila.bio}
			<p class="truncate text-caption text-ink-800">{fila.bio}</p>
		{/if}
	</div>
	{#if solicitud}
		<button
			type="button"
			class="round-md min-h-[44px] shrink-0 cursor-pointer bg-brand px-3 text-body font-bold text-white disabled:opacity-50"
			disabled={enviando}
			onclick={() => resolver(true)}
		>
			Aceptar
		</button>
		<button
			type="button"
			class="round-md min-h-[44px] shrink-0 cursor-pointer border border-ink-300 px-3 text-body font-bold text-ink-800 disabled:opacity-50"
			disabled={enviando}
			onclick={() => resolver(false)}
		>
			Rechazar
		</button>
	{:else}
		{#if !esPropio}
			<BotonSeguir username={fila.username} />
			{#if session.isAuthenticated()}
				<Menu
					buttonLabel={`Más acciones para ${fila.username}`}
					items={[
						{
							label: 'Marcar como cercano',
							action: () =>
								void actionar(
									() => worldApi.marcarCercano(fila.username),
									`${fila.username} es cercano.`,
									caida('marcar como cercano.')
								)
						},
						{
							label: 'Silenciar',
							action: () =>
								void actionar(
									() => worldApi.silenciarA(fila.username),
									`Silenciaste a ${fila.username}.`,
									caida('silenciar.')
								)
						},
						{
							label: 'Bloquear',
							danger: true,
							action: () =>
								void actionar(
									() => worldApi.bloquearA(fila.username),
									`Bloqueaste a ${fila.username}.`,
									caida('bloquear.')
								)
						}
					]}
				/>
			{/if}
		{/if}
	{/if}
</li>

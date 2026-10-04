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
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import { session } from '$lib/stores/session.svelte';

	type Props = {
		fila: RenglonRed;
		/** Solo el dueño ve Aceptar/Rechazar; se usa en /solicitudes. */
		solicitud?: boolean;
		onresuelta?: (username: string, aceptada: boolean) => void;
	};

	let { fila, solicitud = false, onresuelta }: Props = $props();
	let menu = $state(false);
	let enviando = $state(false);

	let esPropio = $derived(
		session.getAutenticado() && session.getUsername().toLowerCase() === fila.username.toLowerCase()
	);
	let inicial = $derived(fila.username.slice(0, 1).toUpperCase());

	// Propósito: una sola acción de menú por vez; el error se avisa con toast
	// y el menú se cierra igual. Si falla, la fila queda como estaba.
	const actionar = async (fn: () => Promise<unknown>, ok: string, mal: string) => {
		if (enviando) return;
		enviando = true;
		menu = false;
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

<li class="flex items-center gap-2 rounded-md border border-ink-300 bg-paper-raised p-2">
	{#if fila.foto_url}
		<img src={fila.foto_url} alt="" class="h-10 w-10 shrink-0 rounded-full object-cover" loading="lazy" />
	{:else}
		<span
			aria-hidden="true"
			class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-body font-bold text-brand"
		>
			{inicial}
		</span>
	{/if}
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
			class="min-h-[44px] shrink-0 cursor-pointer rounded bg-brand px-3 text-body font-bold text-white disabled:opacity-50"
			disabled={enviando}
			onclick={() => resolver(true)}
		>
			Aceptar
		</button>
		<button
			type="button"
			class="min-h-[44px] shrink-0 cursor-pointer rounded border border-ink-300 px-3 text-body font-bold text-ink-800 disabled:opacity-50"
			disabled={enviando}
			onclick={() => resolver(false)}
		>
			Rechazar
		</button>
	{:else}
		{#if !esPropio}
			<BotonSeguir username={fila.username} />
			{#if session.getAutenticado()}
				<div class="relative shrink-0">
					<button
						type="button"
						class="min-h-[44px] min-w-[44px] cursor-pointer rounded px-2 text-body font-bold text-ink-600 hover:text-ink-900"
						aria-label="Más acciones para {fila.username}"
						aria-expanded={menu}
						onclick={() => (menu = !menu)}
					>
						<Icon name="Ellipsis" />
					</button>
					{#if menu}
						<div
							class="absolute right-0 z-mapa-overlay w-48 rounded-md border border-ink-300 bg-paper-raised py-1 shadow-md"
							role="menu"
						>
							<button
								type="button"
								role="menuitem"
								class="block w-full cursor-pointer px-3 py-2 text-left text-body hover:bg-ink-100"
								onclick={() =>
									actionar(
										() => worldApi.marcarCercano(fila.username),
										`${fila.username} es cercano.`,
										caida('marcar como cercano.')
									)}>Marcar como cercano</button
							>
							<button
								type="button"
								role="menuitem"
								class="block w-full cursor-pointer px-3 py-2 text-left text-body hover:bg-ink-100"
								onclick={() =>
									actionar(
										() => worldApi.silenciarA(fila.username),
										`Silenciaste a ${fila.username}.`,
										caida('silenciar.')
									)}>Silenciar</button
							>
							<button
								type="button"
								role="menuitem"
								class="block w-full cursor-pointer px-3 py-2 text-left text-body text-danger hover:bg-ink-100"
								onclick={() =>
									actionar(
										() => worldApi.bloquearA(fila.username),
										`Bloqueaste a ${fila.username}.`,
										caida('bloquear.')
									)}>Bloquear</button
							>
						</div>
					{/if}
				</div>
			{/if}
		{/if}
	{/if}
</li>

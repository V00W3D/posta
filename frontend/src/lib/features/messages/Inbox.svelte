<script lang="ts">
	import { caida } from '$lib/voz/messages';
	import type { Conversacion as Conversation } from '$lib/features/messages/api';
	import { shortTime } from '$lib/features/messages/chat';
	import Avatar from '$lib/design-system/primitives/Avatar.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import ViewState from '$lib/design-system/primitives/ViewState.svelte';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import Tabs from '$lib/design-system/primitives/Tabs.svelte';

	/**
	 * @component Bandeja
	 * @description Lista de chats + solicitudes (CI): buscador,
	 * tabs Chats·Solicitudes y filas con no-leídos. Sin lógica de red.
	 */
	type Props = {
		items: Conversation[];
		loading: boolean;
		fallo: boolean;
		tab: 'chats' | 'solicitudes';
		nRequests: number;
		active: string | null;
		searchText?: string;
		onabrir: (id: string) => void;
		onnuevo: () => void;
		onreintentar: () => void;
		ontab: (t: 'chats' | 'solicitudes') => void;
	};
	let {
		items,
		loading,
		fallo,
		tab,
		nRequests,
		active,
		searchText = $bindable(''),
		onabrir,
		onnuevo,
		onreintentar,
		ontab
	}: Props = $props();
</script>

<div class="flex items-center justify-between border-b border-ink-200 px-3 py-2">
	<h1 class="text-title font-bold">Mensajes</h1>
	<Button variant="ghost" size="sm" onclick={onnuevo} aria-label="Nuevo mensaje"><Icon name="Pencil" /> Nuevo</Button>
</div>
<div class="border-b border-ink-200 px-3 py-2">
	<label class="sr-only" for="buscar-chats">Buscar chats</label>
	<input id="buscar-chats" type="search" placeholder="Buscar…" bind:value={searchText} class="round-md w-full border border-ink-200 bg-paper px-2 py-1 text-body" />
	<Tabs
		tabs={[
			{ id: 'chats', etiqueta: 'Chats' },
			{ id: 'solicitudes', etiqueta: nRequests > 0 ? `Solicitudes (${nRequests})` : 'Solicitudes' }
		]}
		activa={tab}
		oncambio={(id) => ontab(id === 'solicitudes' ? 'solicitudes' : 'chats')}
	/>
</div>
<div class="min-h-0 flex-1 overflow-y-auto">
	<ViewState
		cargando={loading}
		error={fallo ? caida('cargar la bandeja.') : null}
		vacio={items.length === 0}
		titleVacio={tab === 'solicitudes' ? 'Sin solicitudes' : 'Todavía no hablaste con nadie.'}
		textVacio={tab === 'solicitudes' ? 'Cuando alguien nuevo te escriba, aparece acá.' : 'Tocá Nuevo para empezar una conversación.'}
		onreintentar={onreintentar}
	>
		<ul>
			{#each items as c (c.conversacion_id)}
				<li>
					<button
						type="button"
						onclick={() => onabrir(c.conversacion_id)}
						aria-label={`Chat con ${c.con?.username ?? '¿?'}`}
						aria-current={active === c.conversacion_id ? true : undefined}
						class="flex h-[72px] w-full items-center gap-2 border-b border-ink-100 px-3 text-left hover:bg-paper"
						class:bg-brand-soft={active === c.conversacion_id}
					>
						<Avatar username={c.con?.username ?? '?'} fotoUrl={c.con?.foto_url} tamano={40} />
						<span class="min-w-0 flex-1">
							<span class="flex items-baseline justify-between gap-2">
								<strong class="truncate text-body" class:font-bold={c.no_leidos > 0}>{c.con?.username ?? '¿?'}</strong>
								{#if c.ultimo_mensaje}<time class="shrink-0 text-micro text-ink-600" datetime={c.ultimo_mensaje.created_at}>{shortTime(c.ultimo_mensaje.created_at)}</time>{/if}
							</span>
							<span class="flex items-center justify-between gap-2">
								<span class="truncate text-caption text-ink-600" class:font-bold={c.no_leidos > 0}>{c.solicitud ? 'Te escribió por primera vez' : (c.ultimo_mensaje?.cuerpo || (c.ultimo_mensaje?.media_url ? 'Audio' : 'Todavía no hay mensajes'))}</span>
								{#if c.no_leidos > 0}
									<span class="flex h-5 min-w-5 shrink-0 items-center justify-center bg-brand px-1 text-micro text-white">{c.no_leidos}</span>
								{/if}
							</span>
						</span>
					</button>
				</li>
			{/each}
		</ul>
	</ViewState>
</div>

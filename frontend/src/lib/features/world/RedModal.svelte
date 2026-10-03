<!--
  @component RedModal
  @description Modal de red de 480 px (hoja 90 % en celular): título,
  pestañas Seguidores/Seguidos/Solicitudes y cerrar; cada pestaña es ListaRed.
-->
<script lang="ts">
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import ListaRed from '$lib/features/world/ListaRed.svelte';
	import ListaSolicitudes from '$lib/features/world/ListaSolicitudes.svelte';
	import { session } from '$lib/stores/session.svelte';

	type Props = {
		open: boolean;
		username: string;
		inicial: 'seguidores' | 'seguidos' | 'solicitudes';
		onclose?: () => void;
	};

	let { open = $bindable(false), username, inicial: inicialProp, onclose }: Props = $props();
	let pestana = $state<'seguidores' | 'seguidos' | 'solicitudes'>('seguidores');

	let esPropia = $derived(
		session.getAutenticado() && session.getUsername().toLowerCase() === username.toLowerCase()
	);
	let titulo = $derived(
		pestana === 'seguidores' ? 'SEGUIDORES' : pestana === 'seguidos' ? 'SEGUIDOS' : 'SOLICITUDES'
	);

	// Propósito: al abrir con otra pestaña inicial se sincroniza; al cerrar
	// se avisa al dueño para limpiar su estado.
	$effect(() => {
		if (open) pestana = inicialProp;
	});
</script>

<Modal {open} title={titulo} onclose={() => onclose?.()}>
	<div class="mb-2 flex gap-1 border-b border-ink-200" role="tablist" aria-label="Secciones de la red">
		{#each [{ id: 'seguidores', t: 'Seguidores' }, { id: 'seguidos', t: 'Seguidos' }, ...(esPropia ? [{ id: 'solicitudes', t: 'Solicitudes' }] : [])] as p (p.id)}
			<button
				type="button"
				role="tab"
				aria-selected={pestana === p.id}
				class="min-h-[44px] flex-1 cursor-pointer border-b-2 px-3 text-body font-bold {pestana === p.id
					? 'border-brand text-brand'
					: 'border-transparent text-ink-600 hover:text-ink-900'}"
				onclick={() => (pestana = p.id as typeof pestana)}
			>
				{p.t}
			</button>
		{/each}
	</div>
	<div class="max-h-[60vh] overflow-y-auto">
		{#if pestana === 'solicitudes' && esPropia}
			<ListaSolicitudes />
		{:else}
			<ListaRed {username} lado={pestana === 'seguidos' ? 'seguidos' : 'seguidores'} />
		{/if}
	</div>
</Modal>

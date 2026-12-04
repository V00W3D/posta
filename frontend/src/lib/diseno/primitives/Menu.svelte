<!--
TYPE: Functional
ROLE: Menú de acciones (disparador + modal)
RESPONSIBILITY: Elegir una acción corta sin pelear con el layout de la tarjeta
MAIN OPERATION: Botón disparador; las acciones se eligen en un modal
-->
<script lang="ts">
	/**
	 * @component Menu
	 * @description Disparador (icono ⋯ o botón de texto) que abre sus acciones
	 * en un modal. Antes era un panel flotante anclado al botón: en el teléfono
	 * quedaba detrás de la barra inferior y el primer scroll lo cerraba, así que
	 * el botón «no hacía nada». El modal es idéntico en celular y escritorio, no
	 * se recorta y trae foco atrapado y Escape sin código propio.
	 */
	import Icon, { type IconName } from '$lib/diseno/primitives/Icon.svelte';
	import Modal from '$lib/diseno/primitives/Modal.svelte';

	/** Símbolo `ItemMenu` del componente. */
	export type ItemMenu = {
		label: string;
		danger?: boolean;
		icon?: IconName;
		action: () => void;
		/** Si se da, el ítem abre un segundo nivel en vez de actuar. */
		children?: ItemMenu[];
	};

	type Props = {
		buttonLabel: string;
		items: ItemMenu[];
		ariaLabel?: string;
		/** Icono del disparador (defecto: Ellipsis). */
		icon?: IconName;
		/** Si se da, el disparador es un botón de texto en vez de icono. */
		triggerLabel?: string;
	};

	let { buttonLabel, items, ariaLabel, icon = 'Ellipsis', triggerLabel }: Props = $props();
	let abierto = $state(false);
	// Segundo nivel abierto (el índice del ítem padre); uno por vez.
	let sub: number | null = $state(null);
	const titulo = $derived(ariaLabel ?? buttonLabel);
	const visibles = $derived(sub === null ? items : (items[sub]?.children ?? []));

	// Propósito: el disparador vive dentro de tarjetas-enlace; su clic no debe
	// navegar al detalle de la publicación.
	const sinBurbuja = (e: Event): void => {
		e.stopPropagation();
	};

	const elegir = (item: ItemMenu, i: number) => {
		if (item.children && item.children.length > 0) {
			sub = i;
			return;
		}
		abierto = false;
		sub = null;
		item.action();
	};

	const cerrar = () => {
		sub = null;
	};
</script>

{#if triggerLabel}
	<button
		type="button"
		data-disparador
		class="round-md flex min-h-[44px] cursor-pointer items-center gap-1.5 border border-ink-300 bg-paper-raised px-3 text-body font-semibold text-ink-900 hover:border-ink-900"
		aria-haspopup="dialog"
		aria-expanded={abierto}
		aria-label={titulo}
		onclick={(e) => {
			sinBurbuja(e);
			abierto = true;
		}}
	>
		{triggerLabel}
		<Icon name="ChevronDown" />
	</button>
{:else}
	<button
		type="button"
		data-disparador
		class="flex h-11 w-11 cursor-pointer items-center justify-center text-ink-700 hover:bg-ink-200 hover:text-ink-900"
		aria-haspopup="dialog"
		aria-expanded={abierto}
		aria-label={titulo}
		onclick={(e) => {
			sinBurbuja(e);
			abierto = true;
		}}
	>
		<Icon name={icon} />
	</button>
{/if}

<Modal bind:open={abierto} title={sub === null ? titulo : (items[sub]?.label ?? titulo)} onclose={cerrar}>
	<div class="flex flex-col gap-1">
		{#if sub !== null}
			<button
				type="button"
				class="mb-1 flex min-h-[44px] items-center gap-2 text-left text-body font-semibold text-ink-700 hover:text-ink-900"
				onclick={() => (sub = null)}
			>
				<Icon name="ArrowLeft" /> Volver
			</button>
		{/if}
		{#each visibles as item, i (item.label)}
			<button
				type="button"
				class="round-md flex min-h-[44px] w-full cursor-pointer items-center gap-2 px-3 text-left text-body {item.danger
					? 'font-semibold text-danger hover:bg-danger hover:text-white'
					: 'text-ink-900 hover:bg-ink-100'}"
				onclick={(e) => {
					sinBurbuja(e);
					elegir(item, i);
				}}
			>
				{#if item.icon}<Icon name={item.icon} />{/if}
				{item.label}
				{#if item.children}<span class="ml-auto" aria-hidden="true"><Icon name="ChevronRight" /></span>{/if}
			</button>
		{/each}
	</div>
</Modal>

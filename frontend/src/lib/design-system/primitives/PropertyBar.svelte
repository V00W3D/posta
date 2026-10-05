<!--
TYPE: Functional
ROLE: Barra horizontal de iconos para filtrar el feed por propiedad del post
RESPONSIBILITY: Navegación por iconos con selección única y teclado
MAIN OPERATION: Muestra los iconos, marca el seleccionado y avisa con onSelect
-->
<script lang="ts">
	/**
	 * @component PropertyBar
	 * @description Barra pegajosa de 48 px solo con iconos (DIS-28): una
	 *              propiedad a la vez, tocar la seleccionada vuelve a Todas.
	 *              Flechas mueven el focusIndex, Enter/Espacio selecciona.
	 *
	 * @prop {PropertyItem[]} items - Propiedades con icono y color de cinta.
	 * @prop {string|null} selected - Prop activa o null para Todas.
	 * @prop {(slug: string|null)=>void} onSelect - Avisa el cambio de sección.
	 */
	import Icon, { type IconName } from '$lib/design-system/primitives/Icon.svelte';
	import Tooltip from '$lib/design-system/primitives/Tooltip.svelte';

	type PropertyItem = {
		slug: string;
		label: string;
		icon: IconName;
		ribbon: string;
	};

	type Props = {
		items: PropertyItem[];
		selected?: string | null;
		onSelect: (slug: string | null) => void;
	};

	let { items, selected = null, onSelect }: Props = $props();

	// Índice con focusIndex para el tabindex itinerante (0 = Todas).
	let focusIndex = $state(0);
	let barra: HTMLElement | null = $state(null);
	let conSombra = $state(false);

	// Propósito: solo se muestra el filete inferior cuando la página scrolleó.
	// Si falla el listener, la barra sigue usable sin filete.
	const alScroll = () => {
		conSombra = (window.scrollY ?? 0) > 0;
	};

	$effect(() => {
		alScroll();
		window.addEventListener('scroll', alScroll, { passive: true });
		return () => window.removeEventListener('scroll', alScroll);
	});

	// Propósito: tocar el seleccionado vuelve a Todas, no lo deja fijo.
	// Si falla el slug, no se avisa nada.
	const elegir = (slug: string | null) => {
		onSelect(selected === slug ? null : slug);
	};

	const botones = (): HTMLElement[] =>
		barra ? Array.from(barra.querySelectorAll<HTMLElement>('[data-barra-btn]')) : [];

	const enfocar = (index: number) => {
		const total = items.length + 1;
		const siguiente = (index + total) % total;
		focusIndex = siguiente;
		botones()[siguiente]?.focus();
	};

	const alTecla = (ev: KeyboardEvent, slug: string | null, index: number) => {
		if (ev.key === 'ArrowRight') {
			ev.preventDefault();
			enfocar(index + 1);
		} else if (ev.key === 'ArrowLeft') {
			ev.preventDefault();
			enfocar(index - 1);
		} else if (ev.key === 'Enter' || ev.key === ' ') {
			ev.preventDefault();
			elegir(slug);
		}
	};
</script>

<nav
	aria-label="Propiedades"
	class="sticky top-0 z-nav h-12 bg-paper {conSombra ? 'border-b border-ink-200 shadow-sm' : 'border-b border-transparent'}"
>
	<div
		bind:this={barra}
		role="listbox"
		aria-label="Elegir propiedad"
		aria-orientation="horizontal"
		class="barra-scroll relative mx-auto flex h-12 max-w-3xl items-stretch gap-1 overflow-x-auto px-4"
	>
		<!-- Todas -->
		<Tooltip text="Todas">
			<button
				type="button"
				data-barra-btn
				role="option"
				aria-selected={selected === null}
				aria-current={selected === null ? 'true' : undefined}
				aria-label="Todas"
				tabindex={focusIndex === 0 ? 0 : -1}
				onclick={() => elegir(null)}
				onkeydown={(e) => alTecla(e, null, 0)}
				class="relative flex w-11 shrink-0 cursor-pointer items-center justify-center rounded-none text-ink-600 hover:bg-ink-100 focus-visible:outline-2 focus-visible:outline-brand {selected ===
				null
					? 'text-ink-900'
					: ''}"
			>
				<Icon name="LayoutGrid" tamano={20} etiqueta="Todas" />
				{#if selected === null}
					<span aria-hidden="true" class="absolute inset-x-2 bottom-0 h-0.5 bg-ink-900"></span>
				{/if}
			</button>
		</Tooltip>
		{#each items as item, i (item.slug)}
			{@const index = i + 1}
			{@const activo = selected === item.slug}
			<Tooltip text={item.label}>
				<button
					type="button"
					data-barra-btn
					role="option"
					aria-selected={activo}
					aria-current={activo ? 'true' : undefined}
					aria-label={item.label}
					tabindex={focusIndex === index ? 0 : -1}
					onclick={() => elegir(item.slug)}
					onkeydown={(e) => alTecla(e, item.slug, index)}
					class="relative flex w-11 shrink-0 cursor-pointer items-center justify-center rounded-none hover:bg-ink-100 focus-visible:outline-2 focus-visible:outline-brand {activo
						? 'text-ink-900'
						: 'text-ink-600'}"
				>
					<Icon name={item.icon} tamano={20} etiqueta={item.label} />
					{#if activo}
						<span
							aria-hidden="true"
							class="absolute inset-x-2 bottom-0 h-0.5"
							style="background: {item.ribbon}"
						></span>
					{/if}
				</button>
			</Tooltip>
		{/each}
		<!-- Desvanecido derecho de 16 px -->
		<span
			aria-hidden="true"
			class="pointer-events-none sticky right-0 h-12 w-4 shrink-0 bg-gradient-to-l from-paper to-transparent"
		></span>
	</div>
</nav>

<style>
	/* Sin barra de scroll visible, pero desplazable con tacto y teclado. */
	.barra-scroll {
		scrollbar-width: none;
		-ms-overflow-style: none;
	}
	.barra-scroll::-webkit-scrollbar {
		display: none;
	}
</style>

<!--
TYPE: Functional
ROLE: Menú desplegable 220px (hoja inferior en celular)
RESPONSIBILITY: Lista de actiones con Esc/foco-out, ítem dangerso al final
MAIN OPERATION: Botón disparador + panel rectangular; en <640px el panel se ancla abajo
-->
<script lang="ts">
	/**
	 * @component Menu
	 * @description 220 px, rectangular, sombra `md`, ítems de 40 px con
	 * icono opcional, separadores hairline y dangerso al final en `danger`.
	 * Cierra con `Esc` y al perder el foco. En celular (<640 px)
	 * el panel se ancla abajo como hoja inferior.
	 */
	import type { Snippet } from 'svelte';
	import Icon, { type IconName } from '$lib/design-system/primitives/Icon.svelte';
	import { indiceSiguiente, type TeclaMenu } from './menu-nav';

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
	// Propósito: segundo nivel abierto (índice del padre); uno por vez.
	let subAbierto: number | null = $state(null);
	let caja = $state<HTMLElement | null>(null);
	let panel = $state<HTMLElement | null>(null);
	// Instante de apertura: el foco inicial hace scroll y no debe cerrar.
	let aperturaEn = $state(0);

	// Propósito: el panel absoluto se escondería tras barras sticky al
	// hacer scroll (detalle con comentarios); los popups se despiden al
	// desplazar, como un select nativo.
	$effect(() => {
		if (!abierto) return;
		const alDesplazar = (e: Event) => {
			if (Date.now() - aperturaEn < 350) return;
			if (caja && e.target instanceof Node && caja.contains(e.target)) return;
			abierto = false;
		};
		window.addEventListener('scroll', alDesplazar, { capture: true });
		return () => window.removeEventListener('scroll', alDesplazar, { capture: true });
	});

	// Propósito: el panel nunca sale del viewport horizontal; si se
	// recorta a la izquierda se alinea al borde, y si se recorta a la
	// derecha vuelve al lado por defecto. Hacia abajo por defecto: las
	// tarjetas ya no recortan, el panel flota sobre el muro con z-index.
	// Solo abre hacia arriba si abajo no entra y arriba sí.
	// En celular es hoja inferior fija.
	$effect(() => {
		if (!abierto || !panel) return;
		const el = panel;
		requestAnimationFrame(() => {
			if (matchMedia('(max-width: 639px)').matches) return;
			el.style.left = '';
			el.style.right = '';
			el.style.top = '100%';
			el.style.bottom = '';
			const r = el.getBoundingClientRect();
			if (r.left < 0) {
				el.style.left = '0';
				el.style.right = 'auto';
			} else if (r.right > window.innerWidth) {
				el.style.left = 'auto';
				el.style.right = '0';
			}
			const panelH = el.offsetHeight;
			if (r.bottom > window.innerHeight - 8 && r.top - panelH >= 8) {
				el.style.top = 'auto';
				el.style.bottom = '100%';
			}
		});
	});

	// Propósito: cerrar al perder el foco o con Escape; devuelve foco al botón.
	// Si falla (sin DOM en SSR), el menú simplemente no abre.
	const cerrar = () => {
		abierto = false;
		subAbierto = null;
		caja?.querySelector<HTMLButtonElement>('[data-disparador]')?.focus();
	}

	const elegir = (item: ItemMenu, i: number) => {
		if (item.children && item.children.length > 0) {
			subAbierto = subAbierto === i ? null : i;
			return;
		}
		abierto = false;
		subAbierto = null;
		item.action();
	}

	const onKey = (e: KeyboardEvent) => {
		if (e.key === 'Escape') cerrar();
	}

	// Propósito: el menú vive dentro de tarjetas-enlace; sus clics nunca
	// activan el enlace exterior. Qué falla si: navegaría al detalle al elegir.
	const sinBurbuja = (e: Event): void => {
		e.stopPropagation();
	}

	const onKeyItems = (e: KeyboardEvent) => {
		const tecla = e.key as TeclaMenu;
		if (tecla !== 'ArrowDown' && tecla !== 'ArrowUp' && tecla !== 'Home' && tecla !== 'End')
			return;
		e.preventDefault();
		const rows = [...(caja?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])];
		const current = rows.indexOf(e.currentTarget as HTMLButtonElement);
		const next = indiceSiguiente(current, rows.length, tecla);
		if (next >= 0) rows[next]?.focus();
	}

	const onAbrir = () => {
		abierto = !abierto;
		if (abierto) {
			aperturaEn = Date.now();
			requestAnimationFrame(() =>
				panel?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus({ preventScroll: true }),
			);
		}
	}
</script>

<div
	bind:this={caja}
	class="menu-caja"
	role="presentation"
	onkeydown={onKey} onfocusout={(e) => {
	if (e.relatedTarget instanceof Node && (caja?.contains(e.relatedTarget) || panel?.contains(e.relatedTarget))) return;
	abierto = false;
}}>
	{#if triggerLabel}
		<button
			type="button"
			data-disparador
			class="flex min-h-[44px] cursor-pointer items-center gap-1.5 round-md border border-ink-300 bg-paper-raised px-3 text-body font-semibold text-ink-900 hover:border-ink-900"
			aria-haspopup="menu"
			aria-expanded={abierto}
			aria-label={ariaLabel ?? buttonLabel}
			onclick={(e) => {
				sinBurbuja(e);
				onAbrir();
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
		aria-haspopup="menu"
		aria-expanded={abierto}
		aria-label={ariaLabel ?? buttonLabel}
		onclick={(e) => {
			sinBurbuja(e);
			onAbrir();
		}}
	>
		<Icon name={icon} />
	</button>
	{/if}
	{#if abierto}
		<ul
			bind:this={panel}
			role="menu"
			class="menu-panel round-md border border-ink-300 bg-paper-raised py-1 shadow-lg"
		>
			{#each items as item, i (i)}
				<li role="none">
					<button
						type="button"
						role="menuitem"
						class="round-md flex min-h-[44px] w-full cursor-pointer items-center gap-2 px-4 text-left text-body {item.danger
							? 'font-semibold text-danger hover:bg-danger hover:text-white'
							: 'text-ink-900 hover:bg-ink-200'}"
						aria-haspopup={item.children ? 'menu' : undefined}
						aria-expanded={item.children ? subAbierto === i : undefined}
						onclick={(e) => {
							sinBurbuja(e);
							elegir(item, i);
						}}
						onkeydown={onKeyItems}
					>
						{#if item.icon}<Icon name={item.icon} />{/if}
						{item.label}
						{#if item.children}<span class="ml-auto" aria-hidden="true"><Icon name="ChevronRight" /></span>{/if}
					</button>
					{#if item.children && subAbierto === i}
						<ul role="menu" aria-label={item.label} class="border-t border-ink-200 py-1">
							{#each item.children as sub (sub.label)}
								<li role="none">
									<button
										type="button"
										role="menuitem"
										class="round-md flex min-h-[44px] w-full cursor-pointer items-center gap-2 py-1 pr-4 pl-8 text-left text-body text-ink-900 hover:bg-ink-200"
										onclick={(e) => {
											sinBurbuja(e);
											abierto = false;
											subAbierto = null;
											sub.action();
										}}
										onkeydown={onKeyItems}
									>
										{sub.label}
									</button>
								</li>
							{/each}
						</ul>
					{/if}
					{#if i === items.length - 2 && items[items.length - 1]?.danger}
						<hr class="border-ink-300" aria-hidden="true" />
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.menu-caja {
		position: relative;
		display: inline-block;
	}
	.menu-panel {
		position: absolute;
		top: 100%;
		right: 0;
		z-index: var(--z-menu);
		width: 220px;
	}
	@media (max-width: 639px) {
		.menu-panel {
			position: fixed;
			right: 0;
			bottom: 0;
			left: 0;
			width: auto;
			z-index: var(--z-hoja);
		}
	}
</style>

<!--
TYPE: Functional
ROLE: Pestañas con subrayado brand y scroll horizontal
RESPONSIBILITY: Navegación por pestañas con teclado (flechas) y aria-tablist
MAIN OPERATION: Renderiza tabs; la activa lleva subrayado 3px brand
-->
<script lang="ts">
	/**
	 * @component Tabs
	 * @description Etiquetas en `display-sm`; activa con subrayado 3 px
	 *              `brand`. Desbordan con scroll horizontal sin barra visible.
	 *              Flechas ←/→ mueven el foco y activan.
	 */
	import type { Snippet } from 'svelte';
	import Icon, { type IconName } from './Icon.svelte';

	/** Símbolo `Tab` del componente. */
	export type Tab = {
		id: string;
		etiqueta: string;
		/** Icono solo (la etiqueta pasa a aria-label). */
		icon?: IconName;
	};

	type Props = {
		tabs: Tab[];
		activa: string;
		oncambio?: (id: string) => void;
		prefijo?: string;
		children?: Snippet<[string]>;
	};

	let { tabs, activa = $bindable(''), oncambio, prefijo = 'tabs', children }: Props = $props();

	const elegir = (id: string) => {
		activa = id;
		oncambio?.(id);
	}

	const onKey = (e: KeyboardEvent) => {
		if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') return;
		e.preventDefault();
		const i = tabs.findIndex((t) => t.id === activa);
		const sig =
			e.key === 'ArrowRight'
				? tabs[(i + 1) % tabs.length]
				: e.key === 'ArrowLeft'
					? tabs[(i - 1 + tabs.length) % tabs.length]
					: e.key === 'Home'
						? tabs[0]
						: tabs[tabs.length - 1];
		if (sig) {
			const el = document.querySelector<HTMLElement>(`[data-tab="${sig.id}"]`);
			el?.focus();
			elegir(sig.id);
		}
	}
</script>

<div role="tablist" aria-label="Secciones" tabindex="-1" class="tabs-cinta" onkeydown={onKey}>
	{#each tabs as t (t.id)}
		<button
			type="button"
			role="tab"
			id={`${prefijo}-tab-${t.id}`}
			data-tab={t.id}
			aria-selected={t.id === activa}
			aria-controls={`${prefijo}-panel`}
			tabindex={t.id === activa ? 0 : -1}
			class="min-h-11 shrink-0 cursor-pointer px-3 py-2 text-body whitespace-nowrap sm:px-4 sm:text-body-lg {t.id === activa
				? 'font-semibold text-brand-ink'
				: 'text-ink-600 hover:text-ink-900'}"
			style={t.id === activa
				? 'box-shadow: inset 0 -2px 0 var(--color-brand);'
				: 'box-shadow: inset 0 -3px 0 transparent;'}
			aria-label={t.icon ? t.etiqueta : undefined}
			onclick={() => elegir(t.id)}
		>
			{#if t.icon}<Icon name={t.icon} tamano={20} decorativo />{:else}{t.etiqueta}{/if}
		</button>
	{/each}
</div>

{#if children}
	<div role="tabpanel" id={`${prefijo}-panel`} aria-labelledby={`${prefijo}-tab-${activa}`} tabindex="0">
		{@render children(activa)}
	</div>
{/if}

<style>
	.tabs-cinta {
		display: flex;
		gap: 0.25rem;
		overflow-x: auto;
		scrollbar-width: none;
		border-bottom: 1px solid var(--color-ink-300);
	}
	.tabs-cinta::-webkit-scrollbar {
		display: none;
	}
</style>

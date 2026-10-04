<script lang="ts">
	/**
	 * TYPE: Functional
	 * ROLE: Control segmentado para elegir una opción entre pocas (DIS-37)
	 * RESPONSIBILITY: Grupo excluyente con segmentos iguales y navegación por flechas
	 * MAIN OPERATION: renderiza radiogroup y sincroniza el valor seleccionado
	 */

	/**
	 * @component Segmented
	 * @description Control segmentado: contenedor field de 40px con opciones excluyentes.
	 *
	 * @prop {Array<{value: string, label: string}>} options - Opciones disponibles.
	 * @prop {string} value - Valor seleccionado (bindeable).
	 */

	type Option = { value: string; label: string };

	type Props = {
		options: Option[];
		value?: string;
		name?: string;
	};

	import { nextSegment } from '$lib/design-system/segmented-nav';

	let { options, value = $bindable(''), name }: Props = $props();

	/** Índice actual; -1 si el valor no coincide con ninguna opción. */
	let current = $derived(options.findIndex((o) => o.value === value));

	// Elige la opción indicada y mueve el foco a su segmento.
	const choose = (index: number) => {
		const option = options[index];
		if (!option) return;
		value = option.value;
		document.getElementById(`${baseId}-${index}`)?.focus();
	};

	// Flechas izquierda/arriba/derecha/abajo mueven la selección en forma circular.
	const onKey = (event: KeyboardEvent) => {
		const next = nextSegment(current, options.length, event.key);
		if (next === null) return;
		event.preventDefault();
		choose(next);
	};

	const baseId = $derived(name ?? 'segmented');
</script>

<div role="radiogroup" class="segmented">
	{#each options as option, i (option.value)}
		<button
			type="button"
			id={`${baseId}-${i}`}
			role="radio"
			aria-checked={option.value === value}
			tabindex={i === (current < 0 ? 0 : current) ? 0 : -1}
			class="segmented-option"
			class:segmented-active={option.value === value}
			onclick={() => choose(i)}
			onkeydown={onKey}
		>
			{option.label}
		</button>
	{/each}
</div>

<style>
	.segmented {
		display: flex;
		min-height: 2.5rem;
		border: 1px solid var(--color-field-border);
		border-radius: var(--radius-md);
		background-color: var(--color-field);
		padding: 0.25rem;
		gap: 0.25rem;
	}
	.segmented-option {
		flex: 1;
		min-height: 2rem;
		border-radius: var(--radius-md);
		font-size: var(--text-body);
		font-weight: 600;
		color: inherit;
		cursor: pointer;
	}
	.segmented-active {
		background-color: var(--color-ink-900);
		color: var(--color-paper-raised);
	}
	.segmented-option:focus-visible {
		outline: 2px solid var(--color-brand);
		outline-offset: 1px;
	}
</style>

<!--
TYPE: Functional
ROLE: Campo de búsqueda global con lupa centrada por construcción
RESPONSIBILITY: Alinear icono Search 16px y campo de texto en 40px de alto
MAIN OPERATION: Renderiza contenedor relative con zona de icono flex centrada e input con padding-left
-->
<script lang="ts">
	/**
	 * @component SearchField
	 * @description Buscador con lupa centrada por construcción (DIS-31):
	 *              contenedor `relative` de 40 px; zona del icono absoluta
	 *              `inset-y-0 left-0` de 40 px con flex centrado y sin
	 *              eventos de puntero; el campo deja 40 px a la izquierda
	 *              para que el texto nunca pise el icono.
	 *
	 * @prop {string} value - Texto del campo (bindable).
	 * @prop {string} [placeholder] - Texto de ayuda.
	 * @prop {string} [label] - Nombre accesible del campo.
	 * @prop {string} [id] - Id para asociar el label externo.
	 */
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import type { HTMLInputAttributes } from 'svelte/elements';

	type Props = Omit<HTMLInputAttributes, 'value' | 'placeholder' | 'type'> & {
		/** Texto del campo (two-way). */
		value: string;
		/** Texto de ayuda visible cuando está vacío. */
		placeholder?: string;
		/** Nombre accesible (aria-label) del campo. */
		label?: string;
	};

	let { value = $bindable(''), placeholder = '', label = 'Buscá en la ciudad', ...rest }: Props = $props();
</script>

<!-- Contenedor relative de 40 px: la zona del icono se estira al alto real (inset-y-0) y centra con flex, así la lupa queda centrada aunque cambie la altura. -->
<div class="relative h-10">
	<span aria-hidden="true" class="pointer-events-none absolute inset-y-0 left-0 flex w-10 items-center justify-center text-ink-500">
		<Icon name="Search" tamano={16} decorativo />
	</span>
	<input
		type="search"
		bind:value
		{placeholder}
		aria-label={label}
		class="h-10 w-full rounded-md border border-field-border bg-field pr-3 pl-10 text-body placeholder:text-ink-500 focus:border-field-border-focus focus:ring-2 focus:ring-brand"
		{...rest}
	/>
</div>

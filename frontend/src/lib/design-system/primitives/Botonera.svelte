<!--
TYPE: Functional
ROLE: Fila de acciones Cancelar + Confirmar (alineada a la derecha)
RESPONSIBILITY: Un solo lugar para el pie de modales y formularios
MAIN OPERATION: Renderiza cancelar (secundaria/fantasma) y confirmar
(brand/danger, con loading); botones extra van en el snippet `extra`
-->
<script lang="ts">
	/**
	 * @component Botonera
	 * @description Pie estándar de acciones: cancelar a la izquierda,
	 * confirmar a la derecha. Cubre todos los `flex justify-end gap-2`
	 * de modales, formularios y paneles.
	 */
	import type { Snippet } from 'svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';

	type Props = {
		/** Texto del botón cancelar. Si es null, no se muestra. */
		cancelar?: string | null;
		varianteCancelar?: 'secondary' | 'ghost';
		deshabilitarCancelar?: boolean;
		autofocoCancelar?: boolean;
		oncancelar?: () => void;
		/** Texto del botón confirmar. Si es null, solo se muestra cancelar. */
		confirmar?: string | null;
		/** Texto mientras `cargando` (si es null, se repite `confirmar`). */
		confirmarOcupado?: string | null;
		varianteConfirmar?: 'brand' | 'danger' | 'secondary' | 'ghost';
		tipoConfirmar?: 'button' | 'submit';
		/** Tooltip del confirmar (p. ej. por qué está deshabilitado). */
		tituloConfirmar?: string;
		cargando?: boolean;
		deshabilitado?: boolean;
		onconfirmar?: () => void;
		/** Botones intermedios (entre cancelar y confirmar). */
		extra?: Snippet;
	};

	let {
		cancelar = 'Cancelar',
		varianteCancelar = 'secondary',
		deshabilitarCancelar = false,
		autofocoCancelar = false,
		oncancelar,
		confirmar = null,
		confirmarOcupado = null,
		varianteConfirmar = 'brand',
		tipoConfirmar = 'button',
		tituloConfirmar = undefined,
		cargando = false,
		deshabilitado = false,
		onconfirmar,
		extra
	}: Props = $props();
</script>

<div class="flex justify-end gap-2">
	{#if cancelar}
		<Button
			variant={varianteCancelar}
			size="sm"
			autofocus={autofocoCancelar || undefined}
			disabled={deshabilitarCancelar || cargando}
			onclick={oncancelar}
		>
			{cancelar}
		</Button>
	{/if}
	{#if extra}
		{@render extra()}
	{/if}
	{#if confirmar}
		<Button
			variant={varianteConfirmar}
			size="sm"
			type={tipoConfirmar}
			title={tituloConfirmar}
			loading={cargando}
			disabled={deshabilitado || cargando}
			onclick={onconfirmar}
		>
			{cargando && confirmarOcupado ? confirmarOcupado : confirmar}
		</Button>
	{/if}
</div>

<!--
TYPE: Functional
ROLE: Avatar circular con foto o iniciales y anillo propio
RESPONSIBILITY: Dibujar el avatar en 5 tamaños con insignia opcional
MAIN OPERATION: Renderiza foto o iniciales sobre tinta derivada del username
-->
<script lang="ts">
	/**
	 * @component Avatar
	 * @description Círculo 24/32/40/64/96 con foto o iniciales sobre la tinta
	 *              de `colorDeAvatar`. Anillo `brand` si es la persona actual;
	 *              insignia de empresa/grupo (40 % del tamaño, abajo-derecha).
	 */
	import { colorDeAvatar, inicialesDe } from '$lib/design-system/avatar-color';
	import Icono from '$lib/design-system/primitives/Icono.svelte';

	interface Props {
		username: string;
		fotoUrl?: string | null;
		tamano?: 24 | 32 | 40 | 64 | 96;
		esPropio?: boolean;
		insignia?: 'empresa' | 'grupo' | null;
	}

	let { username, fotoUrl = null, tamano = 40, esPropio = false, insignia = null }: Props =
		$props();
	const tinta = $derived(colorDeAvatar(username));
	const iniciales = $derived(inicialesDe(username));
</script>

<span
	class="relative inline-flex shrink-0 items-center justify-center overflow-visible rounded-full"
	style="width: {tamano}px; height: {tamano}px; background: {tinta}; {esPropio
		? 'box-shadow: 0 0 0 2px var(--color-brand);'
		: ''}"
	role="img"
	aria-label="Avatar de {username}"
>
	{#if fotoUrl}
		<img
			src={fotoUrl}
			alt=""
			class="h-full w-full rounded-full object-cover"
			loading="lazy"
			style="font-size: {Math.round(tamano * 0.38)}px;"
		/>
	{:else}
		<span
			aria-hidden="true"
			class="font-bold text-white"
			style="font-size: {Math.round(tamano * 0.38)}px; line-height: 1;"
		>
			{iniciales}
		</span>
	{/if}
	{#if insignia}
		<span
			aria-hidden="true"
			class="absolute right-0 bottom-0 flex items-center justify-center rounded-sm bg-paper-raised text-ink-900"
			style="width: {Math.round(
				tamano * 0.4
			)}px; height: {Math.round(tamano * 0.4)}px; border: 1px solid var(--color-ink-300);"
		>
			<Icono nombre={insignia === 'empresa' ? 'BadgeCheck' : 'Users'} tamano={16} decorativo />
		</span>
	{/if}
</span>

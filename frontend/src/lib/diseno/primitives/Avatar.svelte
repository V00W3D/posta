<!--
TYPE: Functional
ROLE: Avatar circular con foto o iniciales y anillo propio
RESPONSIBILITY: Dibujar el avatar en 5 tamaños con insignia opcional
MAIN OPERATION: Renderiza foto o iniciales sobre tinta derivada del username
-->
<script lang="ts">
	/**
	 * @component Avatar
	 * @description Círculo 24/32/36/40/48/64/96 con foto o iniciales sobre la tinta
	 * de `colorDeAvatar`. Anillo `brand` si es la persona actual;
	 * insignia de empresa/grupo (40 % del tamaño, abajo-derecha).
	 */
	import { colorDeAvatar, inicialesDe } from '$lib/diseno/avatar-color';
	import Icon from '$lib/diseno/primitives/Icon.svelte';

	type Props = {
		username: string;
		fotoUrl?: string | null;
		tamano?: 24 | 32 | 36 | 40 | 48 | 64 | 96;
		/** Rectángulo skeleton (carga): mismo tamaño, sin foto ni iniciales. */
		cargando?: boolean;
		esPropio?: boolean;
		insignia?: 'empresa' | 'grupo' | null;
		/** Anillo exterior (por defecto: brand si es propio, nada si no). */
		anillo?: 'brand' | 'tinta' | 'marco' | null;
	};

	let {
		username,
		fotoUrl = null,
		tamano = 40,
		esPropio = false,
		insignia = null,
		anillo = undefined,
		cargando = false
	}: Props = $props();
	const tinta = $derived(colorDeAvatar(username));
	const iniciales = $derived(inicialesDe(username));
	const aro = $derived(
		anillo === 'tinta'
			? 'box-shadow: 0 0 0 2px var(--color-ink-900);'
			: anillo === 'marco'
				? 'box-shadow: 0 0 0 2px var(--color-paper-raised);'
				: anillo === 'brand' || (anillo === undefined && esPropio)
				? 'box-shadow: 0 0 0 2px var(--color-brand);'
				: ''
	);
</script>

<span
	class="relative inline-flex shrink-0 items-center justify-center overflow-visible rounded-full"
	style="width: {tamano}px; height: {tamano}px; background: {tinta}; {aro}"
	role="img"
	aria-label="Avatar de {username}"
>
	{#if cargando}
		<span aria-hidden="true" class="h-full w-full bg-ink-200"></span>
	{:else if fotoUrl}
		<img
			src={fotoUrl}
			alt=""
			class="h-full w-full rounded-full object-cover"
			loading="lazy"
			style="font-size: {Math.max(11, Math.round(tamano * 0.38))}px;"
		/>
	{:else}
		<span
			aria-hidden="true"
			class="font-bold text-on-tint"
			style="font-size: {Math.max(11, Math.round(tamano * 0.38))}px; line-height: 1;"
		>
			{iniciales}
		</span>
	{/if}
	{#if insignia}
		<span
			aria-hidden="true"
			class="absolute right-0 bottom-0 flex items-center justify-center bg-paper-raised text-ink-900"
			style="width: {Math.round(
				tamano * 0.4
			)}px; height: {Math.round(tamano * 0.4)}px; border: 1px solid var(--color-ink-300);"
		>
			<Icon name={insignia === 'empresa' ? 'BadgeCheck' : 'Users'} decorativo />
		</span>
	{/if}
</span>

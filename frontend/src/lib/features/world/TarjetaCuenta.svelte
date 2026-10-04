<!--
TYPE: Functional
ROLE: Tarjeta de cuenta anclada al cubo (DIS-17)
RESPONSIBILITY: Mostrar la cuenta junto al cubo y cerrarse con Esc/X/fondo
-->
<script lang="ts">
	/**
	 * @component TarjetaCuenta
	 * @description Tarjeta de 300 px anclada junto al cubo (DIS-17): foto,
	 *              nombre, `@usuario`, insignia, bio a 2 líneas, hasta 3
	 *              atributos y cantidad de postas, con botones **Ver perfil** y
 *              **Seguir** (UI-45). Privada: solo `@usuario`, candado y
	 *              Privada: solo `@usuario`, candado y «Cuenta privada» sin
	 *              pedir datos. En celular es hoja inferior (máx. 45 %) que
	 *              se cierra arrastrando hacia abajo.
	 */
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import BotonSeguir from '$lib/features/world/FollowButton.svelte';
	import {
		ANCHO_TARJETA,
		FLECHA_TARJETA,
		MAX_HOJA_TARJETA,
		atributosTarjeta,
		type LadoTarjeta
	} from '$lib/features/world/tarjetaCuenta';

	type Props = {
		username: string;
		name: string | null;
		foto_url: string | null;
		bio: string | null;
		insignia: string | null;
		privada: boolean;
		atributos: Array<{ clave: string; valor: string }>;
		n_posts: number;
		lado?: LadoTarjeta;
		estilo?: string;
		oncerrar: () => void;
		onperfil: () => void;
	};
	let {
		username,
		name,
		foto_url,
		bio,
		insignia,
		privada,
		atributos,
		n_posts,
		lado = 'derecha',
		estilo = '',
		oncerrar,
		onperfil
	}: Props = $props();

	let visibles = $derived(atributosTarjeta(atributos));
	let title = $derived(name?.trim() ? name : username);
	let arrastre = $state(0);
	let inicioToque: number | null = $state(null);

	// Propósito: cerrar con Esc sin pelear con campos de texto.
	// Si falla, quedan el botón X y el arrastre para cerrar.
	const alTecla = (e: KeyboardEvent) => {
		const tag = (e.target as HTMLElement | null)?.tagName;
		if (e.key === 'Escape' && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
			e.stopPropagation();
			oncerrar();
		}
	}

	// Propósito: en celular, arrastrar hacia abajo cierra la hoja.
	// Si falla, el botón X sigue cerrando.
	const alToqueInicio = (e: TouchEvent) => {
		inicioToque = e.touches[0]?.clientY ?? null;
	}
	const alToqueMover = (e: TouchEvent) => {
		if (inicioToque === null) return;
		arrastre = Math.max(0, (e.touches[0]?.clientY ?? inicioToque) - inicioToque);
	}
	const alToqueFin = () => {
		if (arrastre > 60) oncerrar();
		arrastre = 0;
		inicioToque = null;
	}
</script>

<svelte:window onkeydown={alTecla} />

<div
	aria-label={privada ? `Cuenta privada de @${username}` : `Tarjeta de @${username}`}
	role="dialog"
	aria-modal="false"
	class="tarjeta-cuenta pointer-events-auto z-mapa-overlay flex flex-col overflow-y-auto rounded-lg border border-ink-300 bg-paper-raised shadow-md max-sm:fixed max-sm:right-0 max-sm:bottom-0 max-sm:left-0 max-sm:w-auto max-sm:rounded-b-none"
	style="width: {ANCHO_TARJETA}px; max-width: calc(100dvw - 2rem); max-height: min(70dvh, 520px); {estilo}"
>
	<span
		aria-hidden="true"
		class="flecha-cubo absolute top-8 hidden sm:block {lado === 'derecha'
			? 'border-r-paper-raised'
			: 'border-l-paper-raised'}"
		style="{lado === 'derecha' ? 'left' : 'right'}: -{FLECHA_TARJETA}px; width: 0; height: 0; border-top: {FLECHA_TARJETA}px solid transparent; border-bottom: {FLECHA_TARJETA}px solid transparent; border-{lado === 'derecha'
			? 'right'
			: 'left'}: {FLECHA_TARJETA}px solid var(--color-paper-raised);"
	></span>
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		class="agarradera flex justify-center pt-2 sm:hidden"
		ontouchstart={alToqueInicio}
		ontouchmove={alToqueMover}
		ontouchend={alToqueFin}
		style="touch-action: pan-y; transform: translateY({arrastre}px);"
		aria-hidden="true"
	>
		<span class="rounded-full bg-ink-300" style="width: 36px; height: 4px;"></span>
	</div>
	<div class="flex items-start justify-between gap-2 p-3 pb-0" style="max-height: {MAX_HOJA_TARJETA}dvh;">
		<div class="flex min-w-0 items-center gap-2">
			{#if foto_url && !privada}
				<img src={foto_url} alt="Foto de {title}" class="h-10 w-10 shrink-0 rounded-full border border-ink-300 object-cover" loading="lazy" />
			{:else}
				<span aria-hidden="true" class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-paper">
					{#if privada}<Icon name="Lock" />{:else}<Icon name="User" />{/if}
				</span>
			{/if}
			<div class="min-w-0">
				{#if !privada}<p class="truncate text-body font-bold">{title}</p>{/if}
				<p class="truncate text-caption text-ink-700">@{username}</p>
				{#if insignia && !privada}<p class="mt-0.5 inline-block rounded-full bg-ink-900 px-2 py-0.5 text-caption font-bold text-white">{insignia}</p>{/if}
			</div>
		</div>
		<button type="button" aria-label="Cerrar tarjeta" class="min-h-[44px] min-w-[44px] cursor-pointer rounded px-2 py-1 font-bold" onclick={oncerrar}><Icon name="X" /></button>
	</div>
	{#if privada}
		<p class="p-3 pt-2 text-body font-bold" role="status">Cuenta privada</p>
	{:else}
		{#if bio}<p class="line-clamp-2 px-3 pt-2 text-body">{bio}</p>{/if}
		{#if visibles.length > 0}
			<ul class="flex flex-wrap gap-1.5 px-3 pt-2" aria-label="Atributos visibles">
				{#each visibles as a (a.clave)}
					<li class="rounded-full bg-paper px-2 py-0.5 text-caption"><strong>{a.clave}:</strong> {a.valor}</li>
				{/each}
			</ul>
		{/if}
		<p class="px-3 pt-2 text-caption text-ink-700">{n_posts === 1 ? '1 posta publicada' : `${n_posts} postas publicadas`}</p>
	{/if}
	<button type="button" class="m-3 mb-1.5 cursor-pointer rounded-md bg-brand px-3 py-2 text-body font-bold text-white hover:brightness-110" onclick={onperfil}>Ver perfil</button>
	<div class="mx-3 mb-3">
		<BotonSeguir username={username} />
	</div>
</div>

<style>
	@media (max-width: 639px) {
		.tarjeta-cuenta {
			max-height: 45dvh;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.tarjeta-cuenta {
			transition: none !important;
		}
	}
</style>

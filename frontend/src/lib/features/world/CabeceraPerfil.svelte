<script lang="ts">
	/**
	 * @component CabeceraPerfil
	 * @description Cabecera compartida de perfil y grupo: foto96 o inicial,
	 *              nombre + distintivos, @handle, bio y contadores. Una sola
	 *              forma de presentar cuentas en toda la app.
	 */
	import type { Snippet } from 'svelte';

	type Props = {
		foto: string | null;
		altFoto: string;
		inicial: string;
		nombre: string;
		handle: string;
		etiqueta: string;
		acento?: 'ink' | 'brand';
		distintivos?: Snippet;
		resumen?: Snippet;
		contadores?: Snippet;
	};

	let {
		foto,
		altFoto,
		inicial,
		nombre,
		handle,
		etiqueta,
		acento = 'ink',
		distintivos,
		resumen,
		contadores
	}: Props = $props();
	const linea = $derived(acento === 'brand' ? 'border-brand' : 'border-ink-900');
	const fondo = $derived(acento === 'brand' ? 'bg-brand' : 'bg-ink-900');
</script>

<section
	class="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left"
	aria-label={etiqueta}
>
	{#if foto}
		<img
			src={foto}
			alt={altFoto}
			class="h-24 w-24 shrink-0 border-2 {linea} object-cover"
		/>
	{:else}
		<span
			class="flex h-24 w-24 shrink-0 items-center justify-center border-2 {linea} {fondo} font-display text-4xl font-black text-white"
			aria-hidden="true"
		>
			{inicial}
		</span>
	{/if}
	<div class="min-w-0 flex-1">
		<h1
			class="flex flex-wrap items-center justify-center gap-1.5 font-display text-2xl font-black text-ink-900 sm:justify-start"
		>
			{nombre}
			{@render distintivos?.()}
		</h1>
		<p class="text-body text-ink-600">@{handle}</p>
		{@render resumen?.()}
		{@render contadores?.()}
	</div>
</section>

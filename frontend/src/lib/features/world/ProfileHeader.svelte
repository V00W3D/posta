<script lang="ts">
	/**
	 * @component ProfileHeader
	 * @description Cabecera compartida de perfil y grupo: foto96 o inicial,
	 *              name + distintivos, @handle, bio y counters. Una sola
	 *              forma de presentar cuentas en toda la app.
	 */
	import type { Snippet } from 'svelte';

	type Props = {
		photo: string | null;
		altPhoto: string;
		inicial: string;
		name: string;
		handle: string;
		label: string;
		acento?: 'ink' | 'brand';
		distintivos?: Snippet;
		resumen?: Snippet;
		counters?: Snippet;
	};

	let {
		photo,
		altPhoto,
		inicial,
		name,
		handle,
		label,
		acento = 'ink',
		distintivos,
		resumen,
		counters
	}: Props = $props();
	const linea = $derived(acento === 'brand' ? 'border-brand' : 'border-ink-900');
	const background = $derived(acento === 'brand' ? 'bg-brand' : 'bg-ink-900');
</script>

<section
	class="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left"
	aria-label={label}
>
	{#if photo}
		<img
			src={photo}
			alt={altPhoto}
			class="h-24 w-24 shrink-0 border-2 {linea} object-cover"
		/>
	{:else}
		<span
			class="flex h-24 w-24 shrink-0 items-center justify-center border-2 {linea} {background} font-display text-4xl font-black text-white"
			aria-hidden="true"
		>
			{inicial}
		</span>
	{/if}
	<div class="min-w-0 flex-1">
		<h1
			class="flex flex-wrap items-center justify-center gap-1.5 font-display text-2xl font-black text-ink-900 sm:justify-start"
		>
			{name}
			{@render distintivos?.()}
		</h1>
		<p class="text-body text-ink-600">@{handle}</p>
		{@render resumen?.()}
		{@render counters?.()}
	</div>
</section>

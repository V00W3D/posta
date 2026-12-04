<script lang="ts">
	/**
	 * @component ProfileHeader
	 * @description Cabecera compartida de perfil y grupo: foto96 o inicial,
	 *              name + distintivos, @handle, bio y counters. Una sola
	 *              forma de presentar cuentas en toda la app.
	 */
	import type { Snippet } from 'svelte';
	import Avatar from '$lib/diseno/primitives/Avatar.svelte';

	type Props = {
		photo: string | null;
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
		name,
		handle,
		label,
		acento = 'ink',
		distintivos,
		resumen,
		counters
	}: Props = $props();
</script>

<section
	class="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left"
	aria-label={label}
>
<Avatar username={name} fotoUrl={photo} tamano={96} anillo={acento === 'brand' ? 'brand' : 'tinta'} />
	<div class="min-w-0 flex-1">
		<h1
			class="flex flex-wrap items-center justify-center gap-1.5 font-display text-xl font-black break-words text-ink-900 sm:justify-start sm:text-2xl"
		>
			<span class="min-w-0">{name}</span>
			{@render distintivos?.()}
		</h1>
		<p class="text-body break-all text-ink-600">@{handle}</p>
		{@render resumen?.()}
		{@render counters?.()}
	</div>
</section>

<script lang="ts">
/**
 * @component ThemeToggle
 * @description Botón sol/luna que alterna el tema. Sin texto visible:
 *              comunica solo por aria-label e ícono.
 */
import { theme } from '$lib/stores/theme.svelte';
import { Sun, Moon } from '@lucide/svelte';
</script>

<button
	class="flex h-8 w-8 cursor-pointer items-center justify-center rounded-sm text-ink-600 transition-colors hover:bg-ink-200 hover:text-ink-900"
	onclick={theme.toggle}
	aria-label={theme.current === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
>
	{#if theme.current === 'dark'}
		<Sun size={16} />
	{:else}
		<Moon size={16} />
	{/if}
</button>

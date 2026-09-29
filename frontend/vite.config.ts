
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';
import tailwindcss from '@tailwindcss/vite';

// Tauri: fixed port 1420, static SPA fallback. Vitest: node-only (utils/format).
export default defineConfig({
	plugins: [
		sveltekit(), // Opciones en svelte.config.js (pasar opciones acá ignora ese archivo)
		tailwindcss()
	],
	test: {
		// Node-only unit tests (pure utils). Include only non-Svelte tests.
		environment: 'node',
		include: ['src/**/*.{test,spec}.{js,ts}'],
		exclude: ['src/**/*.svelte.{test,spec}.{js,ts}', 'src/**/vitest-examples/**']
	}
});

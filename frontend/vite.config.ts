import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';
import tailwindcss from '@tailwindcss/vite';
import { mdsvex } from 'mdsvex';

// Tauri: fixed port 1420, static SPA fallback. Vitest: node-only (utils/format).
export default defineConfig({
	plugins: [
		sveltekit({
			// Force runes mode for the project, except node_modules libraries.
			compilerOptions: {
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter({
				pages: 'build',
				assets: 'build',
				fallback: 'index.html',
				precompress: false,
				strict: true
			}),
			preprocess: [mdsvex({ extensions: ['.svx', '.md'] })],
			extensions: ['.svelte', '.svx', '.md']
		}),
		tailwindcss()
	],
	test: {
		// Node-only unit tests (pure utils). Include only non-Svelte tests.
		environment: 'node',
		include: ['src/**/*.{test,spec}.{js,ts}'],
		exclude: ['src/**/*.svelte.{test,spec}.{js,ts}', 'src/**/vitest-examples/**']
	}
});

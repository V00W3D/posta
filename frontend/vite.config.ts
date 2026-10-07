import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';

// Tauri: fixed port 1420, static SPA fallback.
export default defineConfig({
	plugins: [
		sveltekit(), // Opciones en svelte.config.js (pasar opciones acá ignora ese archivo)
		tailwindcss()
	],
	server: {
		// Solo dev: los medios relativos (/medios/…) los sirve la API.
		proxy: { '/medios': 'http://localhost:8081' }
	}
});

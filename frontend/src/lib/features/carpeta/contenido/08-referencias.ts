// Referencias — fuentes citadas y consultadas, formato APA 7.ª edición.

import type { Seccion } from './tipos';
import { TECNOLOGIAS } from './tecnologias';

/** Símbolo exportado `SECCION_REFERENCIAS`. */
export const SECCION_REFERENCIAS: Seccion = {
	id: 'referencias',
	numero: '9',
	title: 'Referencias',
	bloques: [
		{
			tipo: 'parrafo',
			texto:
				'Se listan las fuentes técnicas e institucionales consultadas para el desarrollo y la documentación del proyecto, ordenadas alfabéticamente y con formato APA 7.ª edición.'
		},
		{
			tipo: 'ficha-tec',
			id: 'tecnologias',
			leyenda: 'Tecnologías del proyecto, con su referencia.',
			fichas: TECNOLOGIAS.filter((t) => ['sveltekit','svelte','typescript','vite','tailwindcss','hono','drizzle','postgresql','valibot','argon2','bun','figtree'].includes(t.id)).map((t) => ({
				nombre: t.nombre,
				icono: t.icono,
				autor: t.autor,
				url: t.url,
				licencia: t.licencia,
				reference: t.reference,
				version: t.version,
				rol: t.rol
			}))
		},
		{
			tipo: 'referencias',
			items: [
				'American Psychological Association. (2020). Publication manual of the American Psychological Association (7.ª ed.). https://doi.org/10.1037/0000165-000',
				'Bun. (2026). Bun documentation. https://bun.sh/docs',
				'Drizzle Team. (2026). Drizzle ORM documentation. https://orm.drizzle.team/docs/overview',
				'Gestión de Desarrollo de Software. (2025). Reportes de avance de proyecto [Material de cátedra]. Universidad Tecnológica Nacional, Facultad Regional Tucumán.',
				'Google. (2026). Figtree. Google Fonts. https://fonts.google.com/specimen/Figtree',
				'Hono. (2026). Hono documentation. https://hono.dev/docs',
				'Lucide Contributors. (2026). Lucide. https://lucide.dev',
				'Mercado Libre. (2026). Mercado Libre: compra y venta en línea. https://www.mercadolibre.com.ar',
				'Meta. (2026). Facebook Marketplace. https://www.facebook.com/marketplace',
				'Meta. (2026). Instagram. https://www.instagram.com',
				'Nextdoor. (2026). Nextdoor: el vecindario digital. https://nextdoor.com',
				'PostgreSQL Global Development Group. (2026). PostgreSQL documentation. https://www.postgresql.org/docs/',
				'Svelte Contributors. (2026). Svelte 5 documentation. https://svelte.dev/docs/svelte/overview',
				'Svelte Contributors. (2026). SvelteKit documentation. https://svelte.dev/docs/kit',
				'Thomson, M. (2018). Message encryption for Web Push (RFC 8291). IETF. https://www.rfc-editor.org/rfc/rfc8291',
				'Thomson, M. y Pironti, A. (2018). Voluntary application server identification (VAPID) for Web Push (RFC 8298). IETF. https://www.rfc-editor.org/rfc/rfc8298',
				'Universidad Tecnológica Nacional. (2026). Guía para la Carpeta de Presentación del Proyecto PPS/TFI. UTN Facultad Regional Tucumán.',
				'Valibot Contributors. (2026). Valibot documentation. https://valibot.dev/guides/',
				'WhatsApp. (2026). WhatsApp Messenger. https://www.whatsapp.com',
				'World Wide Web Consortium. (2023). ActivityPub. https://www.w3.org/TR/activitypub/',
				'X Corp. (2026). X: la red social del momento. https://x.com'
			]
		}
	]
};

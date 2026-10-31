// Referencias — tecnologías del proyecto y fuentes no técnicas, en fichas.

import type { FichaRef, IconBrand, Seccion } from './tipos';
import { TECNOLOGIAS } from './tecnologias';
import { siFacebook, siInstagram, siNextdoor, siWhatsapp, siX } from 'simple-icons';

const svg = (brandIcon: { path: string; hex: string }): IconBrand => ({
	tipo: 'svg',
	path: brandIcon.path,
	hex: brandIcon.hex
});
const img = (src: string, alt: string): IconBrand => ({ tipo: 'img', src, alt });

const OTRAS_REFERENCIAS: FichaRef[] = [
	{
		nombre: 'American Psychological Association (APA)',
		rol: 'Manual de estilo y citación.',
		reference:
			'American Psychological Association. (2020). Publication manual of the American Psychological Association (7.ª ed.). https://doi.org/10.1037/0000165-000',
		icono: img('/logos/apa.png', 'American Psychological Association')
	},
	{
		nombre: 'Gestión de Desarrollo de Software (GDS)',
		rol: 'Estructura de los reportes de avance.',
		reference:
			'Gestión de Desarrollo de Software. (2025). Reportes de avance de proyecto [Material de cátedra]. Universidad Tecnológica Nacional, Facultad Regional Tucumán.',
		icono: img('/logos/utn-frt-icon.png', 'Universidad Tecnológica Nacional')
	},
	{
		nombre: 'Mercado Libre',
		rol: 'Compraventa como antecedente.',
		reference:
			'Mercado Libre. (2026). Mercado Libre: compra y venta en línea. https://www.mercadolibre.com.ar',
		icono: img('/logos/ml.png', 'Mercado Libre')
	},
	{
		nombre: 'Facebook Marketplace',
		rol: 'Clasificados dentro de una red social.',
		reference:
			'Meta. (2026). Facebook Marketplace. https://www.facebook.com/marketplace',
		icono: svg(siFacebook)
	},
	{
		nombre: 'Instagram',
		rol: 'Red generalista con audiencia y estados.',
		reference: 'Meta. (2026). Instagram. https://www.instagram.com',
		icono: svg(siInstagram)
	},
	{
		nombre: 'Nextdoor',
		rol: 'Red de proximidad.',
		reference:
			'Nextdoor. (2026). Nextdoor: el vecindario digital. https://nextdoor.com',
		icono: svg(siNextdoor)
	},
	{
		nombre: 'RFC 8291 — Web Push',
		rol: 'Cifrado de mensajes para Web Push.',
		reference:
			'Thomson, M. (2018). Message encryption for Web Push (RFC 8291). IETF. https://www.rfc-editor.org/rfc/rfc8291',
		icono: img('/logos/ietf.png', 'IETF')
	},
	{
		nombre: 'RFC 8298 — VAPID',
		rol: 'Identificación del servidor para Web Push.',
		reference:
			'Thomson, M. y Pironti, A. (2018). Voluntary application server identification (VAPID) for Web Push (RFC 8298). IETF. https://www.rfc-editor.org/rfc/rfc8298',
		icono: img('/logos/ietf.png', 'IETF')
	},
	{
		nombre: 'Universidad Tecnológica Nacional (UTN)',
		rol: 'Estructura de la carpeta.',
		reference:
			'Universidad Tecnológica Nacional. (2026). Guía para la Carpeta de Presentación del Proyecto PPS/TFI. UTN Facultad Regional Tucumán.',
		icono: img('/logos/utn-frt-icon.png', 'Universidad Tecnológica Nacional')
	},
	{
		nombre: 'WhatsApp',
		rol: 'Grupos y mensajería.',
		reference:
			'WhatsApp. (2026). WhatsApp Messenger. https://www.whatsapp.com',
		icono: svg(siWhatsapp)
	},
	{
		nombre: 'World Wide Web Consortium (W3C)',
		rol: 'Federación con ActivityPub.',
		reference:
			'World Wide Web Consortium. (2023). ActivityPub. https://www.w3.org/TR/activitypub/',
		icono: img('/logos/w3c.png', 'World Wide Web Consortium')
	},
	{
		nombre: 'X',
		rol: 'Red generalista con recomendación.',
		reference:
			'X Corp. (2026). X: la red social del momento. https://x.com',
		icono: svg(siX)
	}
];

/** Símbolo exportado `SECCION_REFERENCIAS`. */
export const SECCION_REFERENCIAS: Seccion = {
	id: 'referencias',
	numero: '9',
	title: 'Referencias',
	bloques: [
		{ tipo: 'subtitulo', texto: 'Tecnologías utilizadas' },
		{
			tipo: 'ficha-tec',
			id: 'tecnologias',
			leyenda: 'Tecnologías del proyecto y su rol.',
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
		{ tipo: 'subtitulo', texto: 'Otras referencias' },
		{
			tipo: 'ficha-ref',
			id: 'otras-referencias',
			fichas: OTRAS_REFERENCIAS
		}
	]
};

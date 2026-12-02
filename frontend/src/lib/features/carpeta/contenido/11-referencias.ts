// Referencias — fuentes no técnicas en formato APA 7, con ícono de marca.

import type { FichaRef, IconBrand, Seccion } from './tipos';
import { siFacebook, siInstagram, siMastodon, siNextdoor, siWhatsapp, siX } from 'simple-icons';

const svg = (brandIcon: { path: string; hex: string }): IconBrand => ({
	tipo: 'svg',
	path: brandIcon.path,
	hex: brandIcon.hex
});
const img = (src: string, alt: string): IconBrand => ({ tipo: 'img', src, alt });

const OTRAS_REFERENCIAS: FichaRef[] = [
	{
		nombre: 'American Psychological Association (APA)',
		reference:
			'American Psychological Association. (2020). <em>Publication manual of the American Psychological Association</em> (7.ª ed.). https://doi.org/10.1037/0000165-000',
		icono: img('/logos/apa.png', 'American Psychological Association')
	},
	{
		nombre: 'Mastodon',
		reference:
			'Mastodon. (2026). <em>Mastodon: una red social descentralizada</em>. https://joinmastodon.org',
		icono: svg(siMastodon)
	},
	{
		nombre: 'Mercado Libre',
		reference:
			'Mercado Libre. (2026). <em>Mercado Libre: compra y venta en línea</em>. https://www.mercadolibre.com.ar',
		icono: img('/logos/ml.png', 'Mercado Libre')
	},
	{
		nombre: 'Facebook Marketplace',
		reference:
			'Meta. (2026a). <em>Facebook Marketplace</em>. https://www.facebook.com/marketplace',
		icono: svg(siFacebook)
	},
	{
		nombre: 'Instagram',
		reference: 'Meta. (2026b). <em>Instagram</em>. https://www.instagram.com',
		icono: svg(siInstagram)
	},
	{
		nombre: 'Nextdoor',
		reference:
			'Nextdoor. (2026). <em>Nextdoor: el vecindario digital</em>. https://nextdoor.com',
		icono: svg(siNextdoor)
	},
	{
		nombre: 'Universidad Tecnológica Nacional (UTN)',
		reference:
			'Universidad Tecnológica Nacional. (2026). <em>Guía para la Carpeta de Presentación del Proyecto PPS/TFI</em>. UTN Facultad Regional Tucumán.',
		icono: img('/logos/utn-frt-icon.png', 'Universidad Tecnológica Nacional')
	},
	{
		nombre: 'WhatsApp',
		reference:
			'WhatsApp. (2026). <em>WhatsApp Messenger</em>. https://www.whatsapp.com',
		icono: svg(siWhatsapp)
	},
	{
		nombre: 'X',
		reference:
			'X Corp. (2026). <em>X: la red social del momento</em>. https://x.com',
		icono: svg(siX)
	}
];

/** Símbolo exportado `SECCION_REFERENCIAS`. */
export const SECCION_REFERENCIAS: Seccion = {
	id: 'referencias',
	numero: '11',
	title: 'Referencias',
	bloques: [
		{
			tipo: 'ficha-ref',
			id: 'otras-referencias',
			fichas: OTRAS_REFERENCIAS
		}
	]
};

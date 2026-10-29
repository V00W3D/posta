// Anexos — glosario y referencias bibliográficas.

import type { Seccion } from './tipos';
import { GLOSARIO } from './glosario';

/** Símbolo exportado `SECCION_ANEXOS`. */
export const SECCION_ANEXOS: Seccion = {
	id: 'anexos',
	numero: '10',
	title: 'Anexos',
	bloques: [],
	subsecciones: [
		{
			id: 'anexo-glosario',
			numero: 'A',
			title: 'Glosario',
			bloques: [
				{
					tipo: 'tabla',
					id: 'glosario-anexo',
					cabeza: ['Término', 'Definición'],
					leyenda: 'Glosario único del documento.',
					rows: GLOSARIO.map((g) => [g.termino, g.definicion])
				}
			]
		},
		{
			id: 'anexo-referencias',
			numero: 'B',
			title: 'Referencias bibliográficas',
			bloques: [
				{
					tipo: 'lista',
					items: [
						`Mercado Libre, Inc. (2026). About MELI: ecosistema de comercio en 18 países. https://investor.mercadolibre.com/about-meli. (Consulta: 19/09/2026).`,
						`Meta. (2016). Introducing Marketplace: buy and sell with your local community (M. Ku). https://about.fb.com/news/2016/10/introducing-marketplace-buy-and-sell-with-your-local-community/. (Consulta: 19/09/2026).`,
						`Nextdoor, Inc. (2026). About Nextdoor: red vecinal, 110M de vecinos. https://about.nextdoor.com. (Consulta: 19/09/2026).`,
						`Politi, R. (2025). Gestión de Desarrollo de Software: clases 1 a 25 [Material de cátedra no publicado]. Universidad Tecnológica Nacional, Facultad Regional Tucumán.`,
						`Universidad Tecnológica Nacional, Facultad Regional Tucumán. (2025). Guía para la Carpeta de Presentación del Proyecto PPS-TFI.`,
						`Politi, R. (2026). Gestión de Desarrollo de Software: dossier de cátedra [Material de cátedra no publicado]. Universidad Tecnológica Nacional, Facultad Regional Tucumán.`,
						`Universidad Tecnológica Nacional, Facultad Regional Tucumán. (2026). Introducción al Análisis de Datos: dossier de cátedra, unidades 1 y 2 [Material de cátedra no publicado].`,
						`Universidad Tecnológica Nacional. (2024). Ordenanza Nº 2018: Diseño Curricular TUP Plan 2024; Sobre el TFI (95 hs, seguimiento, defensa).`,
						`WhatsApp LLC. (2026). WhatsApp. https://www.whatsapp.com. (Consulta: 19/09/2026).`,
						`World Wide Web Consortium. (2018). ActivityPub (W3C Recommendation, 23 de enero de 2018). https://www.w3.org/TR/activitypub/. (Consulta: 09/10/2026).`,
					]
				}
			]
		}
	]
};

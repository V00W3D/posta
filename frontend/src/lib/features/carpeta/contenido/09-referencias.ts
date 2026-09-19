// Referencias — APA 7 con año/versión y fecha de consulta verificadas.

import type { Seccion } from './tipos';

const F = ' (consulta: 19/09/2026).';

export const SECCION_REFERENCIAS: Seccion = {
	id: 'referencias',
	numero: '9',
	titulo: 'Referencias',
	bloques: [
		{
			tipo: 'lista',
			items: [
				`Axum Contributors. (2026). Axum web framework (v0.8.9). https://docs.rs/axum.${F}`,
				`Launchpad HQ. (2026). SQLx: async SQL toolkit for Rust (v0.9.0). https://github.com/launchbadge/sqlx.${F}`,
				`Tokio Contributors. (2026). Tokio async runtime (v1.53.1). https://tokio.rs.${F}`,
				`OWASP Foundation. (2026). Password Storage Cheat Sheet. https://github.com/OWASP/CheatSheetSeries/blob/master/cheatsheets/Password_Storage_Cheat_Sheet.md.${F}`,
				`Biryukov, A., et al. (2021). RFC 9106: Argon2 memory-hard function. IRTF. https://datatracker.ietf.org/doc/html/rfc9106.${F}`,
				`Svelte Contributors. (2026). Svelte 5 (v5.57.1). https://svelte.dev.${F}`,
				`Vite Contributors. (2026). Vite (v8.3.0). https://vite.dev.${F}`,
				`Tailwind Labs. (2026). Tailwind CSS (v4.3.3). https://tailwindcss.com.${F}`,
				`Agafonkin, V. (2026). Leaflet (v1.9.4). https://leafletjs.com.${F}`,
				`OpenStreetMap Contributors. Datos geográficos bajo licencia ODbL. https://www.openstreetmap.org/copyright.${F}`,
				`Mercado Libre, Inc. (2026). About MELI: ecosistema de comercio en 18 países. https://investor.mercadolibre.com/about-meli.${F}`,
				`Nextdoor, Inc. (2026). About Nextdoor: red vecinal, 110M de vecinos. https://about.nextdoor.com.${F}`,
				`Meta. (2016). Introducing Marketplace: buy and sell with your local community (M. Ku). https://about.fb.com/news/2016/10/introducing-marketplace-buy-and-sell-with-your-local-community/.${F}`,
				`PostgreSQL Global Development Group. (2026). Documentación de PostgreSQL. https://www.postgresql.org/docs/.${F}`,
				`Universidad Tecnológica Nacional, Facultad Regional Tucumán. (2025). Guía para la Carpeta de Presentación del Proyecto PPS-TFI.`,
				`Universidad Tecnológica Nacional. (2024). Ordenanza Nº 2018: Diseño Curricular TUP Plan 2024; Sobre el TFI (95 hs, seguimiento, defensa).`
			]
		}
	]
};

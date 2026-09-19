// Estado del Arte — soluciones existentes con fuente + comparativa con
// criterios definidos. La comparación tecnológica vive en 5.x Tecnologías.

import type { Seccion } from './tipos';

export const SECCION_ESTADO: Seccion = {
	id: 'estado',
	numero: '3',
	titulo: 'Estado del Arte',
	bloques: [
		{
			tipo: 'parrafo',
			texto: 'El problema —publicar, encontrar y resolver oferta y demanda hiperlocal— tiene soluciones parciales bien establecidas. Se analizan a continuación seis de ellas, cada una con su alcance documentado, para luego compararlas con criterios explícitos. La comparación tecnológica (por qué Axum, SQLx, sesiones opacas, Svelte) se desarrolla en la sección 5, junto a cada decisión.'
		},
		{
			tipo: 'subtitulo',
			texto: 'Soluciones existentes'
		},
		{
			tipo: 'parrafo',
			texto: 'Mercado Libre es el ecosistema de comercio electrónico líder en América Latina, presente en 18 países, que integra marketplace, pagos, logística y publicidad (Mercado Libre, investor.mercadolibre.com/about-meli, consulta: 19/09/2026). Resuelve el comercio a escala con estructura completa de publicación, pero optimiza el catálogo masivo: un objeto usado de un vecino compite en igualdad de condiciones con millones de publicaciones empresariales, sin dimensión barrial ni verificación de proximidad.'
		},
		{
			tipo: 'parrafo',
			texto: 'Facebook Marketplace permite comprar y vender con la comunidad local, con búsqueda por ubicación y categorías (Meta, about.fb.com/news/2016/10, 2016; facebook.com/marketplace; consulta: 19/09/2026). Su límite es estructural: vive dentro de una red social cuyo algoritmo decide la visibilidad, sin vigencia de publicaciones ni estado de resolución, y atado a una cuenta identificada de la plataforma.'
		},
		{
			tipo: 'parrafo',
			texto: 'Nextdoor es la referencia internacional más cercana: red vecinal con noticias locales, alertas, recomendaciones y marketplace, con más de 110 millones de vecinos verificados en 350.000 barrios (Nextdoor, about.nextdoor.com, consulta: 19/09/2026). Valida que la hiperlocalidad verificada es un producto en sí mismo; no opera en Argentina y su modelo depende de verificación de domicilio por parte de la plataforma.'
		},
		{
			tipo: 'parrafo',
			texto: 'Los grupos de mensajería (WhatsApp y similares, whatsapp.com, consulta: 19/09/2026) son el canal real que Posta viene a ordenar: alcance barrial inmediato y costo cero, pero sin estructura de publicación, sin búsqueda histórica, sin vigencia y sin forma de saber si algo sigue disponible.'
		},
		{
			tipo: 'parrafo',
			texto: 'Las redes de contenido efímero (Instagram, X) distribuyen oferta entre contenido social, con alcance algorítmico y vida útil de horas. Sirven para difundir, no para publicar con estado: no hay ficha, ni categoría estable, ni resolución.'
		},
		{
			tipo: 'parrafo',
			texto: 'La cartelera física comunitaria (comercios, instituciones) tiene verificación implícita por presencia —lo publicado está ahí— pero alcance de cuadra, sin búsqueda, sin vigencia administrable y sin registro.'
		},
		{
			tipo: 'subtitulo',
			texto: 'Tabla comparativa'
		},
		{
			tipo: 'parrafo',
			texto: 'Criterios: estructura de la publicación (campos definidos vs. texto libre), alcance geográfico (barrio vs. global), verificación de ubicación (validada contra un catálogo o no), estado y vigencia (se sabe si sigue disponible), resolución (cierre explícito con responsable) y costo para el vecino. Cada celda se sostiene en la descripción anterior.'
		},
		{
			tipo: 'tabla',
			cabeza: ['Solución', 'Estructura', 'Hiperlocal', 'Verificación', 'Estado', 'Resolución'],
			leyenda: 'Tabla 1 — Comparativa de soluciones según los criterios definidos.',
			filas: [
				['Grupos de mensajería', 'No', 'Sí', 'No', 'No', 'No'],
				['Mercado Libre', 'Sí', 'No', 'No', 'Parcial', 'Parcial'],
				['Facebook Marketplace', 'Parcial', 'Parcial', 'No', 'No', 'No'],
				['Instagram / X', 'No', 'No', 'No', 'No', 'No'],
				['Nextdoor', 'Parcial', 'Sí', 'Sí', 'Parcial', 'No'],
				['Cartelera física', 'No', 'Sí', 'Implícita', 'No', 'No'],
				['Posta (propuesta)', 'Sí', 'Sí', 'Sí', 'Sí', 'Sí']
			]
		},
		{
			tipo: 'parrafo',
			texto: 'La celda de Posta se justifica por diseño, no por autoevaluación: la estructura la da el contrato de la API, la hiperlocalidad el catálogo de zonas, la verificación el punto-en-polígono contra ese catálogo, y el estado y la resolución el ciclo de vida con borrado lógico (ver secciones 4 y 10).'
		}
	]
};

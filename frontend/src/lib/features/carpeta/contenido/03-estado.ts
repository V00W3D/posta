// Estado del Arte — soluciones existentes con fuente + comparativa con
// criterios definidos. La comparación tecnológica vive en 5.x Tecnologías.

import type { Seccion } from './tipos';

/** Símbolo exportado `SECCION_ESTADO`. */
export const SECCION_ESTADO: Seccion = {
	id: 'estado',
	numero: '3',
	title: 'Estado del Arte',
	bloques: [
		{
			tipo: 'parrafo',
			texto:
				'El problema —compartir contenido con la audiencia elegida, relacionarse y tratar con otras personas con confianza— tiene soluciones parciales bien establecidas. Se analizan a continuación seis familias de plataformas, cada una con su alcance documentado, para luego compararlas con criterios explícitos.'
		},
		{
			tipo: 'subtitulo',
			texto: 'Soluciones existentes'
		},
		{
			tipo: 'parrafo',
			texto:
				'Las redes generalistas de contenido (Instagram, X) conectan a las personas mediante relaciones de seguimiento y distribuyen lo publicado con sistemas de recomendación. Dan alcance masivo, pero el contenido no tiene tipo ni estado: una oferta, un aviso y una opinión son el mismo objeto, y no hay forma de saber si algo sigue vigente o ya se resolvió.'
		},
		{
			tipo: 'parrafo',
			texto:
				'Los grupos de mensajería (WhatsApp y similares) son el canal de coordinación más usado: inmediatez y costo cero (WhatsApp, 2026). Su límite es estructural: un flujo continuo sin estructura de publicación, sin búsqueda histórica, sin vigencia y sin forma de saber si algo sigue disponible.'
		},
		{
			tipo: 'parrafo',
			texto:
				'Mercado Libre es el ecosistema de comercio electrónico líder en América Latina, presente en 18 países, que integra marketplace, pagos, logística y publicidad (Mercado Libre, Inc., 2026). Resuelve el comercio a escala con estructura completa de publicación, pero está acotado a la compraventa: no ofrece una red de relaciones entre personas ni audiencias elegidas por quien publica.'
		},
		{
			tipo: 'parrafo',
			texto:
				'Facebook Marketplace permite comprar y vender con la comunidad local, con búsqueda por ubicación y categorías (Meta, 2016). Vive dentro de una red social cuyo algoritmo decide parte de la visibilidad y orienta la publicación a la compraventa, sin canales con reglas propias para otros usos ni una resolución explícita fuera de la venta.'
		},
		{
			tipo: 'parrafo',
			texto:
				'Nextdoor es la referencia más cercana entre las redes con relaciones de proximidad: noticias, alertas, recomendaciones y marketplace para más de 110 millones de vecinos verificados en 350.000 barrios (Nextdoor, Inc., 2026). Valida que una red con identidad verificada es un producto en sí mismo; su modelo depende de la verificación de domicilio por parte de la plataforma y no opera en Argentina.'
		},
		{
			tipo: 'parrafo',
			texto:
				'Las redes federadas se apoyan en ActivityPub, un protocolo descentralizado de redes sociales con una API de cliente a servidor y otra de servidor a servidor, estandarizado por el W3C (World Wide Web Consortium, 2018). Mastodon es su implementación más conocida. La federación evita depender de una sola empresa, pero reparte la privacidad y la moderación entre servidores independientes; Posta adopta el modelo opuesto, centralizado, para que una sola autoridad aplique reglas y auditoría coherentes.'
		},
		{
			tipo: 'subtitulo',
			texto: 'Tabla comparativa'
		},
			{
				tipo: 'tabla',
				id: 'criterios-comparativa',
				cabeza: ['Criterio', 'Definición'],
				leyenda: 'Criterios de la comparativa de soluciones.',
				rows: [
					['Estructura', 'publicación con campos definidos por tipo vs. texto libre'],
					['Estado', 'se sabe si la publicación sigue vigente y se cierra de forma explícita'],
					['Relaciones', 'más que seguir o no seguir: cercanos, vínculos bilaterales y audiencia por nivel'],
					['Feed', 'orden cronológico declarado, sin ranking de recomendación'],
					['Confianza', 'señal derivada de conversaciones o tratos para evaluar a otra persona']
				]
			},
			{
				tipo: 'parrafo',
				texto:
					'La valoración es cualitativa y del autor, a partir de la documentación pública consultada; «—» indica que no se verificó.'
			},
		{
			tipo: 'tabla',
			id: 'comparativa-soluciones',
			cabeza: ['Solución', 'Estructura', 'Estado', 'Relaciones', 'Feed', 'Confianza'],
			leyenda: 'Comparativa de soluciones según los criterios definidos.',
			rows: [
				['Redes generalistas (Instagram / X)', 'No', 'No', 'Parcial', 'Parcial', 'No'],
				['Grupos de mensajería', 'No', 'No', 'No', 'Sí', 'No'],
				['Mercado Libre', 'Sí', 'Parcial', 'No', 'No', 'Sí'],
				['Facebook Marketplace', 'Parcial', 'Parcial', 'Parcial', 'No', '—'],
				['Nextdoor', 'Parcial', '—', 'Parcial', '—', 'Parcial'],
				['Redes federadas (ActivityPub / Mastodon)', 'No', 'No', 'Parcial', 'Sí', 'No'],
				['Posta (propuesta)', 'Sí', 'Sí', 'Sí', 'Sí', 'Sí']
			]
		},
		{
			tipo: 'parrafo',
			texto:
				'La celda de Posta se justifica por diseño, no por autoevaluación: la estructura la dan los cuatro canales sin plantillas impuestas; el estado, el ciclo de vida con resolución y borrado lógico; las relaciones, el seguimiento, los cercanos y los vínculos bilaterales junto con los niveles de audiencia; el feed, el orden por fecha de creación; y la confianza, la reputación por rubro derivada de los juicios de Laya sobre las conversaciones (ver secciones 4 y 10).'
		}
	]
};

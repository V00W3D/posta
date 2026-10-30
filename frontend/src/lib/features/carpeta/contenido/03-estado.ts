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
				'Las redes generalistas (Instagram, X) distribuyen el contenido por recomendación. El contenido no tiene tipo ni estado: una oferta, un aviso y una opinión son el mismo objeto, y no se sabe si algo sigue vigente.'
		},
		{
			tipo: 'parrafo',
			texto:
				'Los grupos de mensajería (WhatsApp y similares) ofrecen inmediatez y costo cero (WhatsApp, 2026). Su límite es estructural: un flujo continuo sin publicación estructurada, sin búsqueda histórica y sin vigencia.'
		},
		{
			tipo: 'parrafo',
			texto:
				'Mercado Libre integra comercio, pagos, logística y publicidad en 18 países (Mercado Libre, Inc., 2026). Resuelve el comercio a escala, pero está acotado a la compraventa: no ofrece relaciones entre personas ni audiencias elegidas por quien publica.'
		},
		{
			tipo: 'parrafo',
			texto:
				'Facebook Marketplace permite comprar y vender en la comunidad local, con búsqueda por ubicación (Meta, 2016). Su visibilidad depende de un algoritmo y su alcance se limita a la compraventa.'
		},
		{
			tipo: 'parrafo',
			texto:
				'Nextdoor reúne noticias, alertas, recomendaciones y marketplace para vecinos verificados en 350.000 barrios (Nextdoor, Inc., 2026). Confirma que una red de proximidad es un producto en sí mismo, aunque su modelo depende de la verificación de domicilio y no opera en Argentina.'
		},
		{
			tipo: 'parrafo',
			texto:
				'Las redes federadas se apoyan en ActivityPub, protocolo descentralizado estandarizado por el W3C (World Wide Web Consortium, 2018); Mastodon es su implementación más conocida. Evitan depender de una sola empresa, pero reparten la privacidad y la moderación entre servidores independientes; Posta adopta el modelo opuesto, centralizado, para que una sola autoridad aplique reglas y auditoría coherentes.'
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
					'Valoración cualitativa a partir de la documentación pública consultada; «—» indica que no se verificó.'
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
				'Posta cumple los cinco criterios: cuatro canales sin plantillas impuestas; ciclo de vida con resolución; seguimiento, cercanos y vínculos bilaterales con niveles de audiencia; feed por fecha de creación; y reputación por rubro derivada de los juicios de Laya (sección 4).'
		}
	]
};

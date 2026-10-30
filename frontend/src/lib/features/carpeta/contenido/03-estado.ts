// Estado del Arte — soluciones existentes con fuente + comparativa con
// criterios definidos. La comparación tecnológica vive en 5.x Tecnologías.

import type { Seccion } from './tipos';

/** Símbolo exportado `SECCION_ESTADO`. */
export const SECCION_ESTADO: Seccion = {
	id: 'estado',
	numero: '3',
	title: 'Estado del Arte',
	bloques: [
		{ tipo: 'subtitulo', texto: 'Antecedentes y soluciones existentes' },
		{
			tipo: 'parrafo',
			texto:
				'El problema tiene soluciones parciales establecidas. Se comparan seis familias de plataformas con criterios explícitos.'
		},
		{
			tipo: 'parrafo',
			texto:
				'Las redes generalistas (Instagram y X) ordenan por recomendación y no distinguen tipo ni vigencia (Meta, 2026; X Corp., 2026). Los grupos de mensajería (WhatsApp) ofrecen inmediatez sin estructura ni búsqueda (WhatsApp, 2026). Mercado Libre resuelve el comercio a escala, pero sin relaciones ni audiencias (Mercado Libre, 2026). Facebook Marketplace limita su alcance a la compraventa (Meta, 2026). Nextdoor confirma que una red de proximidad es un producto en sí mismo (Nextdoor, 2026). Las redes federadas reparten privacidad y moderación entre servidores (World Wide Web Consortium, 2023).'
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
		{ tipo: 'subtitulo', texto: 'Fundamentación de la propuesta' },
		{
			tipo: 'parrafo',
			texto:
				'Posta cumple los cinco criterios: cuatro canales sin plantillas impuestas; ciclo de vida con resolución; seguimiento, cercanos y vínculos bilaterales con niveles de audiencia; feed por fecha de creación; y reputación por rubro derivada de los juicios de Laya (sección 4).'
		}
	]
};

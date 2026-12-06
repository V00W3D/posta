// Estado del Arte — soluciones existentes con fuente + comparativa con
// criterios definidos. La comparación tecnológica vive en 5.x Tecnologías.

import type { Seccion } from './tipos';

/** Símbolo exportado `SECCION_ESTADO`. */
export const SECCION_ESTADO: Seccion = {
	id: 'estado',
	numero: '5',
	title: 'Estado del Arte',
	bloques: [
		{ tipo: 'subtitulo', texto: 'Antecedentes y soluciones existentes' },
		{
			tipo: 'parrafo',
			texto:
				'Las plataformas existentes cubren las funciones que se le suelen atribuir a una red social. La revisión compara seis familias y ubica la inteligencia artificial dentro o fuera del ciclo de vida.'
		},
		{
			tipo: 'parrafo',
			texto:
				'Instagram y X ofrecen audiencia y estados, pero ordenan por recomendación (Meta, 2026b; X Corp., 2026). WhatsApp organiza grupos y conversación, sin publicación estructurada ni búsqueda (WhatsApp, 2026). Mercado Libre tiene publicaciones con estado y reputación (Mercado Libre, 2026). Marketplace hereda audiencia y grupos de Facebook (Meta, 2026a). Nextdoor verifica cercanía y pertenencia (Nextdoor, 2026). Mastodon ofrece audiencia por publicación y feed cronológico federado (Mastodon, 2026). La IA aparece sobre todo como recomendación o moderación interna, no como etiquetas visibles dentro del ciclo de vida de cada publicación.'
		},
		{
			tipo: 'tabla',
			id: 'criterios-comparativa',
			cabeza: ['Criterio', 'Definición'],
			leyenda: 'Criterios de la comparativa de soluciones.',
			rows: [
				['Estructura', 'publicación con campos definidos por tipo vs. texto libre'],
				['Vigencia', 'estado explícito: vigente, cerrada o resuelta'],
				['Relaciones', 'seguimiento, cercanos, vínculos bilaterales y audiencia por nivel'],
				['Feed', 'orden cronológico declarado, sin ranking de recomendación'],
				['Confianza', 'señal derivada de conversaciones o tratos para evaluar a otra persona'],
				['IA en el ciclo', 'clasificación o moderación integrada al flujo de publicación, no solo recomendación']
			]
		},
		{
			tipo: 'tabla',
			id: 'comparativa-soluciones',
			cabeza: ['Solución', 'Estructura', 'Vigencia', 'Relaciones', 'Feed', 'Confianza', 'IA'],
			leyenda: 'Comparativa de soluciones según los criterios definidos.',
			rows: [
				['Redes generalistas (Instagram / X)', 'Parcial', 'Parcial', 'Sí', 'Parcial', 'No', 'Parcial'],
				['Grupos de mensajería', 'No', 'No', 'Parcial', 'Sí', 'No', 'No'],
				['Mercado Libre', 'Sí', 'Parcial', 'Parcial', 'No', 'Sí', 'Parcial'],
				['Facebook Marketplace', 'Parcial', 'Parcial', 'Sí', 'No', 'Parcial', 'Parcial'],
				['Nextdoor', 'Parcial', 'Parcial', 'Sí', 'Parcial', 'Parcial', 'Parcial'],
				['Redes federadas (ActivityPub / Mastodon)', 'Parcial', 'Parcial', 'Sí', 'Sí', '—', 'No'],
				['Posta (propuesta)', 'Sí', 'Sí', 'Sí', 'Sí', 'Sí', 'Sí']
			],
			nota: 'Valoración cualitativa a partir de la documentación pública consultada; «—» indica que no se verificó.'
		},
		{ tipo: 'subtitulo', texto: 'Fundamentación de la propuesta' },
		{
			tipo: 'parrafo',
			texto:
				'La comparativa no muestra un vacío de funciones: estructura, vigencia, relaciones y confianza existen en el mercado. El aporte de Posta es la integración de una IA local en el ciclo de vida, con etiquetas visibles y reglas explícitas; la innovación es de arquitectura, no de invención de cada función.'
		}
	]
};

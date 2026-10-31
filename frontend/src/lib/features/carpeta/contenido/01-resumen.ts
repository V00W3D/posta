// Resumen Ejecutivo — descripción, objetivos, metodología, resultados y conclusiones.

import type { Seccion } from './tipos';

/** Símbolo exportado `SECCION_RESUMEN`. */
export const SECCION_RESUMEN: Seccion = {
	id: 'resumen',
	numero: '1',
	title: 'Resumen Ejecutivo',
	bloques: [
		{ tipo: 'subtitulo', texto: 'Descripción del proyecto' },
		{
			tipo: 'parrafo',
			texto:
				'Posta es una red social de código abierto. Cada publicación se arma como un documento de bloques, pertenece a uno de cuatro canales fijos (global, mercado, eventos y sistema), tiene la audiencia que elige su autor y un ciclo de vida con resolución. Las personas se relacionan por seguimiento, cercanía y vínculos bilaterales, conversan en comentarios y mensajes directos, y cuentan con moderación auditada y con Laya, un juez local que clasifica contenido dentro del ciclo de vida.'
		},
		{ tipo: 'subtitulo', texto: 'Objetivos principales' },
		{
			tipo: 'parrafo',
			texto:
				'Construir una red social funcional con publicación estructurada por canal, audiencia declarada, relaciones graduadas, conversación privada y moderación con auditoría, e integrar a Laya en el ciclo de vida de la publicación.'
		},
		{
			tipo: 'parrafo',
			texto: 'Metodología utilizada: Scrum.'
		},
		{ tipo: 'subtitulo', texto: 'Resultados esperados' },
		{
			tipo: 'parrafo',
			texto:
				'Aplicación operativa en el alcance declarado y carpeta técnica con manual de usuario.'
		},
		{ tipo: 'subtitulo', texto: 'Conclusiones generales' },
		{
			tipo: 'parrafo',
			texto:
				'El alcance declarado se cumplió: la aplicación funciona y cada historia se cerró con un recorrido verificado. La evaluación no mide uso real, escala ni calidad del modelo; quedan fuera el agente de voz, el paquete instalable y la federación.'
		}
	]
};

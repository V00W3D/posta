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
				'Las redes generalistas ordenan por recomendación; los grupos de mensajería carecen de estructura y búsqueda; los sitios de compraventa separan la conversación de la transacción. Quien publica no decide quién lo ve y quien lee no distingue una publicación vigente de una resuelta.'
		},
		{
			tipo: 'parrafo',
			texto:
				'Posta es una red social de código abierto. Cada publicación se arma como un documento de bloques, pertenece a uno de cuatro canales fijos (global, mercado, eventos y sistema), tiene la audiencia que elige su autor y un ciclo de vida con resolución. Las personas se relacionan por seguimiento, cercanía y vínculos bilaterales, conversan en comentarios y mensajes directos, y cuentan con moderación auditada y con Laya, un juez local que clasifica contenidos sin intervenir en ellos.'
		},
		{ tipo: 'subtitulo', texto: 'Objetivos principales' },
		{
			tipo: 'parrafo',
			texto:
				'Construir una red social funcional con publicación estructurada por canal, audiencia declarada, relaciones graduadas, conversación privada y moderación con auditoría. Los objetivos específicos se detallan en la sección 2.'
		},
		{ tipo: 'subtitulo', texto: 'Metodología utilizada' },
		{
			tipo: 'parrafo',
			texto:
				'Scrum adaptado a un equipo individual, con sprints semanales, casos de uso como unidad de trabajo y verificación en la aplicación antes de cerrar cada historia. El modelo de datos, la API y la interfaz se construyeron en ese orden, con controles estáticos y una carpeta generada desde el mismo código.'
		},
		{ tipo: 'subtitulo', texto: 'Resultados esperados' },
		{
			tipo: 'parrafo',
			texto:
				'La aplicación en funcionamiento —cuentas con verificación y recupero, publicación por bloques en cuatro canales, feed cronológico con búsqueda y filtros, vínculos, comentarios, mensajes directos, notificaciones, moderación con auditoría y panel de administración— y esta carpeta técnica con el manual de usuario.'
		},
		{ tipo: 'keywords', items: ['red social', 'publicación estructurada', 'audiencia', 'moderación', 'PostgreSQL'] },
		{ tipo: 'subtitulo', texto: 'Conclusiones generales' },
		{
			tipo: 'parrafo',
			texto:
				'El proyecto demuestra que una red social con reglas explícitas de audiencia, estructura y moderación puede construirse como un sistema cliente-servidor completo con tecnologías abiertas. Lo pendiente —agente de voz, paquete instalable y federación— queda declarado como trabajo futuro.'
		}
	]
};

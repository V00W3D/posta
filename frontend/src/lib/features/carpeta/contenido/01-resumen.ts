// Resumen Ejecutivo — problema, solución, alcance, resultado medido.

import type { Seccion } from './tipos';

/** Símbolo exportado `SECCION_RESUMEN`. */
export const SECCION_RESUMEN: Seccion = {
	id: 'resumen',
	numero: '1',
	title: 'Resumen Ejecutivo',
	bloques: [
		{
			tipo: 'parrafo',
			texto:
				'Las redes generalistas ordenan por recomendación; los grupos de mensajería carecen de estructura y búsqueda; los sitios de compraventa separan la conversación de la transacción. Quien publica no decide quién lo ve y quien lee no distingue una publicación vigente de una resuelta.'
		},
		{
			tipo: 'parrafo',
			texto:
				'Posta es una red social de código abierto. Cada publicación se arma como un documento de bloques, pertenece a uno de cuatro canales fijos (global, mercado, eventos y sistema), tiene la audiencia que elige su autor y un ciclo de vida con resolución. Las personas se relacionan por seguimiento, cercanía y vínculos bilaterales, conversan en comentarios, grupos y mensajes directos, y cuentan con moderación auditada y con Laya, un juez local que clasifica contenidos sin intervenir en ellos.'
		},
		{
			tipo: 'parrafo',
			texto:
				'La aplicación está construida y en funcionamiento: cuentas con verificación y recupero, publicación por bloques en cuatro canales, feed cronológico con búsqueda y filtros, vínculos, comentarios, mensajes directos, grupos, notificaciones, moderación con auditoría y panel de administración.'
		}
	]
};


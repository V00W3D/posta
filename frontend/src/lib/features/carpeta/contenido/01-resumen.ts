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
				'Las redes sociales generalistas mezclan todo en un único flujo mediado por algoritmos de recomendación; los grupos de mensajería no ofrecen estructura, búsqueda ni estado; y los sitios de compraventa separan la conversación social de la transacción. Quien publica no decide con precisión quién ve su contenido, y quien lee no puede distinguir una publicación vigente de una resuelta ni saber si puede confiar en un desconocido.'
		},
		{
			tipo: 'parrafo',
			texto:
				'Posta es una red social de código abierto. Cada publicación (posta) se arma como un documento de bloques, pertenece a uno de cuatro canales fijos (global, mercado, eventos y sistema), tiene la audiencia que elige su autor y un ciclo de vida con resolución. Las personas se relacionan mediante un grafo de seguimiento, cercanos y vínculos bilaterales; conversan en comentarios, grupos y mensajes directos con solicitud previa; y cuentan con moderación auditada y con Laya, un juez local que clasifica publicaciones y conversaciones sin intervenir en ellas.'
		},
		{
			tipo: 'parrafo',
			texto:
				'Se construyó y se puso en funcionamiento la aplicación completa: cuentas con verificación y recupero, publicación por bloques en cuatro canales con audiencia declarada, feed cronológico sin ranking, búsqueda y filtros, vínculos entre personas, comentarios, mensajes directos y grupos, notificaciones, moderación con auditoría y un panel de administración.'
		}
	]
};


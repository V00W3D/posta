// Resumen Ejecutivo — problema, solución, alcance, resultado medido.

import type { Seccion } from './tipos';
import { METRICAS } from './metricas';
import { TECNOLOGIAS_EN_USO } from './tecnologias';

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
				'Posta es una red social de código abierto. Cada publicación (posta) se arma como un documento de bloques, pertenece a uno de seis canales fijos (global, mercado, eventos, ayuda, alertas y sistema), tiene la audiencia que elige su autor y un ciclo de vida con resolución. Las personas se relacionan mediante un grafo de seguimiento, cercanos y vínculos bilaterales; conversan en comentarios, grupos y mensajes directos con solicitud previa; y cuentan con moderación auditada y con Laya, un juez local que clasifica publicaciones y conversaciones sin intervenir en ellas.'
		},
		{
			tipo: 'parrafo',
			texto:
				'Se implementó una API REST con sesión en cookie HttpOnly única (tabla única de tokens, sin token en el cuerpo ni endpoint de refresco), un canal WebSocket de eventos y un cliente web como SPA estática, sobre un modelo de datos de 40 tablas con borrado lógico y rotación de sesiones con detección de robo. El feed se ordena por fecha, de lo más nuevo a lo más viejo, sin ranking de recomendación.'
		},
		{
			tipo: 'tabla',
			id: 'resumen-ficha',
			cabeza: ['Aspecto', 'Detalle'],
			leyenda: 'Ficha del proyecto: alcance, medición, tecnologías y limitaciones.',
			rows: [
				[
					'Alcance real',
					`${METRICAS.endpoints} endpoints en cuentas, publicaciones, red social, mensajes, grupos, notificaciones, moderación y administración; seis canales fijos; visibilidad por audiencia con un único predicado.`
				],
				[
					`Medición al ${METRICAS.fechaMedicion}`,
					`${METRICAS.testsFrontend} tests de frontend, ${METRICAS.testsBackend} de backend, pipeline de verificación en verde.`
				],
				['Tecnologías en uso', `${TECNOLOGIAS_EN_USO.length} (ver Anexo E).`],
				[
					'Limitaciones',
					'con notas de voz (audio del micrófono, sin transcripción), sin agente de IA, sin empaquetado instalable y sin suite de tests en el frontend.'
				]
			]
		},
		{
			tipo: 'parrafo',
			texto:
				'Palabras clave: red social, código abierto, privacidad por audiencia, moderación, sesión por cookie HttpOnly.'
		},
		{
			tipo: 'tabla',
			id: 'resumen-medicion',
			cabeza: [`Medición al ${METRICAS.fechaMedicion}`, 'Valor'],
			leyenda: 'Medición del sistema a la fecha de cierre.',
			rows: [
				['Tests de frontend', String(METRICAS.testsFrontend)],
				['Tests de backend', String(METRICAS.testsBackend)],
				['Endpoints', String(METRICAS.endpoints)],
				['Tablas', String(METRICAS.tablas)],
				['Vistas', String(METRICAS.vistas)],
				['Funciones en base', String(METRICAS.funcionesDb)],
				['Triggers en base', String(METRICAS.triggersDb)],
				['Pipeline de verificación', 'en verde']
			]
		}
	]
};

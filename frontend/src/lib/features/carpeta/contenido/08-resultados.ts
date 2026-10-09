// Resultados — objetivos → evidencia, esperados y riesgos/futuro.

import type { Seccion } from './tipos';
import { METRICAS } from './metricas';

/** Símbolo exportado `SECCION_RESULTADOS`. */
export const SECCION_RESULTADOS: Seccion = {
	id: 'resultados',
	numero: '8',
	title: 'Resultados',
	bloques: [
		{
			tipo: 'parrafo',
			texto: 'Cada objetivo específico de la sección 2 se verifica contra su evidencia:'
		},
		{
			tipo: 'tabla',
			id: 'objetivos-verificados',
			cabeza: ['Objetivo', 'Evidencia', 'Estado'],
			leyenda: 'Objetivos verificados.',
			rows: [
				[
					'OE-01 Cuentas y sesiones',
					'Registro, login, logout, sesiones, verificación por código, recupero, segundo factor TOTP, exportación de datos y baja (grupos /auth y /me del Anexo B)',
					'Cumplido'
				],
				[
					'OE-02 Publicaciones y feed',
					`${METRICAS.endpoints} endpoints en total; /postas con alta, edición, resolución y baja; /feed cronológico con filtros; /canales y /plantillas/{canal} con seis canales fijos`,
					'Cumplido'
				],
				[
					'OE-03 Grafo social y privacidad',
					'/usuarios/{username}/{seguir, cercano, amistad, mejor, pareja, bloquear, silenciar}; un único predicado de visibilidad con nueve niveles de audiencia, cubierto por tests',
					'Cumplido'
				],
				[
					'OE-04 Interacción',
					'Reacciones, adhesiones por verbo de canal, guardados, encuestas, comentarios con hilos, /notificaciones y canal de eventos /eventos',
					'Cumplido'
				],
				[
					'OE-05 Conversación',
					'/mensajes con solicitud, aceptación y rechazo; /grupos con roles, invitaciones, solicitudes y traspaso',
					'Cumplido'
				],
				[
					'OE-06 Confianza y moderación',
					'/reportes, /admin/moderacion, /admin/auditoria, suspensión de cuentas y juicios de Laya (/postas/{id}/juicio y /cuenta/memoria)',
					'Cumplido'
				],
				[
					'OE-07 Cliente instalable',
					'SPA estática lista para empaquetar; empaquetado pendiente',
					'Parcial'
				],
				[
					'OE-08 Verificación automatizada',
					`${METRICAS.testsFrontend} + ${METRICAS.testsBackend} tests y pipeline en verde al ${METRICAS.fechaMedicion}`,
					'Cumplido'
				]
			]
		}
	],
	subsecciones: [
		{
			id: 'riesgos-futuro',
			numero: '8.1',
			title: 'Riesgos, limitaciones y trabajo futuro',
			bloques: [
				{
					tipo: 'lista',
					items: [
						'Agente IA (voz y visión): pendiente; sin endpoints de borradores ni de voz y sin tablas de borradores.',
						'Laya depende de un servicio de modelo local: su calidad y su disponibilidad condicionan los veredictos, las alertas y la reputación, y los juicios son clasificaciones, no pruebas.',
						'Frontend sin suite de tests: hoy se verifica con tipos, lint, build y capturas leídas a mano.',
						'Empaquetado instalable y publicación.',
						'Paginación por desplazamiento con un máximo de 50 resultados por página; un cursor por fecha, como el de los mensajes directos, sería la mejora natural.',
						'Federación con otras redes (ActivityPub): fuera de alcance por diseño; Posta es centralizada.'
					]
				}
			]
		}
	]
};

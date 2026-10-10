// Resultados — espejo de la sección 10 de FLUXX: objetivos, beneficios,
// impacto académico e institucional, riesgos y futuro.

import type { Seccion } from './tipos';
import { METRICAS } from './metricas';

/** Símbolo exportado `SECCION_RESULTADOS`. */
export const SECCION_RESULTADOS: Seccion = {
	id: 'resultados',
	numero: '8',
	title: 'Resultados',
	bloques: [],
	subsecciones: [
		{
			id: 'objetivos',
			numero: '8.1',
			title: 'Objetivos verificados',
			bloques: [
				{
					tipo: 'parrafo',
					texto: 'Cada objetivo específico de la sección 2 se verifica contra su evidencia:'
				},
				{
					tipo: 'tabla',
					id: 'objetivos-verificados',
					cabeza: ['Objetivo', 'Evidencia', 'Estado'],
					leyenda: 'Objetivos verificados.',					rows: [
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
				},
				{
					tipo: 'lista',
					items: [
						'CA-01: cada objetivo cumplido tiene evidencia trazable en el Anexo B (contrato de API) o en el Anexo F (capturas).',
						'CA-02: el predicado único de visibilidad está cubierto por tests del backend.',
						'CA-03: el pipeline de verificación está en verde a la fecha de medición.',
						'CA-04: lo pendiente figura como pendiente (OE-07 parcial, sección 8.5); nada se declara terminado sin evidencia.',
						'CA-05: el PDF se construye por pipeline y verifica secciones, tamaño A4, paridad pantalla/PDF y encabezado.'
					]
				}
			]
		},
		{
			id: 'beneficios',
			numero: '8.2',
			title: 'Resultados y beneficios',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'El desarrollo del sistema permite obtener los siguientes resultados: una red social real y ejecutable (no maqueta) con API, cliente web y base de datos; publicación por seis canales fijos con plantillas y zona declarada sin rastreo; grafo social con nueve niveles de audiencia bajo un único predicado de visibilidad; conversación (comentarios, mensajes directos y grupos), notificaciones en tiempo real y moderación con auditoría; exportación de la copia de datos en JSON, ZIP y CSV; y esta carpeta como documento verificable por construcción.'
				}
			]
		},
		{
			id: 'impacto-academico',
			numero: '8.3',
			title: 'Impacto académico',
			bloques: [
				{
					tipo: 'lista',
					items: [
						'Integración interdisciplinaria de contenidos: Metodología de Sistemas (requerimientos, casos de uso, MER), Base de Datos (modelo normalizado, SQL real) y Gestión de Desarrollo de Software (estimación, métricas, tablero).',
						'Aplicación de Kanban en un proyecto individual, con tarjetas, prioridades y puntos de historia.',
						'Desarrollo de competencias en arquitectura de software: contenedores, capas con una sola dirección de dependencias y contratos tipados.',
						'Consolidación de habilidades en modelado de datos: 33 tablas en cinco dominios, borrado lógico y diccionario completo.',
						'Aplicación práctica de los conocimientos adquiridos durante la carrera, con 95 h reloj de trabajo registrado.'
					]
				}
			]
		},
		{
			id: 'impacto-institucional',
			numero: '8.4',
			title: 'Impacto institucional',
			bloques: [
				{
					tipo: 'lista',
					items: [
						'Proyecto demostrativo para futuras cohortes de la Tecnicatura Universitaria en Programación.',
						'Ejemplo práctico de sistema completo cliente-servidor con verificación honestista: lo pendiente figura como pendiente.',
						'Referencia de privacidad por diseño: zona declarada sin GPS ni IP, predicado único de visibilidad y auditoría de solo inserción.',
						'Potencial escalabilidad a entorno real: empaquetado instalable y publicación como trabajo futuro declarado.'
					]
				}
			]
		},
		{
			id: 'riesgos-futuro',
			numero: '8.5',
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

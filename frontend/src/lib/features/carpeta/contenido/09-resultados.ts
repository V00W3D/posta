// Resultados — espejo de la sección 10 de FLUXX: objetivos, beneficios,
// impacto académico e institucional, riesgos y futuro.

import type { Seccion } from './tipos';
import { METRICAS } from './metricas';

/** Símbolo exportado `SECCION_RESULTADOS`. */
export const SECCION_RESULTADOS: Seccion = {
	id: 'resultados',
	numero: '9',
	title: 'Resultados',
	bloques: [],
	subsecciones: [
		{
			id: 'objetivos',
			numero: '9.1',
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
							'Registro, login, logout, sesiones, verificación por código, recupero, segundo factor TOTP, exportación de datos y baja (rutas /usuarios, /sesiones y /me del Anexo B)',
							'Cumplido'
						],
						[
							'OE-02 Publicaciones y feed',
							`${METRICAS.endpoints} endpoints en total; /postas con alta, edición, resolución y baja; GET /postas con filtros (absorbe al ex /feed); /canales con cuatro canales fijos`,
							'Cumplido'
						],
						[
							'OE-03 Grafo social y privacidad',
							'/me/seguidos, /me/vinculos/{amistad, mejor, pareja}, /me/cercanos, /me/bloqueos y /me/silencios; un único predicado de visibilidad con nueve niveles de audiencia, cubierto por tests',
							'Cumplido'
						],
						[
							'OE-04 Interacción',
							'Reacciones, adhesiones por verbo de canal, guardados, encuestas, comentarios con hilos, /notificaciones y canal de eventos /eventos',
							'Cumplido'
						],
						[
							'OE-05 Conversación',
							'/conversaciones con solicitud, aceptación y rechazo; /grupos con roles, invitaciones, solicitudes y traspaso de propiedad',
							'Cumplido'
						],
						[
							'OE-06 Confianza y moderación',
							'/reportes/objetos, /admin/veredictos, /admin/auditoria/eventos, suspensión de cuentas y juicios de Laya (/postas/{id}/juicio y /me/memoria)',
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
						],
				[
					'OE-09 Identidad visual',
					'Paleta Índigo en tokens (subsección 4.11): cero colores literales fuera del archivo de tokens, contraste AA en los dos temas y 122 archivos Svelte compilados sin errores',
					'Cumplido'
				]
					]
				},
								{
					tipo: 'tabla',
					id: 'criterios-aceptacion',
					cabeza: ['Criterio', 'Evidencia'],
					leyenda: 'Criterios de aceptación y su evidencia.',
					rows: [
						['CA-01',
						'cada objetivo cumplido tiene evidencia trazable en el Anexo B (contrato de API) o en la subsección 9.6 (capturas).'],
						['CA-02',
						'el predicado único de visibilidad está cubierto por tests del backend.'],
						['CA-03',
						'el pipeline de verificación está en verde a la fecha de medición.'],
						['CA-04',
						'lo pendiente figura como pendiente (OE-07 parcial, sección 9.5); nada se declara terminado sin evidencia.'],
						['CA-05',
						'el PDF se construye por pipeline y verifica secciones, tamaño A4, paridad pantalla/PDF y encabezado.'],
					]
				}
			]
		},
		{
			id: 'beneficios',
			numero: '9.2',
			title: 'Resultados y beneficios',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'El desarrollo del sistema permite obtener los siguientes resultados: una red social real y ejecutable (no maqueta) con API, cliente web y base de datos; publicación por cuatro canales fijos con zona declarada sin rastreo; grafo social con nueve niveles de audiencia bajo un único predicado de visibilidad; conversación (comentarios, mensajes directos y grupos), notificaciones en tiempo real y moderación con auditoría; exportación de la copia de datos en JSON, ZIP y CSV; y esta carpeta como documento verificable por construcción.'
				}
			]
		},
		{
			id: 'impacto-academico',
			numero: '9.3',
			title: 'Impacto académico',
			bloques: [
				{
					tipo: 'lista',
					items: [
						'Integración interdisciplinaria de contenidos: Metodología de Sistemas (requerimientos, casos de uso, MER), Base de Datos (modelo normalizado, SQL real) y Gestión de Desarrollo de Software (estimación, métricas, tablero).',
						'Aplicación de Scrum en un proyecto individual (sin dailies), con backlog, prioridades y puntos de historia.',
						'Desarrollo de competencias en arquitectura de software: contenedores, capas con una sola dirección de dependencias y contratos tipados.',
						'Consolidación de habilidades en modelado de datos: 36 tablas en seis dominios, borrado lógico y diccionario completo.',
						'Aplicación práctica de los conocimientos adquiridos durante la carrera, con las 95 h reloj que exige la normativa (ver sección 7).'
					]
				}
			]
		},
		{
			id: 'impacto-institucional',
			numero: '9.4',
			title: 'Impacto institucional',
			bloques: [
				{
					tipo: 'lista',
					items: [
						'Proyecto demostrativo para futuras cohortes de la Tecnicatura Universitaria en Programación.',
						'Ejemplo práctico de sistema completo cliente-servidor con verificación honesta: lo pendiente figura como pendiente.',
						'Referencia de privacidad por diseño: zona declarada sin GPS ni IP, predicado único de visibilidad y auditoría de solo inserción.',
						'Potencial escalabilidad a entorno real: empaquetado instalable y publicación como trabajo futuro declarado.'
					]
				}
			]
		},
		{
			id: 'riesgos-futuro',
			numero: '9.5',
			title: 'Riesgos, limitaciones y trabajo futuro',
			bloques: [
				{
					tipo: 'tabla',
					id: 'matriz-riesgos',
					cabeza: ['Riesgo', 'Prob.', 'Impacto', 'Respuesta y estado'],
					leyenda: 'Matriz de riesgos (Gestión, U5).',
					rows: [
						['R-01 Cambio de alcance por criterio del tribunal', 'Media', 'Alto', 'Materializado (retiro de ayuda/alertas): gestionado con migración 0060 sin pérdida de contenido.'],
						['R-02 Caída del servicio de modelo local de Laya', 'Media', 'Alto', 'Mitigado: los juicios se presentan como clasificaciones y la app degrada sin romper.'],
						['R-03 Pérdida de ritmo por desarrollo individual', 'Alta', 'Medio', 'Mitigado: Scrum adaptado con sprints semanales y backlog visible en el capítulo 8.'],
						['R-04 Falla del entorno en la defensa', 'Baja', 'Alto', 'Mitigado: seed reproducible en un comando y carpeta PDF como respaldo.'],
					]
				},
				{
					tipo: 'lista',
					items: [
						'Agente IA: gestión por IA local (Laya) implementada —etiquetado, juicios, veredictos, memoria y reputación—; pendiente el agente de voz (notas de voz sin transcripción, sin endpoints de voz ni de borradores).',
						'Laya depende de un servicio de modelo local: su calidad y su disponibilidad condicionan los veredictos, las alertas y la reputación, y los juicios son clasificaciones, no pruebas.',
						'Frontend sin suite de tests: hoy se verifica con tipos, lint, build y capturas leídas a mano.',
						'Empaquetado instalable y publicación de la aplicación: hoy se ejecuta solo en un entorno de desarrollo.',
						'Paginación por desplazamiento con un máximo de 50 resultados por página; un cursor por fecha, como el de los mensajes directos, sería la mejora natural.',
						'Federación con otras redes (ActivityPub): fuera de alcance por diseño; Posta es centralizada.'
					]
				}
			]
		},
		{
			id: 'registro-visual',
			numero: '9.6',
			title: 'Registro visual de la aplicación',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Capturas tomadas en entorno real a 1440 px: PostgreSQL + backend con seed (8 publicaciones demo en los cuatro canales) y frontend dev con sesión de prueba (datos no personales). Procedimiento: bun scripts/carpeta.ts capturas (CDP contra headless-shell).'
				},
				{
					tipo: 'captura',
					id: 'fig-captura-red-claro',
					src: '/capturas/manual-feed.png',
					leyenda: 'Red con datos (tema oscuro) — publicaciones y filtros por canal.',
					fuente: 'Captura 1440 px, tema oscuro.'
				},
				{
					tipo: 'captura',
					id: 'fig-captura-formulario',
					src: '/capturas/manual-publicar.png',
					leyenda: 'Formulario de publicación.',
					fuente: 'Captura 1440 px.'
				},
				{
					tipo: 'captura',
					id: 'fig-captura-vacio',
					src: '/capturas/estado-vacio.png',
					leyenda: 'Estado vacío con filtro sin resultados.',
					fuente: 'Captura 1440 px.'
				},
				{
					tipo: 'captura',
					id: 'fig-captura-detalle',
					src: '/capturas/manual-detalle.png',
					leyenda: 'Detalle de una publicación con datos de autor.',
					fuente: 'Captura 1440 px.'
				}
			]
		},
		{
			id: 'ultima-iteracion',
			numero: '9.7',
			title: 'Última iteración: rediseño y funciones nuevas',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'En octubre de 2026, con el proyecto funcionalmente cerrado, se hizo una última iteración con dos frentes: la identidad visual de toda la aplicación y de esta carpeta, y un conjunto de funciones de compraventa y eventos que completan la experiencia entre personas.'
				},
				{
					tipo: 'tabla',
					id: 'iteracion-final',
					cabeza: ['Área', 'Qué se hizo', 'Evidencia'],
					leyenda: 'Trabajo de la última iteración.',
					rows: [
						['Identidad visual', 'Rediseño completo en índigo con pasteles, tema oscuro por defecto, tipografía Fraunces y Figtree, radios y sombras, fondo con brillos y trama, isotipo vectorial y composición simétrica', 'Subsección 4.11; app.css; 122 archivos Svelte compilan'],
						['Esta carpeta', 'Misma identidad: portada con bloque de color, tablas editoriales y encabezado en degradé', 'Documento entregado'],
						['Chats volátiles', 'Conversación ligada a una publicación con voto bilateral: dos síes la cierran como completada y un no cancela el intento', 'Migración 0064; PATCH /conversaciones/:id/voto; POST /conversaciones/:id/cerrar'],
						['Mediador de acuerdos', 'Un modelo local separado de Laya anota precio, moneda, lugar y fecha del trato y avisa a las dos personas', 'Migración 0062; GET /conversaciones/:id/acuerdo'],
						['Ofertas', 'Quien vende ve quién ofertó y cuánto', 'GET /postas/:id/ofertas'],
						['Eventos', 'Fecha de evento y recordatorio automático 24 horas antes', 'Migraciones 0061 y 0063'],
						['PDF', 'Descarga de una publicación como PDF con el render real, mediante Chromium sin interfaz', 'GET /postas/:id/pdf; ruta /pdf'],
						['Canal en vivo', 'Anuncios públicos de nuevas publicaciones sin sesión', 'GET /vivo'],
						['Avisos', 'Dieciséis tipos de aviso: se suman el recordatorio de evento y la verificación', 'Migraciones 0063 y 0065'],
						['Cifras', 'Recuento de tablas, endpoints y tests a partir del código', 'Anexo B y Resumen ejecutivo']
					]
				}
			]
		},
		{
			id: 'cierre-lecciones',
			numero: '9.8',
			title: 'Cierre y lecciones aprendidas',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Cierre (Gestión, U7): los criterios CA-01 a CA-05 de la subsección 9.1 se verifican cumplidos, la documentación entregada es esta carpeta más el repositorio con git log completo, y el pendiente declarado (agente de voz, empaquetado, federación) queda como fase futura, no como deuda oculta.'
				},
				{
					tipo: 'tabla',
					id: 'lecciones',
					cabeza: ['Lección', 'Detalle'],
					leyenda: 'Lecciones aprendidas.',
					rows: [
						['Qué funcionó', 'Un solo predicado de visibilidad para todo; contratos versionados con espejos regenerados; no dar nada por terminado sin evidencia leída (captura o log).'],
						['Qué haría distinto', 'Cerrar el alcance de canales con los tutores antes de estimar: el retiro de ayuda y alertas costó una migración que un alcance firme evitaba.'],
						['Decisión de diseño', 'Centralizar el color en tokens permitió cambiar de identidad en una sola pasada; conviene fijar la paleta y verificar el contraste antes de maquetar, no después.'],
						['Riesgo no previsto', 'El límite de intentos de login nunca se reseteaba por claves distintas al contar y al limpiar; se detectó verificando con logins repetidos y se corrigió unificando la clave.'],
					]
				},
			]

		}
	]
};


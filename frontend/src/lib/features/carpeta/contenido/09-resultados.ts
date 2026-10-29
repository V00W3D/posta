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
							'Registro, login, cierre de sesión, sesiones activas, verificación por código, recupero, segundo factor TOTP, exportación de datos y baja',
							'Cumplido'
						],
						[
							'OE-02 Publicaciones y feed',
							'Publicaciones en los cuatro canales fijos, con alta, edición, resolución y baja; feed cronológico con búsqueda y filtros por canal',
							'Cumplido'
						],
						[
							'OE-03 Grafo social y privacidad',
							'Seguimiento, cercanos, vínculos bilaterales, bloqueo y silencio; una sola regla de audiencia con nueve niveles',
							'Cumplido'
						],
						[
							'OE-04 Interacción',
							'Reacciones, adhesiones según el verbo del canal, guardados, encuestas, comentarios con hilos, notificaciones agrupadas y avisos en vivo',
							'Cumplido'
						],
						[
							'OE-05 Conversación',
							'Mensajes directos con solicitud, aceptación y rechazo; grupos con roles, invitaciones, solicitudes y traspaso de propiedad',
							'Cumplido'
						],
						[
							'OE-06 Confianza y moderación',
							'Reportes por motivo, cola de moderación con acciones y suspensión, auditoría de lo actuado y juicios de Laya sobre publicaciones y conversaciones',
							'Cumplido'
						],
						[
							'OE-07 Aplicación en el navegador',
							'Funciona en el navegador con estados de carga, error y vacío; el empaquetado instalable queda pendiente',
							'Parcial'
						],
						[
							'OE-08 Identidad visual',
							'Paleta Índigo coherente en todas las pantallas (subsección 4.11), tema oscuro y claro con contraste AA',
							'Cumplido'
						],
					]
				},
								{
					tipo: 'tabla',
					id: 'criterios-aceptacion',
					cabeza: ['Criterio', 'Evidencia'],
					leyenda: 'Criterios de aceptación y su evidencia.',
					rows: [
						['CA-01',
						'cada objetivo cumplido tiene su evidencia en las capturas del manual de usuario.'],
						['CA-02',
						'la regla única de audiencia se verifica en el recorrido de la aplicación.'],
						['CA-03',
						'la revisión de cierre no deja hallazgos abiertos sin declarar.'],
						['CA-04',
						'lo pendiente figura como pendiente (OE-07 parcial, sección 9.5); nada se declara terminado sin evidencia.'],
						['CA-05',
						'el documento se revisa completo: secciones, tamaño A4, paridad entre pantalla y PDF, y encabezado y pie.'],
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
						'Integración interdisciplinaria de contenidos: Metodología de Sistemas (requerimientos, casos de uso, MER), Base de Datos (modelo normalizado y consultas de búsqueda en español) y Gestión de Desarrollo de Software (estimación, métricas, tablero).',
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
						'Agente IA: gestión por IA local (Laya) implementada —etiquetado, juicios, veredictos, memoria y reputación—; pendiente el agente de voz (notas de voz sin transcripción y borradores pendientes).',
						'Laya depende de un servicio de modelo local: su calidad y su disponibilidad condicionan los veredictos, las alertas y la reputación, y los juicios son clasificaciones, no pruebas.',
						'La interfaz no tiene pruebas automáticas: se verifica recorriendo la aplicación y leyendo las capturas antes de cerrar cada historia.',
						'Empaquetado instalable y publicación de la aplicación: hoy se ejecuta solo en un entorno de desarrollo.',
						'Paginación por desplazamiento con un máximo de 50 resultados por página; un cursor por fecha, como el de los mensajes directos, sería la mejora natural.',
						'Federación con otras redes (ActivityPub): fuera de alcance por diseño; Posta es centralizada.'
					]
				}
			]
		},
		{
			id: 'ultima-iteracion',
			numero: '9.6',
			title: 'Última iteración: rediseño y funciones nuevas',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'En octubre de 2026, con el proyecto funcionalmente cerrado, se hizo una última iteración con dos frentes: la identidad visual de toda la aplicación y de esta carpeta, y un conjunto de funciones de compraventa y eventos que completan la experiencia entre personas.'
				},
				{
					tipo: 'lista',
					items: [
						'Identidad visual: rediseño completo en índigo con acentos pastel, tema oscuro por defecto, tipografía Fraunces y Figtree, e isotipo vectorial (subsección 4.11).',
						'Chats de una publicación: la conversación queda ligada a la publicación que la originó y se cierra cuando las dos personas confirman que la operación se hizo; si no, se cancela el intento y el chat se archiva.',
						'Mediador de acuerdos: un asistente local anota precio, lugar y fecha a medida que las personas conversan, y avisa a ambas cuando algo cambia.',
						'Ofertas: quien vende ve quién ofertó y cuánto.',
						'Eventos: fecha del evento y recordatorio automático veinticuatro horas antes.',
						'Descarga de una publicación en PDF con el diseño real de la aplicación.',
						'Avisos en vivo de publicaciones nuevas para quien está mirando el feed.'
					]
				}
			]
		},
		{
			id: 'cierre-lecciones',
			numero: '9.7',
			title: 'Cierre y lecciones aprendidas',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Cierre (Gestión, U7): los criterios CA-01 a CA-05 de la subsección 9.1 se verifican cumplidos, la documentación entregada es esta carpeta técnica, el manual de usuario y el registro de versiones completo, y el pendiente declarado (agente de voz, empaquetado, federación) queda como fase futura, no como deuda oculta.'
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

/** Símbolo exportado `SECCION_REGISTRO`. */
export const SECCION_REGISTRO: Seccion = {
	id: 'registro-visual',
	numero: '2',
	title: 'Registro visual de la aplicación',
	bloques: [
		{
			tipo: 'parrafo',
			texto:
				'Capturas tomadas en la aplicación en funcionamiento, a 1440 px de ancho: base con datos de prueba en los cuatro canales y sesión de demostración con datos no personales.'
		},
		{
			tipo: 'captura',
			id: 'fig-captura-red',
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
};

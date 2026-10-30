// Resultados — objetivos, beneficios, impacto, riesgos y cierre.

import type { Seccion } from './tipos';

/** Símbolo exportado `SECCION_RESULTADOS`. */
export const SECCION_RESULTADOS: Seccion = {
	id: 'resultados',
	numero: '8',
	title: 'Resultados Esperados',
	bloques: [
		{ tipo: 'subtitulo', texto: 'Productos y entregables' },
		{
			tipo: 'lista',
			items: [
				'Aplicación Posta en funcionamiento: cliente web, API y base de datos con datos de demostración.',
				'Carpeta técnica en PDF con portada, índice, secciones, referencias y anexos.',
				'Manual de usuario en PDF con el recorrido completo de la aplicación.',
				'Repositorio con el código, las migraciones y el registro de trabajo.'
			]
		}
	],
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
					]
				},
			{
				tipo: 'parrafo',
				texto:
					'Criterios de aceptación: cada objetivo tiene su evidencia en el manual de usuario; la regla única de audiencia se comprueba en el recorrido; lo pendiente figura como pendiente; y el documento se revisa completo (secciones, A4, paridad pantalla/PDF, encabezado y pie).'
			}
			]
		},
		{
			id: 'impacto',
			numero: '8.2',
			title: 'Impacto',
			bloques: [
				{
					tipo: 'lista',
					items: [
						'Integra los contenidos de la carrera: requerimientos, casos de uso, modelo de datos, estimación y tablero.',
						'Deja un caso completo de sistema cliente-servidor con sus límites declarados.',
						'Privacidad por diseño: zona declarada sin GPS ni IP, una sola regla de visibilidad y auditoría de solo inserción.',
						'Sirve de referencia para futuras cohortes y de base para un despliegue real.'
					]
				}
			]
		},
		{
			id: 'riesgos-futuro',
			numero: '8.3',
			title: 'Riesgos, limitaciones y trabajo futuro',
			bloques: [
				{
					tipo: 'tabla',
					id: 'matriz-riesgos',
					cabeza: ['Riesgo', 'Prob.', 'Impacto', 'Respuesta y estado'],
					leyenda: 'Matriz de riesgos.',
					rows: [
						['R-01 Cambio de alcance por criterio del tribunal', 'Media', 'Alto', 'Materializado (retiro de ayuda y alertas): gestionado con migración 0060 sin pérdida de contenido.'],
						['R-02 Caída del servicio de modelo local de Laya', 'Media', 'Alto', 'Mitigado: los juicios se presentan como clasificaciones y la app degrada sin romper.'],
						['R-03 Pérdida de ritmo por desarrollo individual', 'Alta', 'Medio', 'Mitigado: Scrum adaptado con sprints semanales y backlog visible en el capítulo 7.'],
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
						'Federación con otras redes: fuera de alcance; Posta es centralizada.'
					]
				}
			]
		},
		{
			id: 'cierre-lecciones',
			numero: '8.4',
			title: 'Cierre y lecciones aprendidas',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Los criterios CA-01 a CA-05 se verifican cumplidos. Lo entregado es esta carpeta técnica, el manual de usuario y el registro de versiones. Lo pendiente —agente de voz, paquete instalable y federación— queda como trabajo futuro, no como deuda oculta.'
				}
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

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
							'Mensajes directos con solicitud, aceptación, rechazo y encuentros',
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
			]
		},
		{
			id: 'impacto',
			numero: '8.2',
			title: 'Impacto',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'En el uso, Posta deja un recorrido completo: una persona publica con audiencia explícita, encuentra contenido por fecha, conversa, coordina un trato y cuenta con una moderación que deja rastro. La aplicación funciona con datos de demostración y cada historia tiene un recorrido verificable.'
				},
				{
					tipo: 'parrafo',
					texto:
						'En la arquitectura, el aporte es la integración de Laya dentro del ciclo de vida: clasifica, orienta y deja juicios visibles sin reemplazar la decisión humana. Esa integración, más que la cantidad de funciones, es lo que distingue a Posta de una red social convencional.'
				},
				{
					tipo: 'parrafo',
					texto:
						'En lo académico, el repositorio conserva migraciones, contratos y registro de trabajo. El valor para otra cohorte no está en copiar la aplicación, sino en ver cómo se sostuvo una decisión de producto y cómo se verificó cada historia antes de darla por cerrada.'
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
						['R-01 Caída del servicio de modelo local de Laya', 'Media', 'Alto', 'Mitigado: los juicios se presentan como clasificaciones y la app degrada sin romper.'],
						['R-02 Pérdida de ritmo por desarrollo individual', 'Alta', 'Medio', 'Mitigado: Scrum con un sprint único y backlog visible.'],
						['R-03 Falla del entorno en la defensa', 'Baja', 'Alto', 'Mitigado: seed reproducible en un comando.'],
					]
				},
				{
					tipo: 'lista',
					items: [
						'Agente IA: gestión por IA local (Laya) implementada —etiquetado, juicios, veredictos, memoria y reputación—; pendiente el agente de voz (notas de voz sin transcripción y borradores pendientes).',
						'Laya depende de un servicio de modelo local: su calidad y su disponibilidad condicionan los veredictos, las alertas y la reputación, y los juicios son clasificaciones orientativas.',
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
						'Este proyecto me cambió la forma de trabajar. Empecé queriendo construir una red social con muchas funciones y, en las revisiones con Ruth, entendí que el valor no estaba en sumar pantallas sino en sostener una idea: la IA dentro del ciclo de vida, con reglas explícitas y sin ranking. Aceptar recortes —grupos, cuentas de empresa, ayudas y alertas— fue más difícil que programar, pero ordenó el alcance.'
				},
				{
					tipo: 'parrafo',
					texto:
						'Aprendí a medir el trabajo por historias verificables y no por código acumulado. Planning Poker, PERT y Function Points me obligaron a poner números antes de opinar; las daily me mostraron qué se había hecho de verdad y qué solo estaba empezado. También aprendí que una revisión no es una pérdida de tiempo: la mirada externa detecta antes lo que uno defiende por costumbre.'
				},
				{
					tipo: 'parrafo',
					texto:
						'Lo haría distinto en tres cosas: fijar el alcance antes de abrir el editor, no confundir la documentación con el producto y reservar tiempo para las revisiones desde la primera semana. Llegué a la última etapa con decisiones que podrían haber sido más tempranas. Esa es la deuda que me llevo como aprendizaje, no como excusa.'
				},
				{
					tipo: 'parrafo',
					texto:
						'Queda la revisión con la tutora y el trabajo futuro: agente de voz, paquete instalable y federación. No los presento como pendientes menores; son las partes que todavía no están resueltas y que deberían resolverse antes de hablar de un producto terminado.'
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

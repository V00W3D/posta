// Resultados — objetivos, beneficios, impacto, riesgos y cierre.

import type { Seccion } from './tipos';

/** Símbolo exportado `SECCION_RESULTADOS`. */
export const SECCION_RESULTADOS: Seccion = {
	id: 'resultados',
	numero: '8',
	title: 'Resultados Esperados',
	bloques: [
		{
			tipo: 'tabla',
			id: 'resultados-esperados',
			cabeza: ['Dimensión', 'Resultado esperado', 'Cómo se reconoce'],
			leyenda: 'Resultados esperados del proyecto.',
			rows: [
				['Producto', 'Aplicación operativa con identidad, publicación, conversación y moderación.', 'Recorrido completo con datos de demostración.'],
				['Usuario', 'Publicar con audiencia explícita, encontrar por fecha, conversar y moderar sin ranking.', 'Recorrido por historia y estados de carga, error y vacío.'],
				['IA', 'Laya clasifica y deja juicios visibles dentro del ciclo de vida.', 'Caso de moderación con juicio y veredicto.'],
				['Conocimiento', 'Arquitectura reproducible y deuda declarada.', 'Repositorio con migraciones, seed y registro de trabajo.']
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
					cabeza: ['Objetivo', 'Resultado observado', 'Verificación', 'Estado'],
					leyenda: 'Objetivos del proyecto y su verificación.',
					rows: [
						['OE-01 Cuentas y sesiones', 'Alta, verificación, login, TOTP, recupero, exportación y baja con restauración.', 'Recorrido completo de identidad y prueba de restauración.', 'Cumplido'],
						['OE-02 Publicación y feed', 'Cuatro canales, bloques, audiencia, edición, resolución y búsqueda cronológica.', 'Publicación en cada canal y búsqueda por texto, autor y fecha.', 'Cumplido'],
						['OE-03 Red y privacidad', 'Seguimiento, cercanos, vínculos, bloqueo, silencio y nueve niveles de audiencia.', 'Matriz de visibilidad y prueba con cuentas privadas.', 'Cumplido'],
						['OE-04 Interacción', 'Reacciones, adhesiones, guardados, encuestas, comentarios y avisos.', 'Recorrido de interacción y comprobación de voto único.', 'Cumplido'],
						['OE-05 Conversación', 'Mensajes directos con solicitud, audio, cierre bilateral y encuentros.', 'Conversación completa con aceptación, audio y cierre.', 'Cumplido'],
						['OE-06 Moderación y Laya', 'Reportes, cola, veredictos, suspensión, auditoría y juicios de Laya.', 'Caso de reporte a veredicto con auditoría de la acción.', 'Cumplido'],
						['OE-07 Aplicación en navegador', 'Cliente web con estados de carga, error y vacío; empaquetado pendiente.', 'Recorrido en navegador con los dos temas.', 'Parcial']
					]
				}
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
				{ tipo: 'subtitulo', texto: 'Riesgos' },
				{
					tipo: 'tabla',
					id: 'matriz-riesgos',
					cabeza: ['Riesgo', 'Probabilidad', 'Impacto', 'Mitigación y estado'],
					leyenda: 'Riesgos identificados durante el proyecto.',
					rows: [
						['Caída del modelo local de Laya', 'Media', 'Alto', 'Los juicios se muestran como orientativos y la aplicación sigue funcionando sin ellos.'],
						['Pérdida de ritmo por desarrollo individual', 'Alta', 'Medio', 'Sprint único con backlog visible y revisiones periódicas con la tutora.'],
						['Falla del entorno durante la demostración', 'Baja', 'Alto', 'Seed reproducible y recorrido de respaldo preparado.']
					]
				},
				{ tipo: 'subtitulo', texto: 'Limitaciones' },
				{
					tipo: 'tabla',
					id: 'limitaciones-resultados',
					cabeza: ['Limitación', 'Efecto'],
					leyenda: 'Límites del alcance entregado.',
					rows: [
						['Agente de voz', 'No hay transcripción ni respuestas por voz.'],
						['Borradores', 'La publicación se guarda al enviar, sin borrador previo.'],
						['Federación', 'Posta es centralizada; no se conecta con ActivityPub.'],
						['Paquete instalable', 'Se ejecuta en entorno de desarrollo, sin instalador.'],
						['Listados', 'Máximo de 50 resultados por página.'],
						['Feed', 'Orden cronológico, sin ranking ni recomendación.']
					]
				},
				{ tipo: 'subtitulo', texto: 'Trabajo futuro' },
				{
					tipo: 'tabla',
					id: 'trabajo-futuro',
					cabeza: ['Pendiente', 'Por qué queda fuera', 'Próximo paso'],
					leyenda: 'Trabajo pendiente para una entrega posterior.',
					rows: [
						['Agente de voz', 'Requiere transcripción y un modelo adicional.', 'Integrar el servicio de voz y probar el flujo completo.'],
						['Paquete instalable', 'Hoy la aplicación se ejecuta desde el entorno de desarrollo.', 'Empaquetar el cliente y definir la instalación.'],
						['Federación', 'El alcance definido es una red centralizada.', 'Evaluar ActivityPub y la moderación entre servidores.'],
						['Paginación por cursor', 'Los listados usan un máximo fijo de 50 resultados.', 'Reemplazar el desplazamiento por un cursor por fecha.']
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

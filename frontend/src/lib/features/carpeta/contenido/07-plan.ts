// Plan de Trabajo — Scrum de un único sprint, backlog, reportes, estimación y Gantt.

import type { Seccion } from './tipos';
import { HISTORIAS } from './historias';

const TOTAL_HORAS = HISTORIAS.reduce((n, h) => n + Number(h.horas.replace(',', '.')), 0);
const TOTAL_PP = HISTORIAS.reduce((n, h) => n + h.pp, 0);
const TOTAL_FP = HISTORIAS.reduce((n, h) => n + h.fp, 0);


/** Símbolo exportado `SECCION_PLAN`. */
export const SECCION_PLAN: Seccion = {
	id: 'plan',
	numero: '7',
	title: 'Plan de Trabajo',
	bloques: [],
	subsecciones: [
		{
			id: 'metodo-scrum',
			numero: '7.1',
			title: 'Método: Scrum con un único sprint de desarrollo',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'El proyecto se gestionó con Scrum y un solo sprint de desarrollo, del 16 de septiembre al 14 de octubre de 2026. El autor asumió los roles de Product Owner, Scrum Master y equipo de desarrollo.'
				},
				{
					tipo: 'tabla',
					id: 'ceremonias-scrum',
					cabeza: ['Ceremonia', 'Fecha', 'Resultado'],
					leyenda: 'Ceremonias del sprint único.',
					rows: [
						['Sprint Planning', '16/09/2026', 'Sprint Backlog con las 23 historias priorizadas y estimadas.'],
						['Daily meeting', 'Cada día hábil', 'Reporte diario con avance, impedimentos y decisiones.'],
						['Sprint Review', 'Martes y viernes desde 13/10/2026', 'Revisión del incremento con la tutora.'],
						['Sprint Retrospective', 'Martes y viernes desde 13/10/2026', 'Ajustes y acciones acordadas con la tutora.']
					],
					fuente: 'Elaboración propia.'
				},
				{
					tipo: 'parrafo',
					texto:
						'Las revisiones y retrospectivas las condujo la tutora los martes y viernes desde el 13/10/2026, primera reunión y fecha del cambio de identidad visual. El 16/10 no hubo reunión por enfermedad; el 20/10 se retomó con correcciones y, en la reunión siguiente, se fijaron la guía de presentación y las normas APA 7.'
				},
				{
					tipo: 'nota',
					texto: 'El cierre del sprint de desarrollo fue el 14/10/2026; las reuniones de revisión y retrospectiva continuaron después con la tutora.'
				}
			]
		},
		{
			id: 'sprint-backlog',
			numero: '7.2',
			title: 'Sprint Planning y Sprint Backlog',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'El Sprint Planning del 16/09 seleccionó las 23 historias del Product Backlog y las convirtió en el Sprint Backlog. Cada historia se estimó por horas de trabajo registradas y se priorizó según valor para el usuario. '
				},
			]
		},
		{
			id: 'daily-reportes',
			numero: '7.3',
			title: 'Daily meetings y reportes de avance',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Cada día hábil se realizó una daily meeting breve. El reporte de avance siguió la estructura de la cátedra: periodo, estado general, avance, desvíos, impedimentos, riesgos, decisiones y próximos pasos.'
				},
				{
					tipo: 'tabla',
					id: 'bitacora-sprint',
					cabeza: ['Fecha', 'Objetivo', 'Resultado', 'Impedimento o decisión'],
					leyenda: 'Bitácora diaria del sprint único.',
					rows: [
						['16/09', 'Sprint Planning y modelo de datos', 'Backlog y esquema inicial', 'Alcance amplio: se priorizó por módulos'],
						['17/09', 'API de cuentas y sesiones', 'Alta, login y verificación', 'Errores de validación corregidos antes de cerrar'],
						['18/09', 'Cliente web y feed', 'Navegación y publicación inicial', 'Ajustes de estados de carga y error'],
						['22/09', 'Publicación por canales', 'Cuatro canales y audiencia', 'Se limitó el alcance a campos obligatorios por canal'],
						['26/09', 'Reacciones y guardados', 'Interacción completa', 'Duplicados de reacción resueltos con operación idempotente'],
						['30/09', 'Identidad y privacidad', 'Sesiones, 2FA y ajustes', 'Recupero y verificación probados con casos límite'],
						['03/10', 'Mensajes directos', 'Solicitud, aceptación y encuentros', 'Conversaciones no deseadas requirieron solicitud previa'],
						['06/10', 'Red y vínculos', 'Seguimiento, cercanos y bloqueos', 'Reglas de visibilidad unificadas en un solo predicado'],
						['08/10', 'Moderación y Laya', 'Reportes, veredictos y auditoría', 'Latencia del modelo local: juicios asincrónicos'],
						['10/10', 'Audio, eventos y notificaciones', 'Notas de voz y avisos', 'Permisos del dispositivo y reintentos de push'],
						['13/10', 'Cierre técnico y revisión final', 'Pruebas y ajustes finales', 'Correcciones acordadas con la tutora'],
						['14/10', 'Sprint Review y Retrospective', 'Incremento aceptado', 'Cierre del sprint único y trabajo futuro declarado']
					],
					fuente: 'Elaboración propia a partir del registro de versiones.'
				}
			]
		},
		{
			id: 'estimacion-pp',
			numero: '7.4',
			title: 'Planning Poker',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Cada historia lleva su estimación relativa en puntos de Planning Poker. La suma del backlog es de ' + TOTAL_PP + ' puntos; se usan 1,1 h por punto y una tarifa de 8 USD/h.'
				},
				{
					tipo: 'formula',
					id: 'formula-pp',
					leyenda: 'Costo por Planning Poker.',
					html:
						'<div><em>C</em><sub>PP</sub> = <em>PP</em> × <em>H</em><sub>p</sub> × <em>T</em></div>'
				},
				{
					tipo: 'parrafo',
					texto:
						'Con PP = ' + TOTAL_PP + ', Hp = 1,1 h y T = 8 USD/h, el costo estimado es de USD 634.'
				}
			]
		},
		{
			id: 'estimacion-pert',
			numero: '7.5',
			title: 'PERT',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'La estimación por tres valores usa un escenario optimista de 72 h, uno más probable de 80,6 h y uno pesimista de 92 h.'
				},
				{
					tipo: 'formula',
					id: 'formula-pert',
					leyenda: 'Tiempo esperado y desvío en PERT.',
					html:
						'<div><em>E</em> = (<em>O</em> + 4<em>M</em> + <em>P</em>) / 6</div><div><em>σ</em> = (<em>P</em> − <em>O</em>) / 6</div>'
				},
				{
					tipo: 'parrafo',
					texto:
						'El tiempo esperado es de 81,1 h, con un desvío de 3,3 h. A 8 USD/h, el costo asciende a USD 649.'
				}
			]
		},
		{
			id: 'estimacion-fp',
			numero: '7.6',
			title: 'Function Points',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'El backlog suma ' + TOTAL_FP + ' puntos de función sin ajustar. Se usa un factor de ajuste neutro y 0,45 h por punto de función.'
				},
				{
					tipo: 'formula',
					id: 'formula-fp',
					leyenda: 'Puntos de función ajustados.',
					html:
						'<div><em>AFP</em> = <em>UFP</em> × <em>VAF</em></div><div><em>VAF</em> = 0,65 + 0,01 × Σ<em>F</em><sub>i</sub></div>'
				},
				{
					tipo: 'parrafo',
					texto:
						'Con AFP = 180, 0,45 h por punto y 8 USD/h, el costo estimado es de USD 648.'
				}
			]
		},
		{
			id: 'gantt-seguimiento',
			numero: '7.7',
			title: 'Gantt y seguimiento',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'El cronograma muestra las veintitrés historias dentro del sprint único. Cada barra indica el tramo en que se trabajó la historia.'
				},
				{
					tipo: 'parrafo',
					texto: `Total registrado: ${TOTAL_HORAS.toFixed(1).replace('.', ',')} h de desarrollo.`
				},
				{
					tipo: 'figura',
					id: 'fig-gantt-hu',
					svg: 'gantt',
					leyenda: 'Gantt del sprint único: 23 historias de usuario (16/09–14/10/2026).',
					fuente: 'Elaboración propia (registro de trabajo y Sprint Backlog).'
				}
			]
		}
	]
};
